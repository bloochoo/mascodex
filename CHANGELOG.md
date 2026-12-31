# Mascodex changelog

One entry per publication of the site, the REST API (`/v1`) and the MCP server (`/mcp`), newest first. Version format: `vYYYY.MM.DD.N` (date of the publication in Paris time, N = publication of the day). The current version is shown at the top right of every page, in `GET /v1` (`release`) and in the MCP `serverInfo.version`. This file is written automatically at publication time.

## v2027.01.02.16 · 02/01/2027 20:46 (Paris time)

- Cards: new field available_for_purchase (0/1) on every card, optional purchase list (shops selling the costume, one item per shop). Shops signal a new product or a withdrawal through a private endpoint; single-card answers show it within 5 minutes.
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Schema: mascodex-entry/2 (mascodex-entry/2: JSON Schema file changed)

## v2027.01.02.15 · 02/01/2027 20:25 (Paris time)

- Paid API launch: accounts with e-mail sign-in link, personal API keys, prepaid credits (EUR 5 = 2,000 requests) through Mollie; paid access not switched on yet (the API stays open). The first version of the API (/api/*) is removed (HTTP 410), use /v1. Mobile layout of the buy block, gallery link style.
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Schema: mascodex-entry/2, unchanged

## v2027.01.02.14 · 02/01/2027 19:50 (Paris time)

- Entry pages: buy block for cards that became a real mascot costume (optional field mascot_product in the card, API and MCP). Collection pages: sort by name or number and search in the collection. Gallery: collection labels link to their collection page.
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Schema: mascodex-entry/2 (mascodex-entry/2: JSON Schema file changed)

## v2027.01.02.13 · 02/01/2027 17:13 (Paris time)

- Smaller data files for the 10 ms CPU budget of the Workers free plan (no change to the data)
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Schema: mascodex-entry/2, unchanged

## v2027.01.02.12 · 02/01/2027 16:18 (Paris time)

- Readable entry URLs /e/<name>-<collection>-MASCODEX_0000001 (old forms redirect with 301), entry page redesign with an "In the same collection" carousel, HTML pages limited to 5 per minute per IP then a Turnstile check, lists ordered by type, collection and series, faster search
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Schema: mascodex-entry/2 (mascodex-entry/2: JSON Schema file changed)

## v2027.01.02.11 · 02/01/2027 15:18 (Paris time)

- Release number and date at the top right of every page, in GET /v1 (release) and in the MCP serverInfo; this CHANGELOG; fair limits per IP on the API and MCP, protection of the HTML pages against copying (see docs/API.md#limits); DiceBear, Robohash and Game-icons reclassified, type emoji removed
- Entries: 1,027,643 (net +0), 0 added, 0 removed
- Collections: 517 (net +0)
- Type changes: DiceBear: emoji -> cartoon, Game-icons: emoji -> game, Robohash: emoji -> cartoon
- Types removed: emoji
- Schema: mascodex-entry/2 (mascodex-entry/2: JSON Schema file changed)

## v2027.01.02.10 · 02/01/2027 13:53 (Paris time)

- New source: Tamashii Nations
- Entries: 1,027,643 (net +6,882)
- Collections: 517 (net +1)
- Schema: mascodex-entry/2, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.9 · 02/01/2027 13:26 (Paris time)

- Permanent ids MASCODEX_0000001... on every entry (old mx_ ids kept as legacy_id); standard card schema mascodex-entry/2 shared by pages, /v1 and MCP; entry page SEO; fixed number of data files (Cloudflare Workers free plan)
- Entries: 1,020,761 (net -206)
- Collections: 516 (net +0)
- Schema: mascodex-entry/2 (mascodex-entry/1 -> mascodex-entry/2)
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.8 · 02/01/2027 13:04 (Paris time)

- New sources: Ink & Power, MapleStory, Warcraft battle pets
- Entries: 1,020,967 (net +5,455)
- Collections: 516 (net +4)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.7 · 02/01/2027 12:18 (Paris time)

- All emoji collections removed (owner decision: Twemoji, Fluent, OpenMoji, Tossface, Blobmoji, Firefox Emoji); Papo, NECA, Safari Ltd and Super7 added
- Entries: 1,015,512 (net +1,493)
- Collections: 512 (net -2)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.6 · 02/01/2027 11:50 (Paris time)

- New sources: source list 2 (toys and cards, parts E and H)
- Entries: 1,014,019 (net +42,442)
- Collections: 514 (net +8)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.5 · 02/01/2027 11:31 (Paris time)

- New sources: wikis passes 2-3 and source list 2 (part F)
- Entries: 971,577 (net +144,608)
- Collections: 506 (net +91)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.4 · 02/01/2027 10:54 (Paris time)

- New sources: Galactic and wikis pass 2 (partial)
- Entries: 826,969 (net +32,682)
- Collections: 415 (net +82)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.3 · 02/01/2027 10:12 (Paris time)

- New sources: wikis, pass 1
- Entries: 794,287 (net +46,598)
- Collections: 333 (net +91)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.2 · 02/01/2027 09:25 (Paris time)

- New sources, batch 1
- Entries: 747,689 (net +64,646)
- Collections: 242 (net +12)
- Schema: mascodex-entry/1, unchanged
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).

## v2027.01.02.1 · 02/01/2027 08:50 (Paris time)

- Catalogue list served separately (index.html under the 25 MiB limit); collections published without the browser image check (owner decision)
- Entries: 683,043
- Collections: 230
- Schema: mascodex-entry/1
- Recorded afterwards from the publication log (per-entry and per-collection details not kept for this release).
