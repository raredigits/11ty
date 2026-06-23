import { pickRelated, toCard, formatDate } from "./related.js";

const DEFAULTS = {
  // Name of the collection to auto-fill from. `null` → use every page
  // (collections.all), so the plugin works with zero collection setup.
  collection: null,
  // Front-matter field holding a page's topics, used for overlap scoring.
  labelsField: "tags",
  // Front-matter field holding a curated list of related posts.
  relatedField: "related",
  // Front-matter field that opts a post out of being recommended (e.g. relation: off).
  excludeField: "relation",
  // Filter name registered in templates — rename to dodge naming clashes.
  filterName: "relatedPosts",
  // Default number of auto-filled posts.
  limit: 3,
  // Which fields each result card exposes. Per field: false = omit,
  // true = include from the conventional source, "name" = include from `name`.
  fields: {
    title: true,
    image: true,
    tldr: true,
    tags: false,
    date: true,
  },
  // Date format: token string ("DD MMM YYYY"), Intl options object, or a function.
  dateFormat: "YYYY",
  // Locale used for month names and Intl formatting.
  locale: "en",
  // Log a warning when a curated slug can't be resolved. Set false to silence.
  warn: true,
};

/**
 * Eleventy plugin: registers a universal `relatedPosts` filter that works in
 * both Liquid and Nunjucks.
 *
 *   import relatedPosts from "@raredigits/11ty-rare-related-posts";
 *   eleventyConfig.addPlugin(relatedPosts, { collection: "news", labelsField: "labels" });
 *
 * Template (auto mode — the plugin finds the collection itself):
 *   {% assign items = page.url | relatedPosts %}
 *   {% assign items = page.url | relatedPosts: 5 %}   // override limit
 *
 * Template (explicit mode — you pass the collection in, no setup needed):
 *   {% assign items = collections.news | relatedPosts: page.url %}
 *   {% assign items = collections.news | relatedPosts: page.url, 5 %}
 *
 * Each result is a card: { url, date, data, [title], [image], [tldr], [tags], [dateFormatted] }.
 */
export default function relatedPostsPlugin(eleventyConfig, userOptions = {}) {
  const options = {
    ...DEFAULTS,
    ...userOptions,
    // Merge `fields` field-by-field so callers can flip one without redefining all.
    fields: { ...DEFAULTS.fields, ...(userOptions.fields || {}) },
  };

  // Capture the collection API so the filter can read collections without
  // depending on the template engine's render context (Liquid vs Nunjucks
  // expose that differently; this side-steps the whole problem). The callback
  // runs before any template renders, so `api` is populated by filter time.
  let api = null;
  eleventyConfig.addCollection("__relatedPostsCapture", (collectionApi) => {
    api = collectionApi;
    return [];
  });

  const onUnresolved = options.warn
    ? (slug, url) => console.warn(`[relatedPosts] unresolved related "${slug}" in ${url}`)
    : undefined;

  eleventyConfig.addFilter(options.filterName, function (input, arg2, arg3) {
    let pool;
    let currentUrl;
    let limit = options.limit;

    if (Array.isArray(input)) {
      // Explicit mode: collection passed in the template.
      pool = input;
      currentUrl = arg2;
      if (typeof arg3 === "number") limit = arg3;
    } else {
      // Auto mode: input is the current URL; resolve the pool ourselves.
      currentUrl = input;
      if (typeof arg2 === "number") limit = arg2;
      pool = resolvePool(api, options);
    }

    const items = pickRelated(pool, {
      currentUrl,
      limit,
      labelsField: options.labelsField,
      relatedField: options.relatedField,
      excludeField: options.excludeField,
      // Resolve curated slugs against every page, so manual links work even
      // when the topical collection is narrow or absent.
      manualPool: api ? api.getAll() : pool,
      onUnresolved,
    });

    return items.map((item) =>
      toCard(item, {
        fields: options.fields,
        dateFormat: options.dateFormat,
        locale: options.locale,
        labelsField: options.labelsField,
      })
    );
  });
}

/**
 * Decide which posts to auto-fill from. Prefer the configured collection;
 * fall back to all pages if it's unset, empty, or missing — so a default
 * Eleventy setup with no custom collections still works.
 */
function resolvePool(api, options) {
  if (!api) return [];
  if (options.collection) {
    const byTag = api.getFilteredByTag(options.collection);
    if (byTag && byTag.length) return byTag;
  }
  return api.getAll();
}

export { pickRelated, toCard, formatDate };
