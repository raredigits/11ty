import { test } from "node:test";
import assert from "node:assert/strict";
import { pickRelated, toCard, formatDate } from "../src/index.js";

// Minimal fake of an Eleventy collection item.
const post = (url, { tags = [], related, date, title, relation } = {}) => ({
  url,
  date: date ? new Date(date) : undefined,
  fileSlug: url.replace(/^\/+|\/+$/g, "").split("/").pop(),
  data: { title: title || url, tags, related, relation },
});

const POOL = [
  post("/a/", { tags: ["x", "y"], date: "2024-01-01", title: "A" }),
  post("/b/", { tags: ["y"], date: "2024-02-01", title: "B" }),
  post("/c/", { tags: ["x", "y", "z"], date: "2024-03-01", title: "C" }),
  post("/d/", { tags: ["q"], date: "2024-04-01", title: "D" }),
];

test("auto-fill ranks by shared-tag overlap, then recency", () => {
  // current = /a/ (tags x,y). c shares 2, b shares 1, d shares 0.
  const got = pickRelated(POOL, { currentUrl: "/a/", limit: 3 });
  assert.deepEqual(got.map((p) => p.url), ["/c/", "/b/"]);
});

test("limit caps the number of auto-filled posts", () => {
  const got = pickRelated(POOL, { currentUrl: "/a/", limit: 1 });
  assert.deepEqual(got.map((p) => p.url), ["/c/"]);
});

test("never includes the current page", () => {
  const got = pickRelated(POOL, { currentUrl: "/a/" });
  assert.ok(!got.some((p) => p.url === "/a/"));
});

test("curated `related` wins over auto-fill, in author order, ignoring limit", () => {
  const pool = [...POOL, post("/e/", { tags: [], related: ["/d/", "b"], title: "E" })];
  const got = pickRelated(pool, { currentUrl: "/e/", limit: 1 });
  assert.deepEqual(got.map((p) => p.url), ["/d/", "/b/"]); // both, despite limit 1
});

test("curated slugs resolve by last path segment too", () => {
  const pool = [...POOL, post("/blog/e/", { related: ["c"], title: "E" })];
  const got = pickRelated(pool, { currentUrl: "/blog/e/" });
  assert.deepEqual(got.map((p) => p.url), ["/c/"]);
});

test("unresolved curated slug triggers callback and is skipped", () => {
  const misses = [];
  const pool = [...POOL, post("/e/", { related: ["nope", "c"], title: "E" })];
  const got = pickRelated(pool, {
    currentUrl: "/e/",
    onUnresolved: (slug) => misses.push(slug),
  });
  assert.deepEqual(misses, ["nope"]);
  assert.deepEqual(got.map((p) => p.url), ["/c/"]);
});

test("inline object entries work with no collection at all", () => {
  const pool = [post("/e/", { related: [{ url: "https://x.dev", title: "External" }], title: "E" })];
  const got = pickRelated(pool, { currentUrl: "/e/" });
  assert.equal(got.length, 1);
  assert.equal(got[0].url, "https://x.dev");
  assert.equal(got[0].data.title, "External");
});

test("manualPool resolves slugs outside the auto-fill pool", () => {
  const topical = [post("/e/", { related: ["a"], title: "E" })]; // only /e/ in topical pool
  const got = pickRelated(topical, { currentUrl: "/e/", manualPool: POOL });
  assert.deepEqual(got.map((p) => p.url), ["/a/"]);
});

test("custom labelsField is honored", () => {
  const labelled = (url, labels, title) => ({ url, data: { labels, title } });
  const pool = [
    labelled("/a/", ["x"], "A"),
    labelled("/b/", ["x"], "B"),
    labelled("/c/", ["q"], "C"),
  ];
  const got = pickRelated(pool, { currentUrl: "/a/", labelsField: "labels" });
  assert.deepEqual(got.map((p) => p.url), ["/b/"]);
});

test("no tags and no related yields empty (no crash)", () => {
  const pool = [post("/a/"), post("/b/")];
  assert.deepEqual(pickRelated(pool, { currentUrl: "/a/" }), []);
});

test("tolerates non-array pool", () => {
  assert.deepEqual(pickRelated(undefined, { currentUrl: "/a/" }), []);
  assert.deepEqual(pickRelated(null, { currentUrl: "/a/" }), []);
});

