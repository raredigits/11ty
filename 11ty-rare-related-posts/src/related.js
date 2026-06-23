// Pure recommendation logic — no Eleventy, no I/O, no globals.
// This is the file to iterate on when tuning how "related" is decided and how
// each result is shaped. Everything here is plain data in → plain data out, so
// it's unit-testable without running a build.

/** Strip surrounding slashes and lowercase, so "/Foo/" and "foo" compare equal. */
const norm = (s) => String(s || "").replace(/^\/+|\/+$/g, "").toLowerCase();

/** Last path segment of a URL, e.g. "/blog/my-post/" → "my-post". */
const lastSeg = (u) => norm(u).split("/").pop();

/** Coerce a front-matter field that may be a string or array into an array. */
const toArray = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/** Front-matter values that opt a post out of being recommended. */
const EXCLUDE_VALUES = new Set(["off", "false", "no", "none", "0"]);

/** True when a post is flagged to never appear as a related result. */
function isExcluded(item, field) {
  const v = item && item.data && item.data[field];
  if (v === false) return true;
  if (v == null) return false;
  return EXCLUDE_VALUES.has(String(v).toLowerCase());
}

/** Default front-matter source field for each card property. */
const SOURCE = { title: "title", image: "img", tldr: "tldr", tags: "tags", date: "date" };

/**
 * Normalize a manual `related` entry that the author typed as an object
 * (used when there is no collection to resolve a slug against) into the
 * same shape as a real collection item, so downstream code treats it uniformly.
 */
const fromManualObject = (entry) => ({
  url: entry.url,
  date: entry.date,
  data: {
    title: entry.title,
    img: entry.img,
    tldr: entry.tldr,
    ...entry.data,
  },
  __manual: true,
});

/**
 * Pick related posts for the current page (selection only — see `toCard` for shaping).
 *
 * Strategy:
 *   1. If the current page curates `related: [...]`, return exactly those,
 *      in author order, however many there are (curation wins, no limit).
 *   2. Otherwise auto-fill up to `limit` posts, ranked by shared-label overlap
 *      then recency. Posts flagged `relation: off` (configurable field) are
 *      never auto-suggested.
 *
 * @returns {Array} Chosen raw items (collection items or normalized manual objects).
 */
export function pickRelated(pool, opts = {}) {
  const {
    currentUrl,
    limit = 3,
    labelsField = "tags",
    relatedField = "related",
    excludeField = "relation",
    manualPool = pool,
    onUnresolved,
  } = opts;

  const safePool = Array.isArray(pool) ? pool : [];
  const safeManual = Array.isArray(manualPool) ? manualPool : safePool;

  // Build a lookup from every key an author might plausibly type in `related`.
  const index = {};
  safeManual.forEach((item) => {
    [norm(item.data && item.data.permalink), norm(item.url), lastSeg(item.url), norm(item.fileSlug)]
      .forEach((key) => {
        if (key && !index[key]) index[key] = item;
      });
  });

  // Locate the current page so we can read its labels / curated picks.
  // It may live in either pool, so check both (manual pool first — it's broadest).
  const findByUrl = (arr) => arr.find((p) => norm(p.url) === norm(currentUrl));
  const current = findByUrl(safeManual) || findByUrl(safePool);
  const labels = toArray(current && current.data && current.data[labelsField]);
  const related = toArray(current && current.data && current.data[relatedField]);

  const chosen = [];
  const seen = new Set([norm(currentUrl)]);
  const take = (item) => {
    if (!item) return;
    const key = norm(item.url) || `manual:${chosen.length}`;
    if (!seen.has(key)) {
      chosen.push(item);
      seen.add(key);
    }
  };

  // 1. Curated picks, in author order.
  related.forEach((entry) => {
    if (entry && typeof entry === "object") {
      take(fromManualObject(entry));
      return;
    }
    const item = index[norm(entry)];
    if (item) take(item);
    else if (onUnresolved) onUnresolved(entry, currentUrl);
  });

  // 2. Auto-fill by shared-label overlap — only when nothing was curated.
  if (related.length === 0 && labels.length) {
    const labelSet = new Set(labels);
    safePool
      .filter((item) => !seen.has(norm(item.url)) && !isExcluded(item, excludeField))
      .map((item) => ({
        item,
        score: toArray(item.data && item.data[labelsField]).filter((t) => labelSet.has(t)).length,
      }))
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score || dateValue(b.item) - dateValue(a.item))
      .forEach((c) => {
        if (chosen.length < limit) take(c.item);
      });
  }

  return chosen;
}

/** Best-effort timestamp for recency sorting; missing dates sort last. */
function dateValue(item) {
  const d = item && item.date;
  if (!d) return 0;
  const t = d instanceof Date ? d.getTime() : new Date(d).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Format a date for display. `format` may be:
 *   - a function `(Date) => string` for full control,
 *   - an `Intl.DateTimeFormat` options object, or
 *   - a token string: YYYY YY MMMM MMM MM M DD D  (e.g. "DD MMM YYYY").
 */
export function formatDate(date, format = "YYYY", locale = "en") {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  if (typeof format === "function") return format(d);
  if (format && typeof format === "object") return new Intl.DateTimeFormat(locale, format).format(d);

  const pad = (n) => String(n).padStart(2, "0");
  const tokens = {
    YYYY: d.getFullYear(),
    YY: pad(d.getFullYear() % 100),
    MMMM: d.toLocaleString(locale, { month: "long" }),
    MMM: d.toLocaleString(locale, { month: "short" }),
    MM: pad(d.getMonth() + 1),
    M: d.getMonth() + 1,
    DD: pad(d.getDate()),
    D: d.getDate(),
  };
  return String(format).replace(/YYYY|YY|MMMM|MMM|MM|M|DD|D/g, (t) => tokens[t]);
}

/**
 * Shape a raw item into a display card, controlled by `fields`. Each field key
 * accepts: `false` (omit), `true` (include from the conventional source field),
 * or a string (include, reading from that front-matter field instead).
 *
 * Card shape: { url, date, data, [title], [image], [tldr], [tags], [dateFormatted] }
 * `data` is always included as an escape hatch to the raw front matter.
 */
export function toCard(item, opts = {}) {
  const {
    fields = {},
    dateFormat = "YYYY",
    locale = "en",
    labelsField = "tags",
  } = opts;

  const data = (item && item.data) || {};

  // Which front-matter field(s) feed a card key. A string targets one field,
  // an array tries each in order (first non-empty wins) — handy when a site
  // stores e.g. the image under `cover` on some posts and `img` on others.
  const sourceNames = (key, cfg) => {
    if (Array.isArray(cfg)) return cfg;
    if (typeof cfg === "string") return [cfg];
    if (key === "tags") return [labelsField || SOURCE.tags]; // tags default to the scoring field
    return [SOURCE[key]];
  };
  const pick = (key, cfg) => {
    for (const name of sourceNames(key, cfg)) {
      const v = data[name];
      if (v != null && v !== "") return v;
    }
    return undefined;
  };

  const card = { url: item && item.url, date: item && item.date, data };
  if (fields.title) card.title = pick("title", fields.title);
  if (fields.image) card.image = pick("image", fields.image);
  if (fields.tldr) card.tldr = pick("tldr", fields.tldr);
  if (fields.tags) card.tags = toArray(pick("tags", fields.tags));
  if (fields.date) card.dateFormatted = formatDate(item && item.date, dateFormat, locale);
  return card;
}

export default pickRelated;
