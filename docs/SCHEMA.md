# Mascodex card schema (mascodex-entry/2)

Every Mascodex collection, whatever its source (GitHub datasets, wikis, Wikidata, AniList, Comic Vine, LEGO, Funko, plush
brands...), is converted to one standard card by one shared normaliser (`mcp-server/mxschema.py`). The entry page
(`/e/{id}`), the REST API (`/v1`) and the MCP server (`/mcp`) show exactly the same card, fields in the same order.
Before each release, every card is checked against the schema; an invalid card blocks the release.

- JSON Schema: [`schema/entry.v2.json`](../schema/entry.v2.json), also served at https://mascodex-api.shy-truth-5cb7.workers.dev/v1/schema
- List responses carry `"schema_version": "mascodex-entry/2"`.

## Ids

Every card has a unique public id: `MASCODEX_` followed by 7 digits, from `MASCODEX_0000001` up. Numbers were given in order
of addition (oldest catalogue versions first, then catalogue order) and are **never changed or reused**: a removed entry keeps
its number retired, and new entries get the next numbers. Short forms (`MASCODEX_01`, `mascodex_1`) are accepted in the API,
the MCP server and the search, and redirect to the full form on the website.

The former id (`mx_` + 12 hex characters, hash of collection, name, series and source page) is kept in `legacy_id`.
`/e/mx_...` answers `301` to `/e/MASCODEX_...`; `/v1/entries/mx_...` and the MCP tools still return the card.

## Card

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Public id, `MASCODEX_0000001` |
| `legacy_id` | string | Former id, `mx_` + 12 hex characters (`-2`, `-3`... on a rare collision) |
| `name` | string | Title of the card (English when available) |
| `names` | object | Name per language, e.g. `{"en": "Bulbasaur", "fr": "Bulbizarre"}`; `en` always present |
| `collection.slug`, `collection.name` | strings | Collection slug (used in URLs and filters) and name |
| `series` | string or null | Series, franchise, set or description line from the source |
| `type` | string | `mascot`, `anime`, `cartoon`, `comic`, `game`, `card`, `toy` or `other`; one type per collection |
| `flags` | array | `self_hosted`, `upscaled`, `photo`, `image_unreliable` (image host known to fail in browsers: invalid https certificate, plain http, hotlink or bot block) |
| `image.url` | string | Image URL (every card has one) |
| `image.format` | string or null | `PNG`, `JPEG`, `GIF`, `WEBP`, `SVG`, `AVIF`, `BMP`, `TIFF` or `ICO`: from the file extension or the `format=` parameter, else from the Content-Type read at build time; `null` when unknown |
| `image.width`, `image.height` | integer or null | Size in pixels when known (at least 200) |
| `image.self_hosted` | boolean | true when Mascodex serves the file |
| `source.url` | string or null | Source page or API record |
| `source.license` | string or null | License or rights note of the source |
| `source.attribution` | string | Credit line to show with the data |
| `description` | string | Short plain text (300 characters at most): the source's own description when it gives one, else a factual line built from the fields |
| `added_in` | string or null | Catalogue version that added the entry |
| `url` | string | Page of the card, `https://mascodex-api.shy-truth-5cb7.workers.dev/e/MASCODEX_0000001` |
| `json_url` | string | The card as JSON, `https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries/MASCODEX_0000001` |
| `extra` | object | Source-specific fields (`family`, `mal_id`, `myanimelist`, `repositories`, `trade_shows`...). Optional for clients |
| `collection_slug` | string | **Deprecated**, same as `collection.slug` (mascodex-entry/1 name, kept for one version) |
| `languages` | array | **Deprecated**, the keys of `names` (mascodex-entry/1 name, kept for one version) |
| `available_for_purchase` | 0 or 1 | 1 when the card is sold as a real mascot costume by at least one Mascodex sponsor shop, else 0. On every card |
| `purchase` | array, optional | Only when `available_for_purchase` is 1: the shops selling this costume, first = main shop. Each item: `shop` (e.g. `SPOTSOUND.FR`), `shop_domain` (`spotsound.fr`), `product_id`, `label` (e.g. `Blastoise mascot costume`), `product_url` (default language), `urls` (page per shop language), `price` (displayed starting price incl. VAT, shop's default country; `null` when unknown), `currency`, `updated` (Unix time). URLs use the stable form `/<lang>/<product_id>-<words>.html`, redirected by the shop to its current page |
| `mascot_product` | object, optional | Kept for compatibility: the first shop of `purchase` in the former shape `{shop, shop_domain, product_id, label, url, urls, price: {amount, currency, vat_included, country}}` |

Search results (`/v1/search`, MCP `search_characters`) are compact cards with the same field names:
`id`, `name`, `collection`, `type`, `image` (`url`, `format`), `url`, `json_url`. Use `json_url` or `get_entry` for the full card.

## Changelog

- **mascodex-entry/2 (2 January 2027)**: public id `MASCODEX_0000001` in `id`; former `mx_` id moved to `legacy_id` (still
  accepted everywhere); `collection` is now an object `{slug, name}` (it was the name as a string); new `image.format`,
  `description`, `url`, `json_url`, new flag `image_unreliable`; `collection_slug` and `languages` kept, deprecated, removed in the next version.
- **mascodex-entry/2, additions of 2 January 2027**: `available_for_purchase` (0/1) on every card, optional `purchase` and `mascot_product` (see the table).
  Only cards whose costume was generated from Mascodex and put on sale by a sponsor shop have them; the shop signals it (and a withdrawal) and the
  single-card answers (`/e/{id}`, `/v1/entries/{id}`, MCP `get_entry`) show it within about 5 minutes; lists and search follow at the next release. Additive and optional,
  so `schema_version` stays `mascodex-entry/2`; clients that ignore unknown keys need no change.
- mascodex-entry/1 (31 December 2026): first canonical schema.

## Versioning

New optional keys may be added inside `extra` without a version change, and new optional top-level fields may be added at the end
of the card, announced in this changelog. Any other change creates a new schema version,
announced in this changelog; fields renamed or removed stay readable for one version.

The old `/api/*` format was removed on 2 January 2027 (HTTP 410): use `/v1`.