test("string tag (not array) is coerced", () => {
  const pool = [
    post("/a/", { tags: "x", title: "A" }),
    { url: "/b/", data: { tags: "x", title: "B" } },
  ];
  const got = pickRelated(pool, { currentUrl: "/a/" });
  assert.deepEqual(got.map((p) => p.url), ["/b/"]);
});

// --- exclusion (relation: off) ---

test("relation: off excludes a post from auto-fill", () => {
  const pool = [
    post("/a/", { tags: ["x"], title: "A" }),
    post("/b/", { tags: ["x"], title: "B", relation: "off" }),
    post("/c/", { tags: ["x"], title: "C" }),
  ];
  const got = pickRelated(pool, { currentUrl: "/a/" });
  assert.deepEqual(got.map((p) => p.url), ["/c/"]);
});

test("relation: false (YAML boolean) also excludes", () => {
  const pool = [
    post("/a/", { tags: ["x"], title: "A" }),
    post("/b/", { tags: ["x"], title: "B", relation: false }),
  ];
  assert.deepEqual(pickRelated(pool, { currentUrl: "/a/" }), []);
});

test("excludeField is configurable", () => {
  const pool = [
    { url: "/a/", data: { tags: ["x"], title: "A" } },
    { url: "/b/", data: { tags: ["x"], title: "B", hidden: "yes" } },
  ];
  // "yes" is not an exclude value, so default would keep it; custom field+value test:
  const pool2 = [
    { url: "/a/", data: { tags: ["x"] } },
    { url: "/b/", data: { tags: ["x"], secret: "off" } },
  ];
  assert.deepEqual(pickRelated(pool2, { currentUrl: "/a/", excludeField: "secret" }), []);
});

// --- formatDate ---

test("formatDate default is the 4-digit year", () => {
  assert.equal(formatDate(new Date("2024-03-09T00:00:00Z")), "2024");
});

test("formatDate token string", () => {
  const d = new Date("2024-03-09T00:00:00Z");
  assert.equal(formatDate(d, "YYYY-MM-DD"), "2024-03-09");
  assert.equal(formatDate(d, "D.M.YY"), "9.3.24");
});

test("formatDate accepts a function", () => {
  assert.equal(formatDate(new Date("2024-03-09"), (d) => `Y${d.getFullYear()}`), "Y2024");
});

test("formatDate empty/invalid is a blank string", () => {
  assert.equal(formatDate(null), "");
  assert.equal(formatDate("not-a-date"), "");
});

// --- toCard ---

test("toCard exposes default fields and formats the date", () => {
  const item = post("/a/", { title: "A", date: "2024-03-09" });
  item.data.img = "/x.png";
  item.data.tldr = "short";
  const card = toCard(item, {
    fields: { title: true, image: true, tldr: true, tags: false, date: true },
    dateFormat: "YYYY",
  });
  assert.equal(card.url, "/a/");
  assert.equal(card.title, "A");
  assert.equal(card.image, "/x.png");
  assert.equal(card.tldr, "short");
  assert.equal(card.dateFormatted, "2024");
  assert.equal(card.tags, undefined); // off
  assert.ok(card.data); // escape hatch always present
});

test("toCard tries an array of source fields in order, first non-empty wins", () => {
  // Site stores image under `cover` on some posts, `img` on others.
  const a = { url: "/a/", data: { img: "/from-img.jpg" } };       // no cover
  const b = { url: "/b/", data: { cover: "/from-cover.jpg", img: "/x" } };
  const c = { url: "/c/", data: { cover: "", img: "/from-img2.jpg" } }; // empty cover skipped
  const fields = { image: ["cover", "img"], title: false, tldr: false, tags: false, date: false };
  assert.equal(toCard(a, { fields }).image, "/from-img.jpg");
  assert.equal(toCard(b, { fields }).image, "/from-cover.jpg");
  assert.equal(toCard(c, { fields }).image, "/from-img2.jpg");
});

test("toCard omits disabled fields and remaps sources", () => {
  const item = { url: "/a/", data: { heading: "H", labels: ["x", "y"] } };
  const card = toCard(item, {
    fields: { title: "heading", image: false, tldr: false, tags: true, date: false },
    labelsField: "labels",
  });
  assert.equal(card.title, "H");
  assert.equal(card.image, undefined);
  assert.equal(card.tldr, undefined);
  assert.deepEqual(card.tags, ["x", "y"]); // tags default to labelsField
  assert.equal(card.dateFormatted, undefined);
});
