# Mascodex REST API

One entry point for the whole catalogue: 1,027,643 mascots and characters in 517 collections, behind one base URL.
The REST API (`/v1`) and the [MCP server](MCP.md) (`/mcp`) are served by the same host, read the same data and return the
same standard cards as the entry pages `/e/{id}`: every entry follows the [mascodex-entry/2 schema](SCHEMA.md).

- Base URL (single entry point): `https://mascodex-api.shy-truth-5cb7.workers.dev`
- REST: `https://mascodex-api.shy-truth-5cb7.workers.dev/v1` · MCP: `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp`
- Website (same data, every entry has its own page): https://mascodex-api.shy-truth-5cb7.workers.dev/collections
- Format: JSON, UTF-8. Every list response carries `schema_version`.
- Access: prepaid credits, **€5 for 2,000 requests** (see [Keys, credits and pricing](#keys-credits-and-pricing)). During the launch the API
  still answers without a key; personal keys already work and their usage is counted.
- CORS: `Access-Control-Allow-Origin: *`.
- Caching: `Cache-Control: public, max-age=3600`. The data changes only with a new release.
- Fair use: 120 requests per minute per IP for `/v1` and `/mcp` (see [Limits](#limits)). Please do not crawl the whole
  index through the API: the full data is in `mascot_catalogue/Mascot_catalogue_part*.csv` (see the [README](../README.md#data-files-folder-mascot_catalogue)).
- Version: every publication gets a number `vYYYY.MM.DD.N` with its date (Paris time), returned by `GET /v1` (`version`, `release`),
  shown at the top right of every page and listed in the [CHANGELOG](../CHANGELOG.md).

## Keys, credits and pricing

1. Create an account at https://mascodex-api.shy-truth-5cb7.workers.dev/account (sign-in link by e-mail, no password).
2. Buy credits on the account page (card payment through Mollie): **€5 = 2,000 requests**, €25 = 10,000, €125 = 50,000.
   Prices include VAT, no subscription, credits do not expire. See https://mascodex-api.shy-truth-5cb7.workers.dev/pricing
3. Create a personal key (`mxk_...`, shown once; you can revoke it) and send it in the header `X-Mascodex-Key`,
   as `Authorization: Bearer mxk_...`, or as `?key=mxk_...`.

One request = one call to a `/v1` data endpoint (`/v1/search`, `/v1/entries`, `/v1/entries/{id}`, `/v1/collections/{slug}`) or one MCP
`tools/call`. Free: `GET /v1`, `/v1/schema`, `/v1/collections`, `/v1/quote`, MCP `initialize` and `tools/list`, and the whole website.

Paid access is switched on after the launch (`GET /v1` tells it: `access.paid_mode`). From then on a data request without a valid
personal key, or with no credits left, answers **402** with `{"error": ..., "code": "payment_required", "pricing": ..., "account": ...}`;
an unknown or revoked key answers **401**. The public key `ILOVEMASCOT` stops working at that moment.

Usage is counted in batches (at most every 30 seconds per Cloudflare isolate), not request by request: the balance shown in your account
can lag by up to a minute, and an account can go slightly below zero by the requests served during that time.

## Endpoints

| Endpoint | Returns |
|---|---|
| `GET /v1` | Index: endpoints, totals, entries per type, schema version |
| `GET /v1/search?q=TEXT&page=N&collection=SLUG&type=TYPE` | Search in names (or by id), 50 compact cards per page, exact matches first; `collection` and `type` optional |
| `GET /v1/entries/{id}` | One card by its id `MASCODEX_0000001` (short forms and old `mx_` ids accepted, with a `Link: rel="canonical"` header) |
| `GET /v1/entries?collection=SLUG&series=TEXT&type=TYPE&page=N` | Browse and filter the whole catalogue, 100 per page. `series` needs `collection` |
| `GET /v1/collections` | All collections: slug, name, type, entries, pages, family, source |
| `GET /v1/collections/{slug}?page=N` | Entries of one collection, 100 per page |
| `GET /v1/schema` | JSON Schema of an entry |
| `GET /v1/quote?language=TAG` | Free quote link for a custom mascot costume |
| `POST /api/suggest` | Suggest a source (used by the web form) |

Types: `mascot`, `anime`, `cartoon`, `comic`, `game`, `card`, `toy`, `other` (one type per collection).

### Entry

```json
{
 "id": "MASCODEX_0000001",
 "legacy_id": "mx_ce848cc24874",
 "name": "Bulbasaur",
 "names": {"en": "Bulbasaur", "fr": "Bulbizarre"},
 "collection": {"slug": "pokemon", "name": "Pokémon"},
 "series": "Seed Pokémon · Grass / Poison · フシギダネ",
 "type": "game",
 "flags": [],
 "image": {"url": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png", "format": "PNG", "width": null, "height": null, "self_hosted": false},
 "source": {"url": "https://pokeapi.co/api/v2/pokemon/1", "license": "Pokémon", "attribution": "Source: https://pokeapi.co/api/v2/pokemon/1"},
 "description": "Bulbasaur, character from Pokémon (Seed Pokémon · Grass / Poison · フシギダネ). Image, source and license on Mascodex.",
 "added_in": "V1",
 "url": "https://mascodex-api.shy-truth-5cb7.workers.dev/e/MASCODEX_0000001",
 "json_url": "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries/MASCODEX_0000001",
 "extra": {"family": "Creatures and figures", "origin_type": "Repository"},
 "collection_slug": "pokemon",
 "languages": ["en", "fr"]
}
```

Every card has `available_for_purchase` (0 or 1). A card whose costume is sold by a Mascodex sponsor shop also ends with `purchase`
(one item per shop) and `mascot_product` (first shop, former shape, kept for compatibility), for example
[MASCODEX_0120263](https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries/MASCODEX_0120263):

```json
"available_for_purchase": 1,
"purchase": [{"shop": "SPOTSOUND.FR", "shop_domain": "spotsound.fr", "product_id": 100049, "label": "Blastoise mascot costume",
  "product_url": "https://www.spotsound.fr/en/100049-blastoise-mascot-costume.html", "urls": {"fr": "https://www.spotsound.fr/fr/100049-blastoise-mascot-costume.html", "...": "..."},
  "price": 1378.8, "currency": "EUR", "updated": 1798921200}],
"mascot_product": {"shop": "SPOTSOUND.FR", "shop_domain": "spotsound.fr", "product_id": 100049, "label": "Blastoise mascot costume",
  "url": "https://www.spotsound.fr/en/100049-blastoise-mascot-costume.html", "urls": {"...": "..."}, "price": {"amount": 1378.8, "currency": "EUR", "vat_included": true, "country": "FR"}}
```

The shops signal a new product or a withdrawal to Mascodex; `/e/{id}`, `/v1/entries/{id}` and MCP `get_entry` show it within about
5 minutes, lists and search at the next release.

Field by field, changelog and deprecated fields (`collection_slug`, `languages`): see [SCHEMA.md](SCHEMA.md). The id `MASCODEX_0000001` is given
once and never changed or reused; the former `mx_` id stays in `legacy_id` and is still accepted.

### Lists

`/v1/search`, `/v1/entries` and `/v1/collections/{slug}` return the same envelope:

```json
{"schema_version": "mascodex-entry/2", "page": 1, "per_page": 100, "total": 1025, "pages": 11, "items": [ ...entries... ]}
```

Search adds `q` and `filters`; `/v1/entries` adds `filters`; a collection page adds `collection`, `slug` and `type`.

Order of the lists: by type, then collection (by name), then series, then the order of the source. A collection page lists its entries
series by series. Search lists exact names first, then names that start with the query, then the others; for very common
short words only the first 1,000 names of the index are searched (add a longer word to narrow the search).

The collection pages of the site (`/c/{slug}`) can also be sorted and searched: `?sort=name` (A to Z), `?sort=number`
(card number such as `base1-2` for card collections, else the Mascodex id) and `?q=` (search in this collection, same rules as `/v1/search`
with `collection`). The API equivalent of the search is `GET /v1/search?q=...&collection={slug}`.

## Errors

| Status | When | Body |
|---|---|---|
| 400 | Bad query or filter | `{"error": "The query must contain a word of at least 2 characters."}` |
| 404 | Unknown id, collection, page or endpoint | `{"error": "Unknown id."}` |
| 405 | Wrong HTTP method | `{"error": "GET only"}` |
| 429 | Too many suggestions in a day | `{"ok": false, "error": "Too many suggestions today, please try again tomorrow."}` |
| 429 | More than the fair limit per minute (see [Limits](#limits)) | `{"error": "Too many requests. ...", "limits": {...}}`, header `Retry-After: 60` |
| 401 | Unknown or revoked personal key | `{"error": "This API key is unknown or revoked.", "code": "invalid_key", ...}` |
| 402 | Paid access on: no key, or no credits left | `{"error": ..., "code": "payment_required", "pricing": ..., "account": ...}` |
| 410 | Removed first version of the API (`/api/collections`, `/api/characters/...`, `/api/search`, `/api/quote`) | `{"error": ..., "replacement": ".../v1", "docs": ...}` |
| 403 | Raw data file (`/data/...`) | `{"error": "Raw data files are not public. Use the REST API ..."}` |

## Limits

Mascodex runs on the free plan of Cloudflare Workers, with no paid Cloudflare product (no WAF, no Bot Management on
`workers.dev`). The API and the MCP server are the product: they are open to every client (curl, scripts, AI agents) with a personal key.
What is protected is the HTML site, so that nobody copies it page by page.

| What | Limit | Over the limit |
|---|---|---|
| REST `/v1` and MCP `/mcp`, per IP | 120 requests per minute | HTTP 429 JSON, `Retry-After: 60` |
| Same, with a personal key | 600 requests per minute per key | HTTP 429 JSON |
| HTML pages `/e/`, `/c/`, `/t/`, `/collections`, `/search`, per IP | 5 pages per minute (the gallery, static files, images and `/go` redirects do not count) | HTTP 429 page with a Cloudflare Turnstile check; once passed, 60 pages per minute for 1 hour |
| HTML pages from download tools, headless browsers, site copiers, AI training and SEO crawlers, or without user agent | blocked | HTTP 403 (the API stays open to them) |
| Raw data files `/data/...` (except the gallery files) | not public | HTTP 403, use `/v1` |
| Googlebot, Bingbot, Applebot, YandexBot | not limited | checked by their network (ASN of Google, Microsoft, Apple, Yandex); a crawler name from another network gets 403 |

The limits count per IP and per Cloudflare location and are approximate (Workers Rate Limiting). They are also returned
by `GET /v1` (`limits`). `robots.txt` asks AI training crawlers and site copiers (GPTBot, CCBot, ClaudeBot, Bytespider,
Google-Extended, ...) to stay out, and lets search engines in. Free-plan limits of the whole service: 100,000 Worker
requests per day; static files (gallery, docs, images) do not count.

## Examples

```bash
curl -H "X-Mascodex-Key: mxk_your_key" "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/search?q=kumamon"
curl "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries?type=toy&page=2"
curl "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries?collection=funko-pop&series=Harry%20Potter%20%C2%B7%20Funko%20Pop!%20%2301"
```

JavaScript:

```js
const base = 'https://mascodex-api.shy-truth-5cb7.workers.dev/v1';
const res = await fetch(`${base}/search?q=${encodeURIComponent('kumamon')}`, { headers: { 'X-Mascodex-Key': 'mxk_your_key' } });
const { total, items } = await res.json();
console.log(total, items.map(i => `${i.id} ${i.name} (${i.collection.name}) ${i.image.url}`));
```

Python:

```python
import requests

base = "https://mascodex-api.shy-truth-5cb7.workers.dev/v1"
page, items = 1, []
while True:  # read a whole collection, page by page
    data = requests.get(f"{base}/collections/marvel-champions", params={"page": page}, headers={"X-Mascodex-Key": "mxk_your_key"}, timeout=30).json()
    items += data["items"]
    if page >= data["pages"]:
        break
    page += 1
print(len(items), items[0]["id"], items[0]["name"])
```

## Images and licenses

Images are links to their original sites, except entries flagged `self_hosted` (for example Funko Pop! images upscaled to
300 px by Mascodex). Each image keeps the license of its source (`source.license`, `source.attribution`), and characters
belong to their owners. Open sources and their attribution rules are listed in
[`SOURCE_LICENSES.txt`](../mascot_catalogue/SOURCE_LICENSES.txt).
