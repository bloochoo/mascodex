<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/brand/mascodex-logo-dark.svg"><img src="assets/brand/mascodex-logo.svg" alt="Mascodex" height="72"></picture></h1>

<p align="center"><b>An open index of mascots and characters.</b></p>

<p align="center"><a href="https://mascodex-api.shy-truth-5cb7.workers.dev/"><b>Try it online</b></a> · <a href="https://mascodex-api.shy-truth-5cb7.workers.dev/api/"><b>Live API</b></a> · <a href="docs/API.md">API docs</a> · <a href="docs/MCP.md">MCP docs</a> · <a href="https://mascodex-api.shy-truth-5cb7.workers.dev/suggest/">Suggest a source</a></p>

<p align="center"><b>Mascodex is sponsored by</b><br><a href="https://www.spotsound.fr/en/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/spotsound-fr.webp"><img src="assets/sponsors/spotsound-fr.webp" alt="SPOTSOUND.FR" height="40"></picture></a> <a href="https://www.spotsound.co.uk/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/spotsound-uk.webp"><img src="assets/sponsors/spotsound-uk.webp" alt="SPOTSOUND.CO.UK" height="40"></picture></a> <a href="https://www.spotsound.ca/en/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/spotsound-ca.webp"><img src="assets/sponsors/spotsound-ca.webp" alt="SPOTSOUND.CA" height="40"></picture></a> <a href="https://www.redbrokoly.com/en/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/redbrokoly.webp"><img src="assets/sponsors/redbrokoly.webp" alt="RedBrokoly.com" height="40"></picture></a> <a href="https://www.biggymonkey.com/en/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/biggymonkey.webp"><img src="assets/sponsors/biggymonkey.webp" alt="BiggyMonkey.com" height="40"></picture></a> <a href="https://www.masticot.com/en/?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/sponsors/dark/masticot.webp"><img src="assets/sponsors/masticot.webp" alt="Masticot.com" height="40"></picture></a></p>

<p align="center"><b>Need a mascot costume? Made to order, delivered worldwide.</b> <a href="https://www.redbrokoly.com/en/form/devisredbrokoly-g1.html?utm_source=mascodex&utm_medium=readme&utm_campaign=sponsor">Get a free quote</a> · your own original mascot, made to order.</p>

**Try it online: https://mascodex-api.shy-truth-5cb7.workers.dev/**

Suggest a source (collection, website or GitHub repo): https://mascodex-api.shy-truth-5cb7.workers.dev/suggest/

## What it is

Mascodex is a searchable index of 1,027,643 mascots and characters in 517 collections: games, anime, cartoons, comics, cards,
plush brands, sports and city mascots, open source mascots, generated avatars and game icons and more. Each entry gives a name, the series or feature,
the source page and a link to the image on its original site. No image is copied into this repository.

The data is meant for research and inspiration. Characters belong to their owners and stay under their own licenses.

## Use the gallery

Download or clone the repository, then open `mascot_catalogue/Mascot_gallery.html` in a recent browser (Chrome, Firefox, Safari, Edge).
Nothing to install, it works offline for the data (images load from their sites).

- Search by name, series or species, and filter by collection or family (Pokémon, Japanese mascots, plush, cards, new entries…).
- Click a picture to open it in the viewer, with a link to its source.
- Use the hearts to build a selection and export it as CSV.
- The "Trade shows" panel lists licenses and exhibitors from the London and Las Vegas licensing shows, with matching entries.

## API (single entry point)

**One base URL for the whole catalogue: https://mascodex-api.shy-truth-5cb7.workers.dev/** · REST under `https://mascodex-api.shy-truth-5cb7.workers.dev/v1`, MCP at `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp`, same data, same standard
card ([mascodex-entry/2](docs/SCHEMA.md), [JSON Schema](schema/entry.v2.json)). Full documentation: [docs/API.md](docs/API.md) · release notes: [CHANGELOG.md](CHANGELOG.md)

