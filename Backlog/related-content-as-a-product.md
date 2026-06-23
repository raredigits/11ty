# Relevance Engine — Product One-Pager

> Working name: **Akin** (TBD). Single-word, evocative, in the Rare Digits naming
> line (Corsair, Columbus, Jeeves, Watchtower). Alternatives: Kindred, Sonar, Lodestar.

_Status: MVP shipped. This document is the product thesis and roadmap, not a spec._

## One line

Explainable "what's related here" for content and catalogs, decided by simple
deterministic logic instead of an AI model. Self-hosted, free to run, and you can
always say *why* an item was recommended.

## Thesis

The industry treats relevance as an AI problem: embeddings, a vector database, a
per-query bill, and a black box that can't explain its own answer. For most blogs
and most product catalogs it isn't. A reader who finished a post tagged "cash flow"
wants another post tagged "cash flow." A shopper looking at a walnut desk wants
another walnut desk in the same price band. That is counting shared attributes and
applying a sort order. It gets you most of the way on the first try, for nothing,
and it can show its work.

Our edge is the three things the AI answer can't offer at once: **explainable**
(recommended because it shares X and Y), **private** (no catalog or reader data
leaves the customer's infra), and **cheap** (no per-query cost, no vector DB).

This is the house position applied to recommendations: the expensive answer wins by
default because nobody checked whether the simple one would do. We checked.

## Market & distribution

- **Free funnel — blogs and content sites.** OSS plugins for static-site generators
  (Eleventy MVP is live on npm). Spreads the tech, the brand, and the "no-AI
  relevance" idea. Zero revenue by design; this is top-of-funnel and proof.
- **Revenue — e-commerce.** "Related / similar / you-may-also-like" product
  recommendations driven by catalog attributes (category, tags, vendor, collection,
  price band) with deterministic, explainable ranking. The merchant tunes the weights
  and pins/excludes items. Primary commercial market.

## Why it can win

Incumbents (Shopify native recs, Nosto, LimeSpot, Algolia Recommend) sell ML. They
are strong on large catalogs with rich behavioral data and weak on: explainability,
cost at small/mid scale, data residency, and merchant control. Small and mid-market
stores, and privacy-sensitive ones, are an underserved wedge where "simple,
explainable, cheap" beats "powerful and opaque."

## Roadmap

**Stage 0 — MVP (done).** `@raredigits/11ty-rare-related-posts`: curated picks +
shared-label auto-fill, exclude flag, configurable fields. Eleventy only.

**Stage 1 — Scoring core.** Extract a framework-independent engine
(`@raredigits/relevance`) with weighted, explainable signals: attribute overlap,
recency, author/vendor, price-band proximity, "already seen." Each result carries a
reason string. The Eleventy plugin becomes a thin adapter. _This is the next build
step and is common to every later stage._

**Stage 2 — More free adapters.** Ghost, Astro, Hugo, WordPress. Widen the funnel.

**Stage 3 — E-commerce product (revenue).** A Shopify app (then WooCommerce) that
generates related/cross-sell slots from catalog attributes. Merchant dashboard to set
weights, pin, exclude, and read the reason for each recommendation. Subscription per
store, tiered by catalog size or impressions.

**Stage 4 — Deterministic signals.** Optional co-view / co-purchase counts that stay
explainable (still "bought together 40 times," not a vector). A/B rec slots, analytics
on click-through and attributed lift vs. native and vs. no recs.

**Stage 5 — Hosted / API.** Managed endpoint for non-SSG and headless stacks, SLA,
enterprise support (the Rare Styles $9,999 playbook). AI stays optional and additive,
never required; the explainable core is the product.

## Monetization

Open-core. Free OSS core + adapters (funnel). Paid: e-commerce app subscription,
enterprise support/SLA, hosted API. The free tier is genuinely free, forever, the way
Rare Styles is.

## Success metrics

- Funnel: npm installs, GitHub stars, adapter coverage.
- Revenue: rec-slot CTR, attributed conversion lift vs. baseline and vs. native recs,
  paying stores, retention.

## Open questions

- First commercial platform: Shopify (largest app market) vs. WooCommerce (more
  self-host/privacy-aligned). Lean Shopify for reach.
- Where simple logic hits its ceiling on large catalogs, and which deterministic
  signal (co-purchase) extends it furthest before any ML is justified.
- Product name and whether the e-commerce product and the OSS library share it.

## Immediate next steps

1. Build the Stage 1 scoring core with weighted, explainable signals; reduce the
   Eleventy plugin to an adapter over it.
2. Validate e-commerce relevance against a real sample catalog (a few hundred SKUs):
   do attribute-only recommendations look right to a merchant's eye?
3. Decide first platform and draft the merchant-facing pitch.
