# Changelog

All notable changes to this package are documented here.
This project follows [Semantic Versioning](https://semver.org/).

## 0.1.0 — 2026-06-23

First release.

### Added

- `relatedPosts` filter for Eleventy, registered as a universal filter so it
  works in both **Liquid and Nunjucks**.
- **Curated picks** — a page's `related: [...]` front matter is shown first, in
  author order. Slugs resolve by permalink, url, last path segment, or fileSlug,
  against every page on the site. Inline objects (`{ url, title, ... }`) are
  supported for sites with no collection.
- **Auto-fill** — when nothing is curated, fills up to `limit` posts ranked by
  shared-label overlap, then recency.
- **`relation: off`** front matter to opt a post out of being recommended.
- Configurable everything: `collection`, `labelsField`, `relatedField`,
  `excludeField`, `filterName`, `limit`, `fields`, `dateFormat`, `locale`.
- `fields` controls each result card (title / image / tldr / tags / date):
  toggle a field, remap its source, or pass an array of source fields to try in
  order (first non-empty wins).
- `dateFormat` accepts a token string, `Intl.DateTimeFormat` options, or a function.
- Zero-config default: with no options it auto-fills from `collections.all`
  using `tags`, and falls back to all pages when a named collection is empty.
- Recommendation logic exported separately (`/logic`) as a pure, dependency-free
  function with unit tests that run without a build.