Read-only JSON API (CORS enabled). Access with prepaid credits: **€5 for 2,000 requests** (https://mascodex-api.shy-truth-5cb7.workers.dev/pricing); create an account,
buy credits and a personal key at https://mascodex-api.shy-truth-5cb7.workers.dev/account. During the launch the API still answers without a key. Every entry also has its own web page: `https://mascodex-api.shy-truth-5cb7.workers.dev/e/{id}`, collections at `https://mascodex-api.shy-truth-5cb7.workers.dev/collections`.

Every card has a unique public id, `MASCODEX_` followed by 7 digits (`MASCODEX_0000001`, `MASCODEX_0000002`...), given once in order of addition
(oldest versions first) and never changed or reused: a removed entry keeps its number retired, new entries get the next numbers. The id is in the
`Mascodex_ID` column of the CSV files, in the API and MCP answers (`id`) and in the page address `https://mascodex-api.shy-truth-5cb7.workers.dev/e/MASCODEX_0000001`. The former ids
(`mx_` + 12 hex characters) stay valid as `legacy_id`: `/e/mx_...` redirects (301) to the new address and the API and MCP still accept them.

| Endpoint | Returns |
|---|---|
| `GET /v1/search?q=pikachu&page=1&collection=&type=` | Name search, 50 results per page |
| `GET /v1/entries/{id}` | One card by its Mascodex id (`MASCODEX_0000001`; old `mx_...` ids still work) |
| `GET /v1/entries?collection=&series=&type=&page=1` | Browse and filter the whole catalogue, 100 per page |
| `GET /v1/collections` | All collections with slug, type and entries |
| `GET /v1/collections/{slug}?page=1` | Entries of a collection, 100 per page |
| `GET /v1/schema` | JSON Schema of an entry |
| `GET /v1/quote?language=en-GB` | Free quote link for your own original mascot costume |

```bash
curl -H "X-Mascodex-Key: mxk_your_key" "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/search?q=kumamon"
curl "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/entries?type=toy&page=2"
curl "https://mascodex-api.shy-truth-5cb7.workers.dev/v1/collections/pokemon?page=2&key=mxk_your_key"
```

The first version of the API (`/api/...`) was removed on 2 January 2027 (HTTP 410): use `/v1`.

## Use Mascodex in Claude / ChatGPT / Cursor

Mascodex is also a remote MCP server (Streamable HTTP): `https://mascodex-api.shy-truth-5cb7.workers.dev/mcp`. Full documentation: [docs/MCP.md](docs/MCP.md)

Key: your personal key `mxk_...` (https://mascodex-api.shy-truth-5cb7.workers.dev/account, credits at https://mascodex-api.shy-truth-5cb7.workers.dev/pricing). Send it as the `X-Mascodex-Key` header, as `Authorization: Bearer mxk_...`,
or as `?key=mxk_...` in the URL. Each tool call uses one request. During the launch the public key `ILOVEMASCOT` still works.

Tools: `search_characters(query, page)`, `get_entry(id)` (alias `get_character`), `list_entries(collection, series, type, page)`, `list_collections()`, `get_collection(slug, page)`,
`suggest_source(type, url, name, message)`, `get_mascot_quote_link(language)`.

Claude Code:

```bash
claude mcp add --transport http mascodex https://mascodex-api.shy-truth-5cb7.workers.dev/mcp --header "X-Mascodex-Key: mxk_your_key"
```

Claude Desktop or claude.ai (Settings, Connectors, Add custom connector), ChatGPT (developer mode connectors) and other clients that only take a URL:

```
https://mascodex-api.shy-truth-5cb7.workers.dev/mcp?key=mxk_your_key
```

Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "mascodex": {
      "url": "https://mascodex-api.shy-truth-5cb7.workers.dev/mcp",
      "headers": { "X-Mascodex-Key": "mxk_your_key" }
    }
  }
}
```

Test with curl:

```bash
curl -s https://mascodex-api.shy-truth-5cb7.workers.dev/mcp -H "X-Mascodex-Key: mxk_your_key" -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_characters","arguments":{"query":"kumamon"}}}'
```

The server code is in [`mcp-server/`](mcp-server/) (Cloudflare Worker with static assets).

## Data files (folder `mascot_catalogue/`)

| File | Content |
|---|---|
| `Mascot_catalogue_part1.csv` … `Mascot_catalogue_part11.csv` | All 1,027,643 entries, split into 11 parts of less than 40 MB (GitHub file size limit). Every part has the same header; concatenate them (skipping the repeated header) to rebuild the full catalogue. Columns: collection, title, image URL, series or feature, source, family, version, matched license, and `Mascodex_ID` (the unique public id, last column) |
| `Mascot_gallery.html` | The gallery (single file) |
| `Descriptions.json` | Short descriptions given by the sources (Comic Vine deck...), by image URL or source page; cards without one get a factual line built from their fields |
| `Collection_sources.csv` | Source of each collection and counts per version |
| `GitHub_repositories.csv` | GitHub repositories used, method and number of entries |
| `Character_source_directory.csv` | 268 character sources, franchise by franchise (repositories, APIs, wikis, official sites) |
| `Trade_show_characters.csv` | Entries matched to a license present at a trade show |
| `Trade_show_licenses.csv` | Licenses and exhibitors of the trade shows |
| `License_ranking.csv` / `.xlsx` | Licenses ranked by number of characters |
| `SOURCE_LICENSES.txt` | Licenses and attributions of the open sources |

CSV files use `;` as separator, UTF-8 with BOM.

## Collections

| Collection | Entries | Family | Source |
|---|---:|---|---|
| Anime & Manga · Fandom wikis | 116,147 | Other characters and objects |  |
| Comics · Comic Vine | 115,741 | Comics characters |  |
| Anime · AniList | 95,698 | Other characters and objects |  |
| Anime | 71,585 | Other characters and objects | [link](https://raw.githubusercontent.com/Yuyusukii/anime-characters-79k/main/personagens79086.json) |
| Plush · Plush Hunt | 48,193 | Plush |  |
| Warcraft · Wiki | 22,285 | Other characters and objects |  |
| Pokémon · Cards | 22,067 | Cards | [link](https://github.com/PokemonTCG/pokemon-tcg-data/tree/master/cards/en) |
| Cardfight!! Vanguard · Cards | 20,577 | Cards |  |
| Magic · Creatures | 20,193 | Cards | [link](https://api.scryfall.com/bulk-data/oracle-cards) |
| LEGO · Minifigures | 15,251 | Toys and figures |  |
| Pokémon figures · PokéFig | 15,166 | Creatures and figures |  |
| Toys · The Toy Pool | 14,075 | Creatures and figures |  |
| The Elder Scrolls · Wiki | 13,958 | Other characters and objects |  |
| Clipart · OpenClipart | 10,903 | Other characters and objects |  |
| Duel Masters · Cards | 9,753 | Cards |  |
| Battle Spirits · Cards | 9,636 | Cards |  |
| Yu-Gi-Oh! | 9,611 | Cards | [link](https://db.ygoprodeck.com/api/v7/cardinfo.php) |
| Blind boxes · Blind Box Tracker | 8,366 | Creatures and figures |  |
| Mitos y Leyendas · Cards | 7,914 | Cards |  |
| Scooby-Doo · Wiki | 7,522 | Other characters and objects |  |
| Pokémon TCG · TCGdex | 6,958 | Cards |  |
| Tamashii Nations · Tamashii Web | 6,882 | Creatures and figures |  |
| Old School RuneScape · Wiki | 6,862 | Creatures and figures |  |
| Good Smile · Official site | 6,813 | Creatures and figures |  |
| Littlest Pet Shop · LPS Merch | 6,386 | Creatures and figures |  |
| My Little Pony · MLP Merch | 6,097 | Creatures and figures |  |
| Muppets · Wiki | 5,755 | Other characters and objects |  |
| Hearthstone | 5,677 | Cards | [link](https://api.hearthstonejson.com/v1/latest/frFR/cards.collectible.json) |
| Fortnite · Wiki | 5,258 | Other characters and objects |  |
| Buddyfight · Cards | 5,186 | Cards |  |
| The Simpsons · Wiki | 5,114 | Other characters and objects |  |
| Pokémon Trainers · Wiki | 4,977 | Other characters and objects |  |
| BE@RBRICK · Gauntlet Gallery | 4,879 | Creatures and figures |  |
| Legend of the Five Rings · Cards | 4,815 | Cards |  |
| Disney · Wiki | 4,790 | Other characters and objects |  |
| Disney | 4,700 | Other characters and objects | [link](https://api.disneyapi.dev/character?pageSize=10000) |
| Yuru-chara · yuru-character.com | 4,686 | Japanese mascots |  |
| Star Wars · Galactic Figures | 4,246 | Creatures and figures |  |
| WIXOSS · Cards | 4,146 | Cards |  |
| Transformers · Seibertron | 4,080 | Creatures and figures |  |
| Neopets · Jellyneo Rainbow Pool | 3,915 | Creatures and figures |  |
| Transformers · TFU Toy DB | 3,808 | Creatures and figures |  |
| The Fairly OddParents · Wiki | 3,589 | Other characters and objects |  |
| Legends of Chima · Wiki | 3,567 | Other characters and objects |  |
| Inazuma Eleven · Wiki | 3,446 | Other characters and objects |  |
| TMNT · Wiki | 3,380 | Other characters and objects |  |
| Pokémon anime · Wiki | 3,379 | Other characters and objects |  |
| Nendoroid · Nendoroid Heaven | 3,349 | Creatures and figures |  |
| Digimon · Cards | 3,336 | Cards | [link](https://digimoncard.io/api-public/search.php?type=Digimon) |
| One Piece · Cards | 3,312 | Cards | [link](https://optcgapi.com/api/allSetCards/) |
| Shadowverse · Cards | 3,293 | Cards |  |
| Genshin Impact · Wiki | 3,250 | Other characters and objects |  |
| Animal Jam · Wiki | 3,179 | Other characters and objects |  |
| Final Fantasy · Wiki | 3,167 | Other characters and objects |  |
| Fortnite | 2,980 | Other characters and objects | [link](https://fortnite-api.com/v2/cosmetics/br) |
| Hearthstone · Battlegrounds | 2,745 | Cards | [link](https://api.hearthstonejson.com/v1/latest/enUS/cards.json) |
| Yuru-chara · Archives | 2,716 | Japanese mascots | [link](https://www.yurugp.jp/yvs/vote/rankings/year/2013) |
| Disney Lorcana | 2,710 | Cards | [link](https://lorcanajson.org/files/current/en/allCards.json) |
| Mascots · Wikimedia Commons | 2,675 | Mascots |  |
| Mario Enemies · Wiki | 2,666 | Other characters and objects |  |
| Persona · Wiki | 2,660 | Other characters and objects |  |
| Yu-Gi-Oh! Characters · Wiki | 2,609 | Other characters and objects |  |
| Transformers · Wiki | 2,515 | Other characters and objects |  |
| Brave Frontier · Wiki | 2,479 | Other characters and objects |  |
| Kamen Rider · Zukan | 2,400 | International characters |  |
| OpenGame · 3D characters | 2,371 | Mascots and characters |  |
| Family Guy · Wiki | 2,364 | Other characters and objects |  |
| Minecraft · Minecraft Merch | 2,311 | Creatures and figures |  |
| How to Train Your Dragon · Wiki | 2,159 | Other characters and objects |  |
| Borderlands · Wiki | 2,143 | Other characters and objects |  |
| Fire Emblem Heroes · Wiki | 2,116 | Other characters and objects |  |
| SpongeBob SquarePants · Wiki | 2,010 | Other characters and objects |  |
| Diablo · Wiki | 1,976 | Other characters and objects |  |
| South Park · Wiki | 1,957 | Other characters and objects |  |
| Blind boxes · Redol | 1,956 | Creatures and figures |  |
| Fate · Wiki | 1,916 | Other characters and objects |  |
| Puzzle & Dragons · PAD Wiki | 1,914 | Creatures and figures |  |
| Funko Pop! · Pop Vinyls | 1,897 | Creatures and figures |  |
| LoL skins | 1,865 | Other characters and objects | [link](https://ddragon.leagueoflegends.com/cdn/15.24.1/data/en_US/championFull.json) |
| Fallout · Wiki | 1,809 | Other characters and objects |  |
| Super Mario · Wiki | 1,779 | Other characters and objects |  |
| Monster Strike · Wiki | 1,737 | Creatures and figures |  |
| Super7 · Official store | 1,716 | Creatures and figures |  |
| Kaiju figures · Kaiju Battle | 1,652 | Creatures and figures |  |
| Plants vs. Zombies · Wiki | 1,608 | Other characters and objects |  |
| Soulcalibur · Wiki | 1,594 | Other characters and objects |  |
| Yo-kai Watch · Wiki | 1,578 | Other characters and objects |  |
| American Dad! · Wiki | 1,561 | Other characters and objects |  |
| Final Fantasy TCG · Cards | 1,544 | Cards |  |
| Skylanders · Wiki | 1,544 | Other characters and objects |  |
| Rugrats · Wiki | 1,542 | Other characters and objects |  |
| Zelda · Wiki | 1,539 | Other characters and objects |  |
| Dragon City · Wiki | 1,528 | Creatures and figures |  |
| Funko Pop! | 1,517 | Toys and figures |  |
| Jellycat · Jelly Collector | 1,503 | Plush |  |
| He-Man · Wiki | 1,501 | Other characters and objects |  |
| Monster High · MH Merch | 1,494 | Creatures and figures |  |
| Flight Rising · Familiars | 1,467 | Creatures and figures |  |
| Digimon | 1,441 | Creatures and figures | [link](https://raw.githubusercontent.com/guitaripod/digidex/master/data/index.json) |
| Digimon · Wiki | 1,384 | Other characters and objects |  |
| Ben 10 · Wiki | 1,347 | Other characters and objects |  |
| Winx · Wiki | 1,339 | Other characters and objects |  |
| Yuru-chara · Japan | 1,331 | Japanese mascots | [link](https://www.yurugp.jp/yvs/vote/rankings/year/2020) |
| Mega Man · Wiki | 1,327 | Other characters and objects |  |
| Shopkins · Wiki | 1,256 | Other characters and objects |  |
| Squishable | 1,256 | Plush | [link](https://www.squishable.com/products.json?limit=250) |
| Monster Rancher · Wiki | 1,250 | Other characters and objects |  |
| Spore · Wiki | 1,249 | Other characters and objects |  |
| Barbie · Fashiondollz | 1,237 | Creatures and figures |  |
| Pixar · Wiki | 1,224 | Other characters and objects |  |
| The Simpsons | 1,182 | United States | [link](https://thesimpsonsapi.com/api/characters) |
| Arthur · Wiki | 1,154 | Other characters and objects |  |
| Adventure Time · Wiki | 1,129 | Other characters and objects |  |
| Weiss Schwarz · Cards | 1,119 | Cards |  |
| Legends of Runeterra · Cards | 1,113 | Cards |  |
| Tom and Jerry · Wiki | 1,068 | Other characters and objects |  |
| Rick and Morty · Wiki | 1,051 | Other characters and objects |  |
| Warframe · Wiki | 1,040 | Other characters and objects |  |
| Naruto | 1,029 | Other characters and objects | [link](https://dattebayo-api.onrender.com/characters?limit=2000) |
| Pokémon | 1,025 | Creatures and figures | [link](https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon.csv) |
| Big City Greens · Wiki | 1,009 | Other characters and objects |  |
| World of Warcraft · Battle Pets | 1,009 | Creatures and figures |  |
| Naruto · Wiki | 1,006 | Other characters and objects |  |
| Dora the Explorer · Wiki | 974 | Other characters and objects |  |
| Grand Archive · Cards | 945 | Cards |  |
| DragonVale · Wiki | 938 | Creatures and figures |  |
| Amiibo | 924 | Creatures and figures | [link](https://raw.githubusercontent.com/N3evin/AmiiboAPI/master/database/amiibo.json) |
| League of Legends · Wiki | 908 | Other characters and objects |  |
| L.O.L. Surprise! · Wiki | 899 | Other characters and objects |  |
| King of the Hill · Wiki | 875 | Other characters and objects |  |
| Honkai Star Rail · Wiki | 870 | Other characters and objects |  |
| Smurfs · Wiki | 857 | Other characters and objects |  |
| Poppy Playtime · Wiki | 856 | Other characters and objects |  |
| DreamWorks · Wiki | 851 | Other characters and objects |  |
| Disney Doorables · MyDoorables | 845 | Creatures and figures |  |
| TV series · TVmaze | 843 | International characters | [link](https://www.tvmaze.com/characters/1377684/wild-kratts-aviva-corcovado) |
| Phineas and Ferb · Wiki | 826 | Other characters and objects |  |
| Rick and Morty | 826 | Other characters and objects | [link](https://rickandmortyapi.com/api/character) |
| Sonic · Wiki | 812 | Other characters and objects |  |
| Sylvanian Families · Wiki | 798 | Other characters and objects |  |
| Garfield · Wiki | 797 | Other characters and objects |  |
| Hello Kitty and Sanrio · Wiki | 795 | Other characters and objects |  |
| Dragon Ball Super Masters · Cards | 787 | Cards |  |
| Safari Ltd · Official shop | 770 | Creatures and figures |  |
| CollectA · Official catalogue | 767 | Creatures and figures |  |
| King of Fighters · Wiki | 765 | Other characters and objects |  |
| Angry Birds · Wiki | 763 | Other characters and objects |  |
| Adopt Me! · Wiki | 762 | Other characters and objects |  |
| My Singing Monsters · Wiki | 740 | Other characters and objects |  |
| Blue's Clues · Wiki | 738 | Other characters and objects |  |
| The Battle Cats · Wiki | 735 | Creatures and figures |  |
| StarCraft · Wiki | 730 | Other characters and objects |  |
| Metroid · Wiki | 722 | Other characters and objects |  |
| Godzilla · Kaiju | 718 | Creatures and figures |  |
| Thomas & Friends · Wiki | 708 | Other characters and objects |  |
| Wuthering Waves · Wiki | 701 | Other characters and objects |  |
| Paladins · Wiki | 694 | Other characters and objects |  |
| Futurama · Wiki | 691 | Other characters and objects |  |
| Star Wars Unlimited | 680 | Cards | [link](https://github.com/Team-Zura/swu-cards-json) |
| DuckTales · Wiki | 661 | Other characters and objects |  |
| Mascots · Wikidata | 658 | International characters | [link](https://query.wikidata.org/) |
| Saint Seiya · Wiki | 648 | Other characters and objects |  |
| Aurora | 643 | Plush | [link](https://auroragift.com/products.json?limit=250) |
| Bakugan · Wiki | 637 | Other characters and objects |  |
| Dark Souls · Wiki | 626 | Other characters and objects |  |
| Papo · Official shop | 619 | Creatures and figures |  |
| Schleich · Animobil | 619 | Creatures and figures |  |
| Don't Starve · Wiki | 616 | Other characters and objects |  |
| Despicable Me · Wiki | 615 | Other characters and objects |  |
| Elden Ring · Wiki | 615 | Other characters and objects |  |
| Bob’s Burgers | 589 | United States | [link](https://bobsburgers-api.herokuapp.com/characters/) |
| Mass Effect · Wiki | 579 | Other characters and objects |  |
| Powerpuff Girls · Wiki | 560 | Other characters and objects |  |
| Dragon Village Collection · Wiki | 559 | Creatures and figures |  |
| One Piece · Wiki | 558 | Other characters and objects |  |
| Redwall · Wiki | 556 | Other characters and objects |  |
| Anime supplement | 541 | Other characters and objects | [link](https://raw.githubusercontent.com/arda-/anime-character-offline-database/prod/latest/characters.min.json) |
| Hanyu · World Character Summit | 541 | Japanese mascots | [link](https://gotouchi-chara.jp/hanyu2026/chara.html) |
| Piggy · Wiki | 533 | Other characters and objects |  |
| The Loud House · Wiki | 528 | Other characters and objects |  |
| Marvel Champions | 517 | Cards | [link](https://github.com/zzorba/marvelsdb-json-data) |
| Zoids · Wiki | 516 | Other characters and objects |  |
| TFT · Little Legends | 514 | Creatures and figures | [link](https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/companions.json) |
| Shrek · Wiki | 511 | Other characters and objects |  |
| Halo · Wiki | 505 | Other characters and objects |  |
| My Little Pony · Wiki | 504 | Other characters and objects |  |
| Dragalia Lost · Wiki | 502 | Other characters and objects |  |
| Chaotic · Wiki | 500 | Other characters and objects |  |
| Zootopia · Wiki | 500 | Other characters and objects |  |
| Spyro · Wiki | 494 | Other characters and objects |  |
| Animal Crossing | 476 | Creatures and figures | [link](https://raw.githubusercontent.com/Norviah/animal-crossing/master/json/data/Villagers.json) |
| FF XIV · Triple Triad | 475 | Cards | [link](https://ffxivcollect.com/api/triad/cards) |
| Palm Pals | 474 | Plush | [link](https://palmpals.com/products.json?limit=250) |
| Avatar · The Last Airbender | 467 | International characters | [link](https://last-airbender-api.fly.dev/api/v1/characters?perPage=1000) |
| Marvel Contest of Champions · Wiki | 466 | Other characters and objects |  |
| Hunter x Hunter · Wiki | 463 | Other characters and objects |  |
| Animaniacs · Wiki | 461 | Other characters and objects |  |
| Girls' Frontline · IOP Wiki | 460 | Other characters and objects |  |
| Superheroes | 455 | Other characters and objects | [link](https://akabab.github.io/superhero-api/api/all.json) |
| Dragon Ball Super Fusion World · Cards | 454 | Cards |  |
| Grow a Garden · Wiki | 452 | Other characters and objects |  |
| Donkey Kong · Wiki | 451 | Other characters and objects |  |
| Animal Crossing · Wiki | 445 | Other characters and objects |  |
| Bionicle · BS01 · Wiki | 445 | Other characters and objects |  |
| Looney Tunes · Wiki | 437 | Other characters and objects |  |
| Kung Fu Panda · Wiki | 433 | Other characters and objects |  |
| Star Fox · Wiki | 433 | Other characters and objects |  |
| Gashapon · Bandai official shop | 416 | Creatures and figures |  |
| Warmies | 408 | Plush | [link](https://www.warmies.com/products.json?limit=250) |
| Trolls · Wiki | 401 | Other characters and objects |  |
| Tiny Toon Adventures · Wiki | 399 | Other characters and objects |  |
| Bratz · Wiki | 398 | Other characters and objects |  |
| Gophers (Go) | 394 | Creatures and figures | [link](https://github.com/egonelbre/gophers) |
| Monster High · Wiki | 386 | Other characters and objects |  |
| Bomberman · Wiki | 384 | Other characters and objects |  |
| Avatar · Wiki | 383 | Other characters and objects |  |
| PAW Patrol · Wiki | 382 | Other characters and objects |  |
| Harry Potter · Potter DB | 381 | International characters | [link](https://api.potterdb.com/v1/characters) |
| Nexomon | 381 | Creatures and figures | [link](https://github.com/Owen-Splat/Nexomon-Extinction-Database) |
| Overwatch · Wiki | 373 | Other characters and objects |  |
| Dragon Ball · Wiki | 371 | Other characters and objects |  |
| Cartoons · BCDB | 367 | Other characters and objects |  |
| Mascots · Max Mascot Madness | 367 | International characters |  |
| Barney · Wiki | 359 | Other characters and objects |  |
| Octopath Traveler · Wiki | 358 | Other characters and objects |  |
| Regular Show · Wiki | 357 | Other characters and objects |  |
| Cookie Run · Wiki | 352 | Other characters and objects |  |
| Enchantimals · Wiki | 342 | Other characters and objects |  |
| Arknights | 339 | Other characters and objects | [link](https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/character_table.json) |
| Five Nights at Freddy's · Wiki | 334 | Other characters and objects |  |
| We Bare Bears · Wiki | 328 | Other characters and objects |  |
| Subway Surfers · Wiki | 326 | Other characters and objects |  |
| Dungeons & Dragons · SRD | 322 | Creatures and figures | [link](https://github.com/5e-bits/5e-database) |
| Pokémon forms | 322 | Creatures and figures | [link](https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon.csv) |
| JoJo · Wiki | 317 | Other characters and objects |  |
| LINE FRIENDS and BT21 | 317 | Plush | [link](https://store.linefriends.com/products.json?limit=250) |
| Lalaloopsy · Wiki | 312 | Other characters and objects |  |
| Bubble Guppies · Wiki | 308 | Other characters and objects |  |
| Raid Shadow Legends · Wiki | 303 | Other characters and objects |  |
| The Amazing World of Gumball · Wiki | 302 | Other characters and objects |  |
| Jimmy Neutron · Wiki | 301 | Other characters and objects |  |
| Madagascar · Wiki | 300 | Other characters and objects |  |
| NECA · Official store | 299 | Creatures and figures |  |
| Teletubbies · Wiki | 298 | Other characters and objects |  |
| Code Lyoko · Wiki | 297 | Other characters and objects |  |
| Hey Arnold! · Wiki | 297 | Other characters and objects |  |
| Dexter's Laboratory · Wiki | 295 | Other characters and objects |  |
| Hotel Transylvania · Wiki | 295 | Other characters and objects |  |
| Numberblocks · Wiki | 294 | Other characters and objects |  |
| Octonauts · Wiki | 294 | Other characters and objects |  |
| Courage the Cowardly Dog · Wiki | 292 | Other characters and objects |  |
| Rabbids · Wiki | 292 | Other characters and objects |  |
| Samurai Jack · Wiki | 291 | Other characters and objects |  |
| Sanrio | 287 | Plush | [link](https://www.sanrio.com/collections/plush/products.json?limit=250) |
| Wander Over Yonder · Wiki | 287 | Other characters and objects |  |
| One-Punch Man · Wiki | 285 | Other characters and objects |  |
| Fire Emblem · Wiki | 284 | Other characters and objects |  |
| Gravity Falls · Wiki | 281 | Other characters and objects |  |
| Danny Phantom · Wiki | 280 | Other characters and objects |  |
| Onmyoji · Wiki | 280 | Creatures and figures |  |
| Slugterra · Wiki | 279 | Other characters and objects |  |
| Ultraman · Kaiju Encyclopedia | 278 | Creatures and figures |  |
| Game-icons | 272 | Creatures and figures | [link](https://github.com/game-icons/icons) |
| Nikke · Wiki | 269 | Other characters and objects |  |
| Mortal Kombat · Wiki | 263 | Other characters and objects |  |
| Haikyuu!! · Wiki | 262 | Other characters and objects |  |
| Teen Titans · Wiki | 259 | Other characters and objects |  |
| Fairy Tail · Wiki | 255 | Other characters and objects |  |
| Miraculous · Wiki | 255 | Other characters and objects |  |
| The Croods · Wiki | 255 | Other characters and objects |  |
| AFK Arena · AFK Global | 250 | Other characters and objects |  |
| Rainbow High · Wiki | 249 | Other characters and objects |  |
| Bleach · Wiki | 245 | Other characters and objects |  |
| Ice Age · Wiki | 244 | Other characters and objects |  |
| Hamtaro · Wiki | 241 | Other characters and objects |  |
| Moshi Monsters · Wiki | 241 | Other characters and objects |  |
| Darkwing Duck · Wiki | 236 | Other characters and objects |  |
| Langrisser · Wiki | 236 | Other characters and objects |  |
| Kirby | 232 | Creatures and figures | [link](https://wikirby.com/wiki/Category:Characters) |
| Castlevania · Wiki | 229 | Other characters and objects |  |
| Mobile Legends · Wiki | 226 | Games |  |
| Fictional characters · Wikidata | 222 | International characters |  |
| MetaZoo · Cards | 215 | Cards |  |
| Pac-Man · Wiki | 214 | Other characters and objects |  |
| Club Penguin · Wiki | 213 | Other characters and objects |  |
| San-X · Characters | 213 | International characters |  |
| Chowder · Wiki | 211 | Other characters and objects |  |
| Dota Underlords · Wiki | 211 | Other characters and objects |  |
| Yu Yu Hakusho · Wiki | 211 | Other characters and objects |  |
| Ever After High · EAH Merch | 210 | Creatures and figures |  |
| Kirby · Wiki | 209 | Other characters and objects |  |
| Peppa Pig · Wiki | 208 | Other characters and objects |  |
| Zelda · Tears of the Kingdom | 202 | Creatures and figures | [link](https://api.hyrule-compendium.com/v3/compendium/all?game=totk) |
| Bloodborne · Wiki | 201 | Other characters and objects |  |
| Limbus Company · LimbusDeck | 200 | Other characters and objects |  |
| W.I.T.C.H. · Wiki | 199 | Other characters and objects |  |
| Wesnoth | 197 | Other characters and objects | [link](https://github.com/wesnoth/wesnoth) |
| Flesh and Blood · Cards | 195 | Cards |  |
| Care Bears · Wiki | 193 | Other characters and objects |  |
| Gargoyles · Wiki | 192 | Other characters and objects |  |
| My Hero Academia · Wiki | 190 | Other characters and objects |  |
| Exode · Interactive mascots | 189 | Mascots and characters |  |
| Ratchet & Clank · Wiki | 189 | Other characters and objects |  |
| AFK Journey · Wiki | 187 | Other characters and objects |  |
| LittleBigPlanet · Wiki | 186 | Other characters and objects |  |
| Warrior Cats · Wiki | 181 | Other characters and objects |  |
| Foster's Home for Imaginary Friends · Wiki | 180 | Other characters and objects |  |
| Yuru-chara · morettiamye dataset | 177 | Japanese mascots |  |
| Zig & Sharko · Wiki | 177 | Other characters and objects |  |
| Steven Universe · Wiki | 176 | Other characters and objects |  |
| Monster Hunter · Wiki | 175 | Other characters and objects |  |
| Amphibia · Wiki | 173 | Other characters and objects |  |
| Banjo-Kazooie · Wiki | 173 | Other characters and objects |  |
| Doraemon · Wiki | 173 | Other characters and objects |  |
| Hades · Wiki | 172 | Other characters and objects |  |
| League of Legends | 172 | Other characters and objects | [link](https://ddragon.leagueoflegends.com/cdn/15.24.1/data/en_US/championFull.json) |
| Bayonetta · Wiki | 167 | Other characters and objects |  |
| Smiling Friends · Wiki | 164 | Other characters and objects |  |
| Zelda · Breath of the Wild | 164 | Creatures and figures | [link](https://api.hyrule-compendium.com/v3/compendium/all) |
| Cuphead · Wiki | 163 | Other characters and objects |  |
| Temtem · Temtem Wiki | 163 | Creatures and figures |  |
| Warframe | 163 | Other characters and objects | [link](https://api.warframestat.us/warframes) |
| Recess · Wiki | 162 | Other characters and objects |  |
| Vampire Survivors · Wiki | 161 | Other characters and objects |  |
| Honkai Impact 3rd · Wiki | 160 | Other characters and objects |  |
| Cult of the Lamb · Wiki | 156 | Other characters and objects |  |
| Marvel Rivals · Wiki | 155 | Other characters and objects |  |
| Blue Lock · Wiki | 154 | Other characters and objects |  |
| Infinity Train · Wiki | 154 | Other characters and objects |  |
| Mascots · Brandbornn | 154 | International characters |  |
| Nier · Wiki | 153 | Other characters and objects |  |
| Bionicle · Wiki | 151 | Other characters and objects |  |
| Blue Archive · Wiki | 151 | Other characters and objects |  |
| Path to Nowhere · Wiki | 150 | Games |  |
| Git-FED · Mascots | 149 | Mascots and characters |  |
| Bugsnax · Wiki | 148 | Other characters and objects |  |
| Dead by Daylight · Wiki | 148 | Other characters and objects |  |
| Hero Factory · Wiki | 148 | Other characters and objects |  |
| Monkie Kid · Wiki | 144 | Other characters and objects |  |
| Splatoon · Wiki | 144 | Other characters and objects |  |
| Korea · Local mascots (AKS) | 142 | International characters |  |
| Magi-Nation · Cards | 140 | Cards |  |
| Ape Escape · Wiki | 138 | Other characters and objects |  |
| Crash Bandicoot · Wiki | 138 | Other characters and objects |  |
| Rio · Wiki | 138 | Other characters and objects |  |
| Curious George · Wiki | 137 | Other characters and objects |  |
| Palworld · Paldex | 137 | International characters | [link](https://github.com/mlg404/palworld-paldex-api) |
| Princess Connect! Re:Dive · Wiki | 136 | Other characters and objects |  |
| Touhou · Wiki | 136 | Other characters and objects |  |
| Kick Buttowski · Wiki | 133 | Other characters and objects |  |
| Idle Heroes · Wiki | 132 | Other characters and objects |  |
| Shantae · Wiki | 132 | Other characters and objects |  |
| The Owl House · Wiki | 132 | Other characters and objects |  |
| The Wild Thornberrys · Wiki | 131 | Other characters and objects |  |
| Blue Archive | 130 | Other characters and objects | [link](https://schaledb.com/data/en/students.json) |
| Smite · Wiki | 130 | Other characters and objects |  |
| Craig of the Creek · Wiki | 127 | Other characters and objects |  |
| Sing · Wiki | 126 | Other characters and objects |  |
| Baby Shark · Wiki | 123 | Other characters and objects |  |
| Bluey · Wiki | 123 | Other characters and objects |  |
| Slime Rancher · Wiki | 123 | Other characters and objects |  |
| Bob the Builder · Wiki | 122 | Other characters and objects |  |
| Epic Seven · Fandom | 122 | Other characters and objects |  |
| Strawberry Shortcake · Wiki | 119 | Other characters and objects |  |
| Devil May Cry · Wiki | 117 | Other characters and objects |  |
| Doors · Wiki | 116 | Other characters and objects |  |
| Honor of Kings · Wiki | 115 | Games |  |
| Okami · Wiki | 115 | Other characters and objects |  |
| Kim Possible · Wiki | 111 | Other characters and objects |  |
| Bluey | 107 | Australia | [link](https://www.bluey.tv/characters/) |
| Super Mario Bros. Wonder | 107 | Creatures and figures | [link](https://www.mariowiki.com/Gallery:Super_Mario_Bros._Wonder) |
| Duelyst | 105 | Other characters and objects | [link](https://github.com/open-duelyst/duelyst) |
| Franklin · Wiki | 105 | Other characters and objects |  |
| Flapjack · Wiki | 104 | Other characters and objects |  |
| Reverse: 1999 · Wiki | 103 | Other characters and objects |  |
| Bellzi | 102 | Plush | [link](https://bellzi.com/products.json?limit=250) |
| Genshin Impact | 101 | Other characters and objects | [link](https://github.com/genshindev/api) |
| Honkai Star Rail | 101 | Other characters and objects | [link](https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en/characters.json) |
| Chrono Trigger · Wiki | 99 | Other characters and objects |  |
| Guilty Gear · Wiki | 99 | Other characters and objects |  |
| Monster Sanctuary · Wiki | 98 | Creatures and figures |  |
| Tintin | 98 | France and Belgium | [link](https://www.tintin.com/fr/characters) |
| Demon Slayer · Wiki | 96 | Other characters and objects |  |
| Detective Conan · Wiki | 96 | Other characters and objects |  |
| Bloons · Wiki | 95 | Other characters and objects |  |
| Mr. Men Little Miss | 95 | United Kingdom | [link](https://mrmen.com/pages/characters) |
| Black Clover · Wiki | 94 | Other characters and objects |  |
| Pingu · Wiki | 94 | Other characters and objects |  |
| Shovel Knight · Wiki | 94 | Other characters and objects |  |
| Apex Legends · Wiki | 92 | Other characters and objects |  |
| Hatchimals · Wiki | 92 | Other characters and objects |  |
| Re:Zero · Wiki | 92 | Other characters and objects |  |
| Sailor Moon · Wiki | 92 | Other characters and objects |  |
| Hello Neighbor · Wiki | 91 | Other characters and objects |  |
| Caillou · Wiki | 90 | Other characters and objects |  |
| Postman Pat · Wiki | 90 | Other characters and objects |  |
| Monster Hunter World | 87 | Creatures and figures | [link](https://github.com/gatheringhallstudios/MHWorldData) |
| Skullgirls · Wiki | 86 | Other characters and objects |  |
| CatDog · Wiki | 85 | Other characters and objects |  |
| Johnny Bravo · Wiki | 84 | Other characters and objects |  |
| Beyblade · Wiki | 82 | Other characters and objects |  |
| Attack on Titan · Wiki | 81 | Other characters and objects |  |
| Clash of Clans · Wiki | 80 | Other characters and objects |  |
| Super Mario Odyssey | 80 | Creatures and figures | [link](https://www.mariowiki.com/Gallery:Super_Mario_Odyssey) |
| Lucky Luke · Wiki | 79 | Other characters and objects |  |
| Klonoa · Wiki | 78 | Other characters and objects |  |
| Garten of Banban · Wiki | 77 | Other characters and objects |  |
| Star Wars Galaxy of Heroes · Wiki | 77 | Games |  |
| Azur Lane · Wiki | 74 | Other characters and objects |  |
| Jak and Daxter · Wiki | 74 | Other characters and objects |  |
| Street Fighter · Wiki | 74 | Other characters and objects |  |
| Fireman Sam · Wiki | 73 | Other characters and objects |  |
| Wallace and Gromit · Wiki | 72 | Other characters and objects |  |
| Hazbin Hotel · Wiki | 71 | Other characters and objects |  |
| Brawlhalla · Wiki | 70 | Other characters and objects |  |
| Dislyte · Official | 70 | Games |  |
| Noddy · Wiki | 70 | Other characters and objects |  |
| Castle Crashers · Wiki | 69 | Other characters and objects |  |
| Shaun the Sheep · Wiki | 69 | Other characters and objects |  |
| Super Mario 3D World | 69 | Creatures and figures | [link](https://www.mariowiki.com/Gallery:Super_Mario_3D_World) |
| Sly Cooper · Wiki | 68 | Other characters and objects |  |
| EarthBound · Wiki | 67 | Other characters and objects |  |
| AFK Arena · Wiki | 66 | Other characters and objects |  |
| Guild Wars 2 · Pets | 66 | Creatures and figures | [link](https://api.guildwars2.com/v2/pets?ids=all&lang=fr) |
| Deadlock · Wiki | 65 | Other characters and objects |  |
| Fullmetal Alchemist · Wiki | 65 | Other characters and objects |  |
| Zenless Zone Zero | 65 | Other characters and objects | [link](https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/zzz/avatars.json) |
| Dandy's World · Wiki | 64 | Other characters and objects |  |
| Counter-Strike 2 | 63 | Other characters and objects | [link](https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/agents.json) |
| Spy x Family · Wiki | 61 | Other characters and objects |  |
| Brawl Stars · Wiki | 60 | Other characters and objects |  |
| Robohash | 60 | Creatures and figures | [link](https://github.com/e1ven/Robohash) |
| Chuggington · Wiki | 57 | Other characters and objects |  |
| Deltarune · Wiki | 57 | Other characters and objects |  |
| Monster Jam · Wiki | 57 | Other characters and objects |  |
| Pororo · Wiki | 56 | Other characters and objects |  |
| Cocomelon · Wiki | 55 | Other characters and objects |  |
| Overwatch | 55 | Other characters and objects | [link](https://overfast-api.tekrop.fr/heroes) |
| Murder Drones · Wiki | 54 | Other characters and objects |  |
| Naruto · Portraits | 54 | International characters | [link](https://github.com/sriniously/narutodb-website) |
| Cloudy with a Chance of Meatballs · Wiki | 53 | Other characters and objects |  |
| Italian Brainrot | 51 | International characters | [link](https://github.com/balaboom123/awesome-italian-brainrot) |
| Dragon Ball | 50 | Other characters and objects | [link](https://dragonball-api.com/api/characters?limit=100) |
| Mascots · Mascot Hall of Fame | 49 | International characters |  |
| My Little Pony | 49 | Creatures and figures | [link](https://ponyapi.net/v1/character/all) |
| Super Smash Bros. | 49 | Creatures and figures | [link](https://www.smashbros.com/assets_v2/data/fighter.json) |
| A Hat in Time · Wiki | 48 | Other characters and objects |  |
| Death Note · Wiki | 48 | Other characters and objects |  |
| Open source mascots | 48 | Creatures and figures | [link](https://github.com/aldeka/rustacean.net) |
| Chainsaw Man · Wiki | 47 | Other characters and objects |  |
| Pepper Ann · Wiki | 47 | Other characters and objects |  |
| Coromon · Wiki | 46 | Other characters and objects |  |
| Ace Attorney · Wiki | 44 | Other characters and objects |  |
| Robocar Poli · Wiki | 44 | Other characters and objects |  |
| Sword Art Online · Wiki | 43 | Other characters and objects |  |
| Jujutsu Kaisen · Wiki | 42 | Other characters and objects |  |
| Tokyo Ghoul · Wiki | 41 | Other characters and objects |  |
| DiceBear | 40 | Creatures and figures | [link](https://github.com/dicebear/dicebear) |
| Evangelion · Wiki | 38 | Other characters and objects |  |
| Baldi's Basics · Wiki | 34 | Other characters and objects |  |
| Mob Psycho 100 · Wiki | 33 | Other characters and objects |  |
| The Amazing Digital Circus · Wiki | 33 | Other characters and objects |  |
| FF XIV · Mounts | 31 | Creatures and figures | [link](https://ffxivcollect.com/api/mounts) |
| Terraria · Wiki | 31 | Other characters and objects |  |
| Valorant | 30 | Other characters and objects | [link](https://valorant-api.com/v1/agents?isPlayableCharacter=true) |
| Dragon Ball transformations | 29 | Other characters and objects | [link](https://dragonball-api.com/api/transformations?limit=100) |
| The Smurfs | 29 | France and Belgium | [link](https://www.smurf.com/en) |
| Undertale · Wiki | 29 | Other characters and objects |  |
| Pusheen | 28 | Plush | [link](https://shop.pusheen.com/products.json?limit=250) |
| Rainbow Friends · Wiki | 28 | Other characters and objects |  |
| GUND | 27 | Plush | [link](https://gund.com/products.json?limit=250) |
| Lilo & Stitch · Wiki | 25 | Other characters and objects |  |
| MascotCraft · Open Source Mascots | 24 | Mascots and characters |  |
| Wakfu · Wiki | 24 | Other characters and objects |  |
| Bee Swarm Simulator · Wiki | 23 | Other characters and objects |  |
| Miraculous | 23 | France and Belgium | [link](https://miraculous.com/characters/ladybug/) |
| Tokidoki | 23 | Plush | [link](https://www.tokidoki.it/collections/plush/products.json?limit=250) |
| Darkest Dungeon · Wiki | 21 | Other characters and objects |  |
| Gloomy Bear | 21 | Plush | [link](https://gloomybearstore.com/products.json?limit=250) |
| Professor Layton · Wiki | 21 | Other characters and objects |  |
| Sesame Street | 21 | United States | [link](https://sesameworkshop.org/our-work/shows/sesame-street/sesame-street-characters/abby-cadabby/) |
| The Muppets | 21 | United States | [link](https://muppets.disney.com/characters) |
| Xenoblade · Wiki | 20 | Other characters and objects |  |
| Anpanman · Wiki | 18 | Other characters and objects |  |
| Peppa Pig | 18 | United Kingdom | [link](https://www.peppapig.com/en-us/characters) |
| Chip 'n Dale · Wiki | 16 | Other characters and objects |  |
| Summoners War · Wiki | 16 | Other characters and objects |  |
| Chiikawa · Wiki | 15 | Other characters and objects |  |
| Comics · Ink & Power | 15 | Comics characters |  |
| Star Wars | 15 | Other characters and objects | [link](https://akabab.github.io/starwars-api/api/all.json) |
| Medabots · Wiki | 13 | Other characters and objects |  |
| Open5e | 12 | Creatures and figures | [link](https://api.open5e.com/v1/monsters/?limit=4000) |
| Peanuts | 12 | United States | [link](https://www.peanuts.com/about/charlie-brown) |
| Pikmin · Wiki | 12 | Other characters and objects |  |
| Sanrio · Portraits | 12 | International characters | [link](https://www.sanrio.com/pages/characters) |
| Dr. Stone · Wiki | 11 | Other characters and objects |  |
| Gabby’s Dollhouse | 11 | United States | [link](https://www.gabbysdollhouse.com/characters) |
| Ninjago · Wiki | 11 | Other characters and objects |  |
| Barbapapa | 10 | France and Belgium | [link](https://www.barbapapa.com/barbapapa-est-le-papa-de-la-famille-fr/) |
| One Piece · Crew | 10 | International characters | [link](https://github.com/mayorbcode/anime-characters-API) |
| Tekken · Wiki | 10 | Other characters and objects |  |
| Rilakkuma · Wiki | 9 | Other characters and objects |  |
| PAW Patrol | 8 | International characters | [link](https://www.pawpatrol.com/characters) |
| Alphablocks · Wiki | 5 | Other characters and objects |  |
| BlazBlue · Wiki | 5 | Other characters and objects |  |
| Granblue Fantasy · Wiki | 5 | Games |  |
| Pokémon Sleep · Wiki | 5 | Other characters and objects |  |
| Stardew Valley · Wiki | 4 | Other characters and objects |  |
| Danganronpa · Wiki | 3 | Other characters and objects |  |
| Digimon · Encyclopedia | 3 | International characters | [link](https://digimon.net/reference/detail.php?directory_name=panoptemon) |
| Rainylune | 3 | Plush | [link](https://rainylune.com/products.json?limit=250) |
| Webkinz · Wiki | 3 | Other characters and objects |  |
| Harry Potter | 1 | International characters | [link](https://raw.githubusercontent.com/KostaSav/hp-api/master/data/characters.json) |
| Incredibox · Wiki | 1 | Other characters and objects |  |
| Kingdom Hearts · Wiki | 1 | Other characters and objects |  |
| Shin-chan · Wiki | 1 | Other characters and objects |  |
| Sprunki · Wiki | 1 | Other characters and objects |  |

## Licenses and sources

- Images are hotlinked from their original site. Each image keeps the license of its source; check it before any reuse.
- Open sources (CC0, CC BY, MIT, GPL…) and their attribution rules are listed in `mascot_catalogue/SOURCE_LICENSES.txt`.
  Some are non-commercial only (Ashley McNamara's gophers, CC BY-NC-SA) or forbid resale (Tossface).
- Commercial franchises (Pokémon, Disney, Marvel, Harry Potter, etc.) are indexed for reference only.
- Adult content is excluded from the index.

## Version

V9, 2026-12-31: 1,027,643 entries, 517 collections. 415 collections added in V9 (847,726 entries): Anime & Manga · Fandom wikis (116,147), Comics · Comic Vine (115,741), Anime · AniList (95,698), Plush · Plush Hunt (48,193), Warcraft · Wiki (22,285), Cardfight!! Vanguard · Cards (20,577), LEGO · Minifigures (15,251), Pokémon figures · PokéFig (15,166), Toys · The Toy Pool (14,075), The Elder Scrolls · Wiki (13,958), Clipart · OpenClipart (10,903), Duel Masters · Cards (9,753), Battle Spirits · Cards (9,636), Blind boxes · Blind Box Tracker (8,366), Mitos y Leyendas · Cards (7,914), Scooby-Doo · Wiki (7,522), Pokémon TCG · TCGdex (6,958), Tamashii Nations · Tamashii Web (6,882), Old School RuneScape · Wiki (6,862), Good Smile · Official site (6,813), Littlest Pet Shop · LPS Merch (6,386), My Little Pony · MLP Merch (6,097), Muppets · Wiki (5,755), Fortnite · Wiki (5,258), Buddyfight · Cards (5,186), The Simpsons · Wiki (5,114), Pokémon Trainers · Wiki (4,977), BE@RBRICK · Gauntlet Gallery (4,879), Legend of the Five Rings · Cards (4,815), Disney · Wiki (4,790), Yuru-chara · yuru-character.com (4,686), Star Wars · Galactic Figures (4,246), WIXOSS · Cards (4,146), Transformers · Seibertron (4,080), Neopets · Jellyneo Rainbow Pool (3,915), Transformers · TFU Toy DB (3,808), The Fairly OddParents · Wiki (3,589), Legends of Chima · Wiki (3,567), Inazuma Eleven · Wiki (3,446), TMNT · Wiki (3,380), Pokémon anime · Wiki (3,379), Nendoroid · Nendoroid Heaven (3,349), Shadowverse · Cards (3,293), Genshin Impact · Wiki (3,250), Animal Jam · Wiki (3,179), Final Fantasy · Wiki (3,167), Mascots · Wikimedia Commons (2,675), Mario Enemies · Wiki (2,666), Persona · Wiki (2,660), Yu-Gi-Oh! Characters · Wiki (2,609), Transformers · Wiki (2,515), Brave Frontier · Wiki (2,479), Kamen Rider · Zukan (2,400), Family Guy · Wiki (2,364), Minecraft · Minecraft Merch (2,311), How to Train Your Dragon · Wiki (2,159), Borderlands · Wiki (2,143), Fire Emblem Heroes · Wiki (2,116), SpongeBob SquarePants · Wiki (2,010), Diablo · Wiki (1,976), South Park · Wiki (1,957), Blind boxes · Redol (1,956), Fate · Wiki (1,916), Puzzle & Dragons · PAD Wiki (1,914), Funko Pop! · Pop Vinyls (1,897), Fallout · Wiki (1,809), Super Mario · Wiki (1,779), Monster Strike · Wiki (1,737), Super7 · Official store (1,716), Kaiju figures · Kaiju Battle (1,652), Plants vs. Zombies · Wiki (1,608), Soulcalibur · Wiki (1,594), Yo-kai Watch · Wiki (1,578), American Dad! · Wiki (1,561), Final Fantasy TCG · Cards (1,544), Skylanders · Wiki (1,544), Rugrats · Wiki (1,542), Zelda · Wiki (1,539), Dragon City · Wiki (1,528), Funko Pop! (1,517), Jellycat · Jelly Collector (1,503), He-Man · Wiki (1,501), Monster High · MH Merch (1,494), Flight Rising · Familiars (1,467), Digimon · Wiki (1,384), Ben 10 · Wiki (1,347), Winx · Wiki (1,339), Mega Man · Wiki (1,327), Shopkins · Wiki (1,256), Monster Rancher · Wiki (1,250), Spore · Wiki (1,249), Barbie · Fashiondollz (1,237), Pixar · Wiki (1,224), Arthur · Wiki (1,154), Adventure Time · Wiki (1,129), Weiss Schwarz · Cards (1,119), Legends of Runeterra · Cards (1,113), Tom and Jerry · Wiki (1,068), Rick and Morty · Wiki (1,051), Warframe · Wiki (1,040), World of Warcraft · Battle Pets (1,009), Big City Greens · Wiki (1,009), Naruto · Wiki (1,006), Dora the Explorer · Wiki (974), Grand Archive · Cards (945), DragonVale · Wiki (938), League of Legends · Wiki (908), L.O.L. Surprise! · Wiki (899), King of the Hill · Wiki (875), Honkai Star Rail · Wiki (870), Smurfs · Wiki (857), Poppy Playtime · Wiki (856), DreamWorks · Wiki (851), Disney Doorables · MyDoorables (845), Phineas and Ferb · Wiki (826), Sonic · Wiki (812), Sylvanian Families · Wiki (798), Garfield · Wiki (797), Hello Kitty and Sanrio · Wiki (795), Dragon Ball Super Masters · Cards (787), Safari Ltd · Official shop (770), CollectA · Official catalogue (767), King of Fighters · Wiki (765), Angry Birds · Wiki (763), Adopt Me! · Wiki (762), My Singing Monsters · Wiki (740), Blue's Clues · Wiki (738), The Battle Cats · Wiki (735), StarCraft · Wiki (730), Metroid · Wiki (722), Godzilla · Kaiju (718), Thomas & Friends · Wiki (708), Wuthering Waves · Wiki (701), Paladins · Wiki (694), Futurama · Wiki (691), DuckTales · Wiki (661), Saint Seiya · Wiki (648), Bakugan · Wiki (637), Dark Souls · Wiki (626), Papo · Official shop (619), Schleich · Animobil (619), Don't Starve · Wiki (616), Despicable Me · Wiki (615), Elden Ring · Wiki (615), Mass Effect · Wiki (579), Powerpuff Girls · Wiki (560), Dragon Village Collection · Wiki (559), One Piece · Wiki (558), Redwall · Wiki (556), Piggy · Wiki (533), The Loud House · Wiki (528), Zoids · Wiki (516), Shrek · Wiki (511), Halo · Wiki (505), My Little Pony · Wiki (504), Dragalia Lost · Wiki (502), Chaotic · Wiki (500), Zootopia · Wiki (500), Spyro · Wiki (494), Marvel Contest of Champions · Wiki (466), Hunter x Hunter · Wiki (463), Animaniacs · Wiki (461), Girls' Frontline · IOP Wiki (460), Dragon Ball Super Fusion World · Cards (454), Grow a Garden · Wiki (452), Donkey Kong · Wiki (451), Animal Crossing · Wiki (445), Bionicle · BS01 · Wiki (445), Looney Tunes · Wiki (437), Kung Fu Panda · Wiki (433), Star Fox · Wiki (433), Gashapon · Bandai official shop (416), Trolls · Wiki (401), Tiny Toon Adventures · Wiki (399), Bratz · Wiki (398), Monster High · Wiki (386), Bomberman · Wiki (384), Avatar · Wiki (383), PAW Patrol · Wiki (382), Overwatch · Wiki (373), Dragon Ball · Wiki (371), Cartoons · BCDB (367), Mascots · Max Mascot Madness (367), Barney · Wiki (359), Octopath Traveler · Wiki (358), Regular Show · Wiki (357), Cookie Run · Wiki (352), Enchantimals · Wiki (342), Five Nights at Freddy's · Wiki (334), We Bare Bears · Wiki (328), Subway Surfers · Wiki (326), JoJo · Wiki (317), Lalaloopsy · Wiki (312), Bubble Guppies · Wiki (308), Raid Shadow Legends · Wiki (303), The Amazing World of Gumball · Wiki (302), Jimmy Neutron · Wiki (301), Madagascar · Wiki (300), NECA · Official store (299), Teletubbies · Wiki (298), Code Lyoko · Wiki (297), Hey Arnold! · Wiki (297), Dexter's Laboratory · Wiki (295), Hotel Transylvania · Wiki (295), Numberblocks · Wiki (294), Octonauts · Wiki (294), Courage the Cowardly Dog · Wiki (292), Rabbids · Wiki (292), Samurai Jack · Wiki (291), Wander Over Yonder · Wiki (287), One-Punch Man · Wiki (285), Fire Emblem · Wiki (284), Gravity Falls · Wiki (281), Danny Phantom · Wiki (280), Onmyoji · Wiki (280), Slugterra · Wiki (279), Ultraman · Kaiju Encyclopedia (278), Nikke · Wiki (269), Mortal Kombat · Wiki (263), Haikyuu!! · Wiki (262), Teen Titans · Wiki (259), Fairy Tail · Wiki (255), Miraculous · Wiki (255), The Croods · Wiki (255), AFK Arena · AFK Global (250), Rainbow High · Wiki (249), Bleach · Wiki (245), Ice Age · Wiki (244), Hamtaro · Wiki (241), Moshi Monsters · Wiki (241), Darkwing Duck · Wiki (236), Langrisser · Wiki (236), Castlevania · Wiki (229), Mobile Legends · Wiki (226), Fictional characters · Wikidata (222), MetaZoo · Cards (215), Pac-Man · Wiki (214), San-X · Characters (213), Club Penguin · Wiki (213), Chowder · Wiki (211), Dota Underlords · Wiki (211), Yu Yu Hakusho · Wiki (211), Ever After High · EAH Merch (210), Kirby · Wiki (209), Peppa Pig · Wiki (208), Bloodborne · Wiki (201), Limbus Company · LimbusDeck (200), W.I.T.C.H. · Wiki (199), Flesh and Blood · Cards (195), Care Bears · Wiki (193), Gargoyles · Wiki (192), My Hero Academia · Wiki (190), Ratchet & Clank · Wiki (189), AFK Journey · Wiki (187), LittleBigPlanet · Wiki (186), Warrior Cats · Wiki (181), Foster's Home for Imaginary Friends · Wiki (180), Yuru-chara · morettiamye dataset (177), Zig & Sharko · Wiki (177), Steven Universe · Wiki (176), Monster Hunter · Wiki (175), Amphibia · Wiki (173), Banjo-Kazooie · Wiki (173), Doraemon · Wiki (173), Hades · Wiki (172), Bayonetta · Wiki (167), Smiling Friends · Wiki (164), Temtem · Temtem Wiki (163), Cuphead · Wiki (163), Recess · Wiki (162), Vampire Survivors · Wiki (161), Honkai Impact 3rd · Wiki (160), Cult of the Lamb · Wiki (156), Marvel Rivals · Wiki (155), Mascots · Brandbornn (154), Blue Lock · Wiki (154), Infinity Train · Wiki (154), Nier · Wiki (153), Bionicle · Wiki (151), Blue Archive · Wiki (151), Path to Nowhere · Wiki (150), Bugsnax · Wiki (148), Dead by Daylight · Wiki (148), Hero Factory · Wiki (148), Monkie Kid · Wiki (144), Splatoon · Wiki (144), Korea · Local mascots (AKS) (142), Magi-Nation · Cards (140), Ape Escape · Wiki (138), Crash Bandicoot · Wiki (138), Rio · Wiki (138), Curious George · Wiki (137), Princess Connect! Re:Dive · Wiki (136), Touhou · Wiki (136), Kick Buttowski · Wiki (133), Idle Heroes · Wiki (132), Shantae · Wiki (132), The Owl House · Wiki (132), The Wild Thornberrys · Wiki (131), Smite · Wiki (130), Craig of the Creek · Wiki (127), Sing · Wiki (126), Baby Shark · Wiki (123), Bluey · Wiki (123), Slime Rancher · Wiki (123), Bob the Builder · Wiki (122), Epic Seven · Fandom (122), Mascots · Wikidata (120), Strawberry Shortcake · Wiki (119), Devil May Cry · Wiki (117), Doors · Wiki (116), Honor of Kings · Wiki (115), Okami · Wiki (115), Kim Possible · Wiki (111), Franklin · Wiki (105), Flapjack · Wiki (104), Reverse: 1999 · Wiki (103), Chrono Trigger · Wiki (99), Guilty Gear · Wiki (99), Monster Sanctuary · Wiki (98), Demon Slayer · Wiki (96), Detective Conan · Wiki (96), Bloons · Wiki (95), Black Clover · Wiki (94), Pingu · Wiki (94), Shovel Knight · Wiki (94), Apex Legends · Wiki (92), Hatchimals · Wiki (92), Re:Zero · Wiki (92), Sailor Moon · Wiki (92), Hello Neighbor · Wiki (91), Caillou · Wiki (90), Postman Pat · Wiki (90), Skullgirls · Wiki (86), CatDog · Wiki (85), Johnny Bravo · Wiki (84), Beyblade · Wiki (82), Attack on Titan · Wiki (81), Clash of Clans · Wiki (80), Lucky Luke · Wiki (79), Klonoa · Wiki (78), Garten of Banban · Wiki (77), Star Wars Galaxy of Heroes · Wiki (77), Azur Lane · Wiki (74), Jak and Daxter · Wiki (74), Street Fighter · Wiki (74), Fireman Sam · Wiki (73), Wallace and Gromit · Wiki (72), Hazbin Hotel · Wiki (71), Dislyte · Official (70), Brawlhalla · Wiki (70), Noddy · Wiki (70), Castle Crashers · Wiki (69), Shaun the Sheep · Wiki (69), Sly Cooper · Wiki (68), EarthBound · Wiki (67), AFK Arena · Wiki (66), Deadlock · Wiki (65), Fullmetal Alchemist · Wiki (65), Dandy's World · Wiki (64), Spy x Family · Wiki (61), Brawl Stars · Wiki (60), Chuggington · Wiki (57), Deltarune · Wiki (57), Monster Jam · Wiki (57), Pororo · Wiki (56), Cocomelon · Wiki (55), Murder Drones · Wiki (54), Cloudy with a Chance of Meatballs · Wiki (53), Mascots · Mascot Hall of Fame (49), A Hat in Time · Wiki (48), Death Note · Wiki (48), Chainsaw Man · Wiki (47), Pepper Ann · Wiki (47), Coromon · Wiki (46), Ace Attorney · Wiki (44), Robocar Poli · Wiki (44), Sword Art Online · Wiki (43), Jujutsu Kaisen · Wiki (42), Tokyo Ghoul · Wiki (41), Evangelion · Wiki (38), Baldi's Basics · Wiki (34), Mob Psycho 100 · Wiki (33), The Amazing Digital Circus · Wiki (33), Terraria · Wiki (31), Undertale · Wiki (29), Rainbow Friends · Wiki (28), Lilo & Stitch · Wiki (25), Wakfu · Wiki (24), Bee Swarm Simulator · Wiki (23), Darkest Dungeon · Wiki (21), Professor Layton · Wiki (21), Xenoblade · Wiki (20), Anpanman · Wiki (18), Chip 'n Dale · Wiki (16), Summoners War · Wiki (16), Comics · Ink & Power (15), Chiikawa · Wiki (15), Medabots · Wiki (13), Pikmin · Wiki (12), Dr. Stone · Wiki (11), Ninjago · Wiki (11), Tekken · Wiki (10), Rilakkuma · Wiki (9), Alphablocks · Wiki (5), BlazBlue · Wiki (5), Granblue Fantasy · Wiki (5), Pokémon Sleep · Wiki (5), Stardew Valley · Wiki (4), Danganronpa · Wiki (3), Webkinz · Wiki (3), Incredibox · Wiki (1), Kingdom Hearts · Wiki (1), Shin-chan · Wiki (1), Sprunki · Wiki (1). Filter them with "New in V9" in the gallery.
Image quality: every entry has an image. Entries without an image, with a placeholder, an image unreachable without a referrer or smaller than 200 px on its short side (checked on a sample of each collection) are removed: 105,472 entries removed in V9 for this reason.
Each candidate source, integrated or not, is listed with the reason in `mascot_catalogue/Character_source_directory.csv` ("Anime and characters (V9 candidates)").

V7: 7 collections added (5,817 entries): Harry Potter · Potter DB (2,783), Marvel Champions (517), Star Wars Unlimited (696), Comics · FiveThirtyEight (868), Italian Brainrot (68), Dungeons & Dragons · SRD (322), Mascots · Wikidata (563).
Character names and series titles are kept as given by their sources; the `Title_FR` column keeps the official French names of
Pokémon and Animal Crossing villagers.
