// Mascodex Worker: static gallery, read-only REST API, remote MCP server (/mcp) and suggestion relay.
// Data lives in static assets (public/data, built by build_worker.py): fixed number of files, standard cards (schema mascodex-entry/2). Optional KV binding MASCODEX_KV for extra keys and usage counts.

import { RELEASE } from './release.js'; // written by build_worker.py at every publication (version + Paris date)
import { PACKS, apiGate, accountRoute, mollieWebhook, pricingBody, paidMode, isPersonalKey } from './paid.js'; // 02/01/2027 paid API: accounts, keys, credits (D1 + Mollie)
import { SHOP_STYLE } from './shops.js'; // written by build_worker.py: real buy-button colours of the sponsor shops (work/products/shops.py)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization, x-mascodex-key, mcp-protocol-version, mcp-session-id',
  'Access-Control-Expose-Headers': 'mcp-protocol-version',
};
const PUBLIC_KEYS = { ILOVEMASCOT: 'public' }; // intentionally public key, see README
const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'mascodex', title: 'Mascodex', version: RELEASE.version };
const SITE = 'https://mascodex-api.shy-truth-5cb7.workers.dev/';

// Sponsor shops: quote pages (English, and French where the shop has it)
const SHOPS = {
  fr: { name: 'SPOTSOUND.FR', en: 'https://www.spotsound.fr/en/form/quote-spotsound-g1.html', fr: 'https://www.spotsound.fr/fr/form/quote-spotsound-g1.html' },
  uk: { name: 'SPOTSOUND.CO.UK', en: 'https://www.spotsound.co.uk/form/quote-spotsoundcouk-g1.html' },
  ca: { name: 'SPOTSOUND.CA', en: 'https://www.spotsound.ca/en/form/quote-spotsoundca-g1.html', fr: 'https://www.spotsound.ca/fr/form/quote-spotsoundca-g1.html' },
  rb: { name: 'RedBrokoly.com', en: 'https://www.redbrokoly.com/en/form/devisredbrokoly-g1.html' },
};
function quoteLink(language, medium = 'mcp') {
  const l = String(language || 'en').toLowerCase().replace('_', '-');
  let k = 'rb', lang = 'en';
  if (l === 'fr-ca') { k = 'ca'; lang = 'fr'; } else if (l === 'en-ca') k = 'ca';
  else if (l === 'en-gb') k = 'uk';
  else if (l === 'fr' || l.startsWith('fr-')) { k = 'fr'; lang = 'fr'; }
  const s = SHOPS[k];
  return { shop: s.name, url: (lang === 'fr' && s.fr ? s.fr : s.en) + '?utm_source=mascodex&utm_medium=' + medium + '&utm_campaign=sponsor' };
}
const ctaLine = lang => 'Need a real custom mascot costume? Get a free quote: ' + quoteLink(lang).url +
  ' (your own original mascot, made to order from your brand, logo or sketch).';

function json(obj, status = 200, cache = 'public, max-age=3600', extra = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, ...CORS, ...extra } });
}
async function asset(env, base, path) {
  const r = await env.ASSETS.fetch(new Request(new URL(path, base), { method: 'GET' }));
  return r.ok ? r : null;
}
function passJson(r) {
  const res = new Response(r.body, r);
  res.headers.set('content-type', 'application/json; charset=utf-8');
  res.headers.set('cache-control', 'public, max-age=3600');
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const flat = s => s.replace(/[\t\n\r]/g, ' ');
const toPage = v => { const p = parseInt(v || '1', 10); return Number.isFinite(p) && p > 0 && p < 100000 ? p : 1; };

// ---- data access shared by the pages (/e/), REST (/v1) and MCP: same functions, same standard card (schema mascodex-entry/2) ----
// 02/01/2027 (owner: Cloudflare Workers free plan): fixed number of data files; cards are single NDJSON lines served as they are,
// lists are Uint32 binaries, indexes are TSV read with indexOf: no request parses a big JSON (10 ms CPU budget).
const SCHEMA_VERSION = 'mascodex-entry/2';
const TYPES = ['mascot', 'anime', 'cartoon', 'comic', 'game', 'card', 'toy', 'other']; // 02/01/2027: no emoji type any more
const PER = 100, SPER = 50;
const ID_RX = /^(mascodex[_-]?\d{1,7}|mx_[0-9a-f]{12}(-\d+)?)$/i;
const pad7 = n => 'MASCODEX_' + String(n).padStart(7, '0');
function fnv32(s) { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) h = Math.imul((h ^ b) >>> 0, 0x01000193) >>> 0; return h >>> 0; }
const fnv = s => (fnv32(s) & 255).toString(16).padStart(2, '0');
// small files read once per isolate (assets only change with a new deployment, which starts new isolates)
const MEMO = new Map();
async function assetText(env, base, path) { const r = await asset(env, base, path); return r ? r.text() : null; }
async function assetBytes(env, base, path) { const r = await asset(env, base, path); return r ? new Uint8Array(await r.arrayBuffer()) : null; }
const UTF8 = new TextDecoder();
async function assetU32(env, base, path) { const r = await asset(env, base, path); return r ? new Uint32Array(await r.arrayBuffer()) : null; }
function memo(key, f) { if (!MEMO.has(key)) { const p = f(); MEMO.set(key, p); p.then(v => { if (v == null) MEMO.delete(key); }, () => MEMO.delete(key)); } return MEMO.get(key); }
const dataJson = async (env, base, path) => { const t = await assetText(env, base, path); return t ? JSON.parse(t) : null; };
const layout = (env, base) => memo('layout', () => dataJson(env, base, '/data/layout.json'));
const dataCollections = (env, base) => memo('collections', () => dataJson(env, base, '/data/collections.json'));
const cidx = (env, base) => memo('cidx', () => dataJson(env, base, '/data/cidx.json'));
// slug -> { slug, name, type, entries, pages, source, first, count } from the small data/cm.tsv (no big JSON.parse on cold isolates)
const colMap = (env, base) => memo('colmap', async () => { const t = await assetText(env, base, '/data/cm.tsv'); if (t == null) return null; const m = new Map();
  for (const l of t.split('\n')) { if (!l) continue; const f = l.split('\t'); m.set(f[0], { slug: f[0], name: f[1], type: f[2], entries: +f[3], pages: +f[4], source: f[5], first: +f[6], count: +f[7], loff: +f[8] || 0 }); } return m; });
// lines L (0-based) of a file, read in increasing order in one pass on the bytes (only the wanted lines are decoded)
function linesAt(u8, wanted) {
  const out = new Map(); let p = 0, cur = 0;
  for (const L of [...new Set(wanted)].sort((a, b) => a - b)) {
    while (cur < L && p >= 0) { p = u8.indexOf(10, p); if (p >= 0) p++; cur++; }
    if (p < 0 || p >= u8.length) break;
    const q = u8.indexOf(10, p); out.set(L, UTF8.decode(u8.subarray(p, q < 0 ? u8.length : q)));
  }
  return out;
}
// 02/01/2027: cards are stored in LIST order (type, collection, series, catalogue position): every list is a contiguous range of
// storage indices s; chunk file data/e/<s / e_chunk>.ndjson, line s % e_chunk. A page of 100 reads 1 or 2 chunk files.
// lines [from, from + count) of a chunk, in one pass on the bytes (only those lines are decoded)
function lineRange(u8, from, count) {
  let p = 0;
  for (let c = 0; c < from && p >= 0; c++) { p = u8.indexOf(10, p); if (p >= 0) p++; }
  const out = [];
  while (p >= 0 && p < u8.length && out.length < count) { const q = u8.indexOf(10, p); out.push(UTF8.decode(u8.subarray(p, q < 0 ? u8.length : q))); p = q < 0 ? -1 : q + 1; }
  return out;
}
// cards of storage indices [start, start + count)
async function storageLines(env, base, start, count) {
  const lay = await layout(env, base), CH = lay.e_chunk, end = Math.min(start + count, lay.entries);
  if (!(start >= 0) || start >= end) return [];
  const ks = []; for (let k = Math.floor(start / CH); k <= Math.floor((end - 1) / CH); k++) ks.push(k);
  const parts = await Promise.all(ks.map(async k => {
    const u8 = await assetBytes(env, base, '/data/e/' + k + '.ndjson'); if (!u8) return [];
    const a = Math.max(start, k * CH), b = Math.min(end, (k + 1) * CH);
    return lineRange(u8, a - k * CH, b - a);
  }));
  return parts.flat();
}
// 02/01/2027 sorted collection pages: rows [start, start + count) of the compact list data/ln (name A-Z) or data/lu (number),
// "<number>\t<name>\t<image url>", l_rows rows per file (a page of 100 reads 1 or 2 files)
async function listRows(env, base, dir, start, count) {
  const lay = await layout(env, base), R = lay.l_rows, end = Math.min(start + count, lay.entries);
  if (!R || !(start >= 0) || start >= end) return [];
  const ks = []; for (let k = Math.floor(start / R); k <= Math.floor((end - 1) / R); k++) ks.push(k);
  const parts = await Promise.all(ks.map(async k => {
    const u8 = await assetBytes(env, base, '/data/' + dir + '/' + k + '.tsv'); if (!u8) return [];
    const a = Math.max(start, k * R), b = Math.min(end, (k + 1) * R);
    return lineRange(u8, a - k * R, b - a);
  }));
  return parts.flat();
}
// MASCODEX numbers -> storage indices (-1 = unknown or retired)
async function storageOf(env, base, nums) {
  const lay = await layout(env, base), NP = lay.n_part, parts = new Map();
  for (const n of nums) if (n >= 1 && n <= lay.max_number) parts.set(Math.floor(n / NP), null);
  await Promise.all([...parts.keys()].map(async k => parts.set(k, await assetU32(env, base, '/data/n/' + k + '.bin'))));
  return nums.map(n => { const a = parts.get(Math.floor(n / NP)); const v = a ? a[n % NP] : undefined; return v === undefined || v === 0xFFFFFFFF ? -1 : v; });
}
// cards by MASCODEX number: raw JSON lines (an unknown or retired number gives nothing)
async function cardLines(env, base, nums) {
  const lay = await layout(env, base), CH = lay.e_chunk, sids = await storageOf(env, base, nums), byChunk = new Map();
  sids.forEach((s, i) => { if (s >= 0) { const k = Math.floor(s / CH); if (!byChunk.has(k)) byChunk.set(k, []); byChunk.get(k).push([i, s % CH]); } });
  const got = new Array(nums.length).fill('');
  await Promise.all([...byChunk].map(async ([k, list]) => {
    const u8 = await assetBytes(env, base, '/data/e/' + k + '.ndjson'); if (!u8) return;
    const ls = linesAt(u8, list.map(x => x[1]));
    for (const [i, L] of list) got[i] = ls.get(L) || '';
  }));
  return got.filter(Boolean);
}
// storage indices -> catalogue positions (old numeric ids of /api = position + 1)
async function positionsOf(env, base, sids) {
  const lay = await layout(env, base), PP = lay.p_part, parts = new Map();
  for (const s of sids) parts.set(Math.floor(s / PP), null);
  await Promise.all([...parts.keys()].map(async k => parts.set(k, await assetU32(env, base, '/data/p/' + k + '.bin'))));
  return sids.map(s => { const a = parts.get(Math.floor(s / PP)); return a ? a[s % PP] : 0; });
}
// catalogue position -> number (old numeric /api ids = position + 1)
async function numbersAtPositions(env, base, positions) {
  const lay = await layout(env, base), AP = lay.all_parts, AB = lay.all_block;
  const parts = new Map();
  for (const p of positions) { const k = Math.floor(p / AB) % AP; if (!parts.has(k)) parts.set(k, null); }
  await Promise.all([...parts.keys()].map(async k => parts.set(k, await assetU32(env, base, '/data/all/' + k + '.bin'))));
  return positions.map(p => { if (!(p >= 0 && p < lay.entries)) return 0; const a = parts.get(Math.floor(p / AB) % AP); return a ? a[Math.floor(p / AB / AP) * AB + p % AB] || 0 : 0; });
}
// any id form -> { n, canonical }: MASCODEX_0000001 (also mascodex_1, MASCODEX_01), mx_07f503759302 (legacy), 123 (old numeric /api id)
async function resolveId(env, base, id) {
  id = String(id || '').trim();
  let m = id.match(/^mascodex[_-]?0*(\d{1,7})$/i);
  if (m) { const n = parseInt(m[1], 10); return n > 0 ? { n, canonical: id === pad7(n) } : null; }
  m = id.toLowerCase().match(/^mx_([0-9a-f]{12}(?:-\d+)?)$/);
  if (m) {
    const t = await assetText(env, base, '/data/ix/' + m[1].slice(0, 2) + '.tsv'); if (!t) return null;
    const i = t.indexOf('\n' + m[1] + '\t'); if (i < 0) return null;
    const j = i + m[1].length + 2; return { n: parseInt(t.slice(j, t.indexOf('\n', j)), 10), canonical: false, legacy: true };
  }
  if (/^\d{1,7}$/.test(id)) { const [n] = await numbersAtPositions(env, base, [parseInt(id, 10) - 1]); return n ? { n, canonical: false, numeric: true } : null; }
  return null;
}
async function cardRaw(env, base, id) { const r = await resolveId(env, base, id); if (!r) return null; const [s] = await cardLines(env, base, [r.n]); return s ? { raw: s, ...r } : null; }
async function dataEntry(env, base, id) { const c = await cardRaw(env, base, id); return c ? JSON.parse(c.raw) : null; }
function pageOf(total, page, per) { const pages = Math.max(1, Math.ceil(total / per)); return { page, per_page: per, total, pages }; }
// list envelope as a string: cards are inserted as they are stored (no parse, no re-serialisation)
const listJson = (head, lines) => JSON.stringify(head).slice(0, -1) + ',"items":[' + lines.join(',') + ']}';
// browse/filter the whole catalogue: collection, series (needs collection), type; 100 per page. Returns { head, lines } or { error }
async function dataEntriesRaw(env, base, f) {
  const page = toPage(f.page), type = f.type ? String(f.type).toLowerCase() : '', coll = f.collection ? String(f.collection).toLowerCase() : '';
  const filters = { collection: coll || null, series: f.series || null, type: type || null };
  if (type && !TYPES.includes(type)) return { error: 'type must be one of: ' + TYPES.join(', ') + '.' };
  if (f.series && !coll) return { error: 'series needs collection (a collection slug).' };
  const start = (page - 1) * PER;
  const out = async (first, total) => ({ head: { schema_version: SCHEMA_VERSION, filters, ...pageOf(total, page, PER) }, lines: start < total ? await storageLines(env, base, first + start, Math.min(PER, total - start)) : [] });
  if (coll) {
    const c = (await colMap(env, base)).get(coll);
    if (!c) return { error: 'Unknown collection. Use list_collections (GET /v1/collections) for slugs.' };
    if (type && c.type !== type) return out(0, 0);
    if (!f.series) return out(c.first, c.count);
    const key = coll + '\x1f' + flat(norm(String(f.series).trim()));
    const t = (await assetText(env, base, '/data/sr/' + fnv(key) + '.tsv')) || '';
    const i = t.indexOf('\n' + key + '\t');
    if (i < 0) return out(0, 0);
    const [a, n] = t.slice(i + key.length + 2, t.indexOf('\n', i + 1)).split(',').map(Number);
    return out(a, n);
  }
  const lay = await layout(env, base);
  if (type) { const r = lay.types[type] || [0, 0]; return out(r[0], r[1]); }
  return out(0, lay.entries);
}
async function dataEntries(env, base, f) { const r = await dataEntriesRaw(env, base, f); return r.error ? r : { ...r.head, items: r.lines.map(s => JSON.parse(s)) }; }
async function dataCollectionRaw(env, base, slug, page, withPos) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug || '')) return null;
  const c = (await colMap(env, base)).get(slug); if (!c) return null;
  page = toPage(page); if (page > c.pages) return null;
  const a = c.first + (page - 1) * PER, n = Math.min(PER, c.count - (page - 1) * PER);
  const lines = await storageLines(env, base, a, n);
  const pos = withPos ? await positionsOf(env, base, Array.from({ length: lines.length }, (_, i) => a + i)) : null;
  return { head: { schema_version: SCHEMA_VERSION, collection: c.name, slug, type: c.type, page, pages: c.pages, per_page: PER, total: c.entries }, lines, pos };
}
async function dataCollection(env, base, slug, page) { const d = await dataCollectionRaw(env, base, slug, page); return d ? { ...d.head, items: d.lines.map(s => JSON.parse(s)) } : null; }
// 02/01/2027 SEO: readable URL /e/<name>-<collection>-MASCODEX_0000001 (same function as mxschema.page_slug)
const slugOf = s => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
function pageSlug(name, coll) {
  const a = slugOf(name), b = slugOf(coll);
  let s = a && b && a !== b ? a + '-' + b : (a || b);
  if (s.length > 60) { s = s.slice(0, 60); const i = s.lastIndexOf('-'); if (i >= 30) s = s.slice(0, i); }
  return s.replace(/^-+|-+$/g, '');
}
const pagePath = (name, coll, id) => { const ps = pageSlug(name, coll); return '/e/' + (ps ? ps + '-' : '') + id; };
const entryPath = e => e.url && e.url.startsWith(SITE) ? '/' + e.url.slice(SITE.length) : pagePath(e.name, e.collection.name, e.id);
// one card and the cards around it in the same chunk (no extra file read): { raw, around: [lines], at: index of the card in around }
async function cardWithNeighbours(env, base, n, k) {
  const lay = await layout(env, base), CH = lay.e_chunk, [s] = await storageOf(env, base, [n]);
  if (!(s >= 0)) return null;
  const ch = Math.floor(s / CH), L = s % CH, u8 = await assetBytes(env, base, '/data/e/' + ch + '.ndjson'); if (!u8) return null;
  const from = Math.max(0, L - k), around = lineRange(u8, from, 2 * k + 1), at = L - from;
  return around[at] ? { raw: around[at], around, at } : null;
}
// compact card of the search results (same field names as the full card)
const compact = (n, name, c, url, fmt) => ({ id: pad7(n), name, collection: { slug: c.slug, name: c.name }, type: c.type, image: { url, format: fmt || null },
  url: SITE + pagePath(name, c.name, pad7(n)).slice(1), json_url: SITE + 'v1/entries/' + pad7(n) });
const compactOf = e => ({ id: e.id, name: e.name, collection: e.collection, type: e.type, image: { url: e.image.url, format: e.image.format }, url: e.url, json_url: e.json_url });
// search in names. Shard = JSON header {key: [offset, names bytes, data bytes]} + per key a names block ("<norm name>\t<slug>" lines)
// and a data block (same order, "<number>\t<position>\t<name>\t<slug>\t<image url>\t<image format>"). Only the names block is decoded
// for matching; data rows are decoded for the returned page only (rows(list) -> [norm, number, position, name, slug, url, format]).
async function searchRows(env, base, query) {
  const q = norm(String(query || '').trim()).slice(0, 100);
  const toks = (q.match(/[\p{L}\p{N}_]+/gu) || []).filter(t => t.length >= 2);
  if (!toks.length) return { q, error: 'The query must contain a word of at least 2 characters.' };
  const lay = await layout(env, base), hot = hotSet(lay), stop = new Set(lay.stop || []);
  const tok = toks.sort((a, b) => b.length - a.length).find(t => !stop.has(t));
  if (!tok) return { q, error: 'Please add a less common word to the query.' };
  let key = /^[a-z0-9]+$/.test(tok.slice(0, 3)) ? tok.slice(0, 3) : tok.slice(0, 2);
  while (hot.has(key) && tok.length > key.length) key = tok.slice(0, key.length + 1);
  const u8 = await assetBytes(env, base, '/data/s/' + (fnv32(key) % lay.s_shards) + '.tsv');
  const nl = u8 ? u8.indexOf(10) : -1;
  const at = nl > 0 ? JSON.parse(UTF8.decode(u8.subarray(0, nl)))[key] : null;
  const exact = [], starts = [], other = [];
  if (at) {
    const names = UTF8.decode(u8.subarray(nl + 1 + at[0], nl + 1 + at[0] + at[1])).split('\n');
    for (let i = 0; i < names.length; i++) {
      const ln = names[i], tb = ln.indexOf('\t'); if (tb < 0) continue;
      const nm = tb >= q.length ? ln.slice(0, tb) : null; if (!nm || !nm.includes(q)) continue;
      (nm === q ? exact : nm.startsWith(q) ? starts : other).push([nm, ln.slice(tb + 1), i]);
    }
  }
  const data = at ? u8.subarray(nl + 1 + at[0] + at[1], nl + 1 + at[0] + at[1] + at[2]) : null;
  const rows = list => { if (!data || !list.length) return []; const ls = linesAt(data, list.map(m => m[2])); return list.map(m => [m[0]].concat((ls.get(m[2]) || '').split('\t'))).filter(r => r.length >= 7); };
  return { q, matches: exact.concat(starts, other), rows };
}
const hotSet = lay => { if (!lay._hot) lay._hot = new Set(lay.hot); return lay._hot; };
async function dataSearch(env, base, query, page, f = {}) {
  page = toPage(page);
  const coll = f.collection ? String(f.collection).toLowerCase() : '', type = f.type ? String(f.type).toLowerCase() : '';
  if (type && !TYPES.includes(type)) return { error: 'type must be one of: ' + TYPES.join(', ') + '.' };
  const filters = { collection: coll || null, type: type || null };
  const raw = String(query || '').trim();
  // an id (MASCODEX_0000001, MASCODEX_01, mx_07f503759302) finds its card directly
  if (ID_RX.test(raw)) {
    const e = await dataEntry(env, base, raw);
    const items = e && (!coll || e.collection.slug === coll) && (!type || e.type === type) ? [compactOf(e)] : [];
    return { schema_version: SCHEMA_VERSION, q: raw, filters, ...pageOf(items.length, 1, SPER), items };
  }
  const s = await searchRows(env, base, raw);
  if (s.error) return { error: s.error };
  const cm = await colMap(env, base);
  let ms = s.matches;
  if (coll) ms = ms.filter(m => m[1] === coll);
  if (type) ms = ms.filter(m => (cm.get(m[1]) || {}).type === type);
  const items = s.rows(ms.slice((page - 1) * SPER, page * SPER)).map(c => compact(+c[1], c[3], cm.get(c[4]) || { slug: c[4], name: c[4], type: 'other' }, c[5], c[6]));
  return { schema_version: SCHEMA_VERSION, q: s.q, filters, ...pageOf(ms.length, page, SPER), items };
}
async function dataIndex(env, base) {
  const cs = await dataCollections(env, base);
  const o = new URL('/', base).href;
  return { name: 'Mascodex', schema_version: SCHEMA_VERSION, version: RELEASE.version, release: RELEASE, total_entries: cs.total_entries, total_collections: cs.total_collections, types: cs.types,
    id_format: 'MASCODEX_ + 7 digits, e.g. MASCODEX_0000001. Old mx_ ids (legacy_id) are still accepted.',
    endpoints: { search: o + 'v1/search?q={query}&page=1&collection=&type=', entry: o + 'v1/entries/{id}', entries: o + 'v1/entries?collection=&series=&type=&page=1',
      collections: o + 'v1/collections', collection: o + 'v1/collections/{slug}?page=1', schema: o + 'v1/schema', quote: o + 'v1/quote?language=en-GB', mcp: o + 'mcp', page: o + 'e/{id}' },
    docs: o + 'docs/api/', limits: LIMITS_DOC, access: { paid_mode: paidMode(env), pricing: o + 'pricing', account: o + 'account', key: 'personal key mxk_... in the header X-Mascodex-Key (or Authorization: Bearer, or ?key=)', packs: PACKS.map(p => ({ eur: p.eur, requests: p.requests })) } };
}

// ---- HTML pages (entry, collection, series, type, all collections, search): server-rendered, no JS, same data as /v1 ----
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPE_LABEL = { mascot: 'Mascots', anime: 'Anime', cartoon: 'Cartoons', comic: 'Comics', game: 'Games', card: 'Cards', toy: 'Toys and figures', other: 'Other' };
const memoTpl = (env, base) => memo('tpl', () => assetText(env, base, '/data/tpl.html'));
// head: optional { ogImage, jsonld } for the entry pages
async function render(env, url, status, title, desc, canon, body, head) {
  const t = (await memoTpl(env, url.origin)) || '<!doctype html><title>{{T}}</title>{{B}}';
  let h = t.replaceAll('{{T}}', esc(title)).replaceAll('{{D}}', esc(desc)).replaceAll('{{U}}', esc(canon));
  if (head && head.ogImage) h = h.replace(/<!--ogi-->.*?<!--\/ogi-->/s, '<meta property="og:image" content="' + esc(head.ogImage) + '"><meta property="og:image:alt" content="' + esc(title) + '">');
  if (head && head.jsonld) h = h.replace('<!--ld-->', () => '<script type="application/ld+json">' + JSON.stringify(head.jsonld).replace(/</g, '\\u003c') + '</script>');
  h = h.replace('{{B}}', () => body);
  return new Response(h, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
const crumbs = list => '<nav class="bc" aria-label="Breadcrumb">' + list.map(([u, t]) => u ? '<a href="' + esc(u) + '">' + esc(t) + '</a>' : '<span>' + esc(t) + '</span>').join(' › ') + '</nav>';
// 02/01/2027 owner: the collection under each card is a real link to its page (name and image link to the card)
const card = e => { const u = esc(entryPath(e)); return '<div class="cd"><a class="cdi" href="' + u + '" tabindex="-1" aria-hidden="true"><img src="' + esc(e.image.url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" width="160" height="160" onerror="this.closest(\'.cd\').remove()"></a>' +
  '<a class="cdn" href="' + u + '"><b>' + esc(e.name) + '</b></a><a class="cdc" href="/c/' + esc(e.collection.slug) + '"><small>' + esc(e.collection.name) + '</small></a></div>'; };
const grid = items => items.length ? '<div class="grid">' + items.map(card).join('') + '</div>' : '<p>No entries.</p>';
function pager(url, r) {
  if (r.pages <= 1) return '';
  const u = p => { const x = new URL(url); x.searchParams.set('page', p); if (p === 1) x.searchParams.delete('page'); return x.pathname + x.search; };
  return '<nav class="pg">' + (r.page > 1 ? '<a href="' + esc(u(r.page - 1)) + '" rel="prev">‹ Previous</a>' : '') + '<span>Page ' + r.page + ' of ' + r.pages.toLocaleString('en') + '</span>' +
    (r.page < r.pages ? '<a href="' + esc(u(r.page + 1)) + '" rel="next">Next ›</a>' : '') + '</nav>';
}
const canonOf = (url, keep) => { const x = new URL(url.pathname, url.origin); for (const k of keep) { const v = url.searchParams.get(k); if (v && !(k === 'page' && v === '1')) x.searchParams.set(k, v); } return x.href; };
const notFound = (env, url, msg) => render(env, url, 404, 'Not found · Mascodex', msg, url.origin + '/', '<h1>Not found</h1><p>' + esc(msg) + '</p><p><a href="/">Back to the gallery</a></p>');
const MIME = { PNG: 'image/png', JPEG: 'image/jpeg', GIF: 'image/gif', WEBP: 'image/webp', SVG: 'image/svg+xml', AVIF: 'image/avif', BMP: 'image/bmp', TIFF: 'image/tiff', ICO: 'image/x-icon' };
function cut(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  s = s.slice(0, n - 1); const sp = s.lastIndexOf(' ');
  return (sp > n / 2 ? s.slice(0, sp) : s).replace(/[\s,;:·\-–(]+$/, '') + '…';
}
// <title>: "<name> · <collection> · Mascodex", at most 60 characters
function entryTitle(e) {
  const full = e.name + ' · ' + e.collection.name + ' · Mascodex';
  if (full.length <= 60) return full;
  const room = 60 - e.name.length - ' ·  · Mascodex'.length;
  if (room >= 8) return e.name + ' · ' + cut(e.collection.name, room) + ' · Mascodex';
  return cut(e.name, 60 - ' · Mascodex'.length) + ' · Mascodex';
}
// license as a URL for Google image metadata (only for a known open license or a license that is already a URL)
function licenseUrl(l) {
  if (!l) return null;
  if (/^https?:\/\/\S+$/.test(l)) return l;
  let m = l.match(/Creative Commons Attribution(-ShareAlike)?(?: (\d\.\d))?/i);
  if (m) return 'https://creativecommons.org/licenses/' + (m[1] ? 'by-sa' : 'by') + '/' + (m[2] || '4.0') + '/';
  m = l.match(/\bCC[ -]?(0|BY(?:[ -](?:SA|NC|ND))*)\b(?:[ -]?(\d\.\d))?/i);
  if (m) { const k = m[1].toLowerCase().replace(/ /g, '-'); return k === '0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/' + k + '/' + (m[2] || '4.0') + '/'; }
  if (/public domain/i.test(l)) return 'https://creativecommons.org/publicdomain/mark/1.0/';
  if (/\bMIT\b/.test(l)) return 'https://opensource.org/license/mit';
  return null;
}
function entryLd(e, title, desc, o, cu, su) {
  const page = e.url, lic = licenseUrl(e.source.license);
  const img = { '@type': 'ImageObject', '@id': page + '#image', contentUrl: e.image.url, url: e.image.url, name: e.name, caption: e.name + ' · ' + e.collection.name, description: desc, identifier: e.id,
    creditText: e.source.attribution, copyrightNotice: e.source.license || e.source.attribution };
  if (MIME[e.image.format]) img.encodingFormat = MIME[e.image.format];
  if (e.image.width) { img.width = e.image.width; img.height = e.image.height; }
  if (lic) img.license = lic;
  if (e.source.url && /^https?:\/\//.test(e.source.url)) img.acquireLicensePage = e.source.url;
  const items = [['Home', o + '/'], ['Collections', o + '/collections'], [e.collection.name, o + cu]].concat(e.series ? [[cut(e.series, 60), o + su]] : [], [[e.name, page]]);
  return { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': page, url: page, name: title, description: desc, identifier: e.id, inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'Mascodex', url: o + '/' },
      primaryImageOfPage: { '@id': page + '#image' }, breadcrumb: { '@id': page + '#breadcrumb' }, ...(e.mascot_product && e.mascot_product.url ? { relatedLink: e.mascot_product.url } : {}) },
    img,
    { '@type': 'BreadcrumbList', '@id': page + '#breadcrumb', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
  ] };
}
// 02/01/2027 owner: a card that became a real mascot costume on a sponsor shop gets a big buy button in the shop's own colour.
// The page is cached per Cloudflare location (same HTML for everyone), so the shop language is picked in the browser from
// navigator.languages (= Accept-Language), default English: no server CPU, no per-visitor cache entry.
const MP_UTM = 'utm_source=mascodex&utm_medium=referral&utm_campaign=entry';
const withUtm = u => u + (u.includes('?') ? '&' : '?') + MP_UTM;
function money(pr) {
  if (!pr || !(pr.amount > 0)) return '';
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: pr.currency, minimumFractionDigits: 2 }).format(pr.amount); } catch (_) { return pr.amount + ' ' + pr.currency; }
}
function productBlock(e) {
  // 02/01/2027: one big block for the first shop, the other shops that sell the same costume listed under it
  const ps = (e.purchase && e.purchase.length ? e.purchase : (e.mascot_product && e.mascot_product.url ? [{ shop: e.mascot_product.shop, shop_domain: e.mascot_product.shop_domain,
    label: e.mascot_product.label, product_url: e.mascot_product.url, urls: e.mascot_product.urls, price: e.mascot_product.price ? e.mascot_product.price.amount : null,
    currency: e.mascot_product.price ? e.mascot_product.price.currency : null }] : [])).filter(x => x && x.product_url);
  if (!ps.length) return ['', ''];
  const mp = ps[0];
  const st = SHOP_STYLE[mp.shop_domain] || { name: mp.shop, color: '#12594c', button: '#12594c', hover: '#0d463c', logo: '', line: '' };
  const urls = {}; for (const [l, u] of Object.entries(mp.urls || {})) urls[l] = withUtm(u);
  const href = esc(withUtm(mp.product_url)), data = esc(JSON.stringify(urls)), price = money(mp.price != null ? { amount: mp.price, currency: mp.currency } : null);
  const a = cls => '<a class="' + cls + '" href="' + href + '" data-mpu="' + data + '" rel="noopener" target="_blank">';
  const others = ps.slice(1).map(x => { const s2 = SHOP_STYLE[x.shop_domain] || { name: x.shop }; const pr = money(x.price != null ? { amount: x.price, currency: x.currency } : null);
    return '<a href="' + esc(withUtm(x.product_url)) + '" rel="noopener" target="_blank">' + esc(s2.name || x.shop) + (pr ? ' · ' + esc(pr) : '') + '</a>'; }).join(' · ');
  const big = '<section class="mp" style="--mpc:' + st.color + ';--mpb:' + st.button + ';--mph:' + st.hover + '" aria-labelledby="mp-h">' +
    '<div class="mpt">' + (st.logo ? '<img src="' + esc(st.logo) + '" alt="' + esc(st.name) + '" width="120" height="36">' : '<b>' + esc(st.name) + '</b>') +
    '<span class="mpk">Mascot costume</span></div>' +
    '<h2 id="mp-h">This design is available as a mascot costume</h2>' +
    '<p>Order the ' + esc(mp.label) + ' from ' + esc(st.name) + '. ' + esc(st.line || 'Made to order, shipped worldwide') + '.</p>' +
    a('mpb') + 'Get this mascot costume <span aria-hidden="true">→</span></a>' +
    '<p class="mps">' + (price ? 'From <b>' + esc(price) + '</b> incl. VAT · ' : '') + 'sold by ' + esc(st.name) + '</p>' +
    (others ? '<p class="mps">Also available from ' + others + '</p>' : '') + '</section>';
  const small = '<p class="mp2">' + a('mpb mpb2') + 'Get the ' + esc(mp.label) + (price ? ' · from ' + esc(price) : '') + ' <span aria-hidden="true">→</span></a></p>' +
    '<script>(function(){var a=document.querySelectorAll("a[data-mpu]");if(!a.length)return;var m=JSON.parse(a[0].getAttribute("data-mpu")),L=navigator.languages||[navigator.language||"en"];' +
    'for(var i=0;i<L.length;i++){var l=String(L[i]).toLowerCase().split("-")[0];if(l==="nb"||l==="nn")l="no";if(m[l]){for(var j=0;j<a.length;j++)a[j].href=m[l];break}}})()</script>';
  return [big, small];
}
// ---- 02/01/2027 purchases pinged by the shops (D1 table purchases), merged into single cards at request time ----
// Whole table kept per Cloudflare location in the Cache API (SNAP_TTL s) and per isolate (60 s): most requests never touch D1.
// v = last update + row count: part of the page cache key, so a ping shows on every page within about 5 minutes without a rebuild.
const SNAP_TTL = 240, SNAP_KEY = 'https://mascodex-internal/__purchases';
let SNAP = null;
async function purchaseSnap(env) {
  if (SNAP && Date.now() - SNAP.t < 60000) return SNAP;
  let d = null;
  try { const h = await caches.default.match(SNAP_KEY); if (h) d = await h.json(); } catch (e) {}
  if (!d && env.DB) {
    try {
      const r = await env.DB.prepare('SELECT mascodex_id, shop, product_id, url, urls, price, currency, available, label, updated FROM purchases').all();
      const rows = r.results || []; d = { v: rows.reduce((m, x) => Math.max(m, x.updated), 0) + '.' + rows.length, rows };
      try { await caches.default.put(SNAP_KEY, new Response(JSON.stringify(d), { headers: { 'cache-control': 'public, max-age=' + SNAP_TTL } })); } catch (e) {}
    } catch (e) {}
  }
  if (!d) d = { v: '0', rows: [] };
  const by = new Map(); for (const x of d.rows) { if (!by.has(x.mascodex_id)) by.set(x.mascodex_id, []); by.get(x.mascodex_id).push(x); }
  SNAP = { t: Date.now(), v: d.v, by };
  return SNAP;
}
function mergePurchases(e, rows) {
  if (!rows || !rows.length) return e;
  const bySh = new Map((e.purchase || []).map(x => [x.shop_domain, x]));
  for (const r of rows) {
    if (!r.available) { bySh.delete(r.shop); continue; }
    let urls = {}; try { urls = JSON.parse(r.urls || '{}') || {}; } catch (_) {}
    bySh.set(r.shop, { shop: (SHOP_STYLE[r.shop] || {}).name || r.shop, shop_domain: r.shop, product_id: r.product_id, label: r.label || e.name + ' mascot costume',
      product_url: r.url, urls, price: r.price == null ? null : r.price, currency: r.price == null ? null : (r.currency || 'EUR'), updated: Math.floor(r.updated / 1000) });
  }
  const ps = [...bySh.values()];
  delete e.purchase; delete e.mascot_product;
  e.available_for_purchase = ps.length ? 1 : 0;
  if (ps.length) {
    const p0 = ps[0];
    e.purchase = ps;
    e.mascot_product = { shop: p0.shop, shop_domain: p0.shop_domain, product_id: p0.product_id, label: p0.label, url: p0.product_url, urls: p0.urls,
      price: p0.price == null ? null : { amount: p0.price, currency: p0.currency, vat_included: true, country: { EUR: 'FR', GBP: 'GB', CAD: 'CA' }[p0.currency] || '' } };
  }
  return e;
}
async function withPurchases(env, e) { const sn = await purchaseSnap(env); return mergePurchases(e, sn.by.get(e.id)); }
// private: POST /v1/internal/mascot-product (Authorization: Bearer <PING_SECRET>), GET /v1/internal/card/{id}
async function internalApi(env, req, url, p) {
  const auth = (req.headers.get('authorization') || '').replace(/^bearer\s+/i, '');
  const sec = env.PING_SECRET || '';
  let same = sec.length >= 32 && auth.length === sec.length; for (let i = 0; same && i < sec.length; i++) if (auth.charCodeAt(i) !== sec.charCodeAt(i)) same = false;
  if (!same) return json({ ok: false, error: 'Unauthorized.' }, 401, 'no-store');
  const o = url.origin;
  let m = p.match(/^\/v1\/internal\/card\/(MASCODEX_\d{7})$/);
  if (m && req.method === 'GET') { const e = await dataEntry(env, o, m[1]); return e ? json({ id: e.id, name: e.name, url: e.url, collection: e.collection }, 200, 'no-store') : json({ ok: false, error: 'Unknown id.' }, 404, 'no-store'); }
  if (p !== '/v1/internal/mascot-product' || req.method !== 'POST') return json({ ok: false, error: 'Unknown endpoint.' }, 404, 'no-store');
  if (!env.DB) return json({ ok: false, error: 'Database unavailable.' }, 503, 'no-store');
  let b; try { const t = await req.text(); if (t.length > 20000) throw 0; b = JSON.parse(t); } catch (e) { return json({ ok: false, error: 'Invalid JSON.' }, 400, 'no-store'); }
  const bad = msg => json({ ok: false, error: msg }, 400, 'no-store');
  const id = String(b.mascodex_id || ''), shop = String(b.shop || '').toLowerCase(), pid = parseInt(b.product_id, 10), available = b.available === 1 || b.available === '1' || b.available === true ? 1 : (b.available === 0 || b.available === '0' || b.available === false ? 0 : -1);
  if (!/^MASCODEX_\d{7}$/.test(id)) return bad('mascodex_id must be MASCODEX_ + 7 digits.');
  if (!SHOP_STYLE[shop]) return bad('Unknown shop. Known: ' + Object.keys(SHOP_STYLE).join(', ') + '.');
  if (!(pid > 0)) return bad('product_id must be a positive integer.');
  if (available < 0) return bad('available must be 1 or 0.');
  const hostOk = u => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === shop || x.hostname === 'www.' + shop); } catch (_) { return false; } };
  if (!hostOk(b.url)) return bad('url must be https on the domain of the shop.');
  const urls = {};
  if (b.urls != null) {
    if (typeof b.urls !== 'object' || Array.isArray(b.urls) || Object.keys(b.urls).length > 40) return bad('urls must be an object {lang: url}.');
    for (const [l, u] of Object.entries(b.urls)) { if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(l) || !hostOk(u)) return bad('Bad url for language ' + l + '.'); urls[l.toLowerCase()] = u; }
  }
  const price = b.price_ttc == null || b.price_ttc === '' ? null : Number(b.price_ttc);
  if (price !== null && !(price >= 0 && price < 1e7)) return bad('price_ttc must be a number.');
  const cur = String(b.currency || 'EUR').toUpperCase(); if (!/^[A-Z]{3}$/.test(cur)) return bad('currency must be ISO 4217.');
  const e = await dataEntry(env, o, id); if (!e) return json({ ok: false, error: 'Unknown Mascodex id.' }, 404, 'no-store');
  const label = String(b.label || (e.name + ' mascot costume')).slice(0, 120);
  await env.DB.prepare('INSERT INTO purchases (mascodex_id, shop, product_id, url, urls, price, currency, available, label, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
    'ON CONFLICT(mascodex_id, shop) DO UPDATE SET product_id = excluded.product_id, url = excluded.url, urls = excluded.urls, price = excluded.price, currency = excluded.currency, available = excluded.available, label = excluded.label, updated = excluded.updated')
    .bind(id, shop, pid, b.url, JSON.stringify(urls), price, cur, available, label, Date.now()).run();
  // this location at once; the others within SNAP_TTL + 60 s (new v in the page cache keys)
  SNAP = null; try { await caches.default.delete(SNAP_KEY); } catch (e2) {}
  return json({ ok: true, mascodex_id: id, shop, available, page: e.url, json_url: e.json_url, visible_within_seconds: SNAP_TTL + 60 }, 200, 'no-store');
}
async function htmlPage(env, url, p) {
  const o = url.origin, q = url.searchParams;
  let m = p.match(/^\/e\/([^/]{1,200})$/);
  if (m) {
    let raw; try { raw = decodeURIComponent(m[1]); } catch (_) { raw = m[1]; }
    const t = raw.match(/(MASCODEX_\d{7})$/i), id = t ? t[1] : raw;   // the trailing id decides, any readable part works
    const r = await resolveId(env, o, id);
    const c = r ? await cardWithNeighbours(env, o, r.n, 12) : null;
    if (!c) return notFound(env, url, 'Unknown entry.');
    const e = await withPurchases(env, JSON.parse(c.raw)), path = entryPath(e);
    if (url.pathname !== path || url.search) return Response.redirect(o + path, 301);  // old /e/MASCODEX_..., mx_ ids, short forms, old names -> one URL per card
    const cu = '/c/' + e.collection.slug, su = e.series ? cu + '?series=' + encodeURIComponent(e.series) : '';
    const row = (k, v) => v ? '<tr><th>' + k + '</th><td>' + v + '</td></tr>' : '';
    const names = Object.entries(e.names).map(([l, n]) => '<span class="chip">' + esc(l) + ': ' + esc(n) + '</span>').join(' ');
    const title = entryTitle(e), desc = cut(e.description, 155);
    // same collection: neighbours in the same chunk (list order = collection, series, source order), same series first, nearest first
    const near = c.around.map((s, k) => [s, Math.abs(k - c.at)]).filter(x => x[1] > 0).map(([s, d]) => { try { return [JSON.parse(s), d]; } catch (_) { return null; } })
      .filter(x => x && x[0].collection.slug === e.collection.slug)
      .sort((a, b) => ((a[0].series === e.series ? 0 : 1) - (b[0].series === e.series ? 0 : 1)) || a[1] - b[1]).slice(0, 24).map(x => x[0]);
    const col = (await colMap(env, o)).get(e.collection.slug) || { entries: 0 };
    const same = near.length ? '<section class="same" aria-labelledby="same-h"><div class="sh"><h2 id="same-h">In the same collection</h2><span class="rb"><button type="button" class="ra" data-d="-1" aria-label="Previous cards">‹</button>' +
      '<button type="button" class="ra" data-d="1" aria-label="Next cards">›</button></span></div><div class="track" tabindex="0" aria-label="Cards of ' + esc(e.collection.name) + '">' + near.map(card).join('') +
      '<a class="cd more" href="' + cu + '"><b>See all ' + col.entries.toLocaleString('en') + '</b><small>' + esc(e.collection.name) + ' ›</small></a></div></section>' +
      '<script>document.querySelectorAll(".same .ra").forEach(function(b){b.onclick=function(){var t=b.closest(".same").querySelector(".track");t.scrollBy({left:b.dataset.d*t.clientWidth*.8,behavior:"smooth"})}})</script>' : '';
    const img = esc(e.image.url), [mpBig, mpSmall] = productBlock(e);
    const body = crumbs([['/', 'Home'], ['/collections', 'Collections'], [cu, e.collection.name]].concat(e.series ? [[su, cut(e.series, 60)]] : [], [[null, e.name]])) +
      '<article class="ent' + (mpBig ? ' hasmp' : '') + '"><a class="pic" href="' + img + '" rel="nofollow noopener" target="_blank"><img src="' + img + '" alt="' + esc(e.name + ' · ' + e.collection.name) + '" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></a><div class="info">' +
      '<h1>' + esc(e.name) + '</h1><p class="chips"><a class="chip cc" href="' + cu + '">' + esc(e.collection.name) + '</a>' + (e.series ? ' <a class="chip" href="' + esc(su) + '">' + esc(cut(e.series, 60)) + '</a>' : '') +
      ' <a class="chip" href="/t/' + e.type + '">' + esc(TYPE_LABEL[e.type]) + '</a>' + e.flags.map(f => ' <span class="chip">' + esc(f.replace('_', ' ')) + '</span>').join('') + '</p>' + mpBig +
      '<p class="idb"><span>Mascodex ID</span> <code>' + e.id + '</code> <a href="/v1/entries/' + e.id + '">JSON</a></p>' +
      '<p class="desc">' + esc(e.description) + '</p><table class="dt">' +
      row('Image URL', '<span class="iu"><a href="' + img + '" rel="nofollow noopener" target="_blank">' + esc(e.image.url) + '</a></span> <button type="button" class="cp" data-u="' + img + '" aria-label="Copy the image URL">Copy</button>') +
      row('Format', esc(e.image.format || 'unknown')) + row('Dimensions', e.image.width && e.image.height ? e.image.width + ' × ' + e.image.height + ' px' : '') +
      row('Source', e.source.url ? '<a href="' + esc(e.source.url) + '" rel="nofollow noopener" target="_blank">' + esc(e.source.url.replace(/^https?:\/\//, '').slice(0, 70)) + '</a>' : '') +
      row('License', esc(e.source.license)) + row('Attribution', esc(e.source.attribution)) + row('Added in', esc(e.added_in)) +
      row('Series', e.series ? '<a href="' + esc(su) + '">' + esc(e.series) + '</a>' : '') + row('Names', names) + row('Legacy ID', '<code>' + esc(e.legacy_id) + '</code>') + '</table>' + mpSmall + '</div></article>' + same +
      '<script>document.querySelectorAll(".cp").forEach(function(b){b.onclick=function(){navigator.clipboard&&navigator.clipboard.writeText(b.dataset.u).then(function(){b.textContent="Copied";setTimeout(function(){b.textContent="Copy"},1500)})}})</script>';
    return render(env, url, 200, title, desc, e.url, body, { ogImage: e.image.url, jsonld: entryLd(e, title, desc, o, cu, su) });
  }
  m = p.match(/^\/c\/([a-z0-9-]{1,80})$/);
  if (m) {
    const series = q.get('series');
    const c = (await colMap(env, o)).get(m[1]);
    if (!c) return notFound(env, url, 'Unknown collection. Use list_collections (GET /v1/collections) for slugs.');
    // 02/01/2027 owner: sort by name or number, search in this collection (?sort=name|number&q=...), server-side, works without JS
    const qs = (q.get('q') || '').trim().slice(0, 100), sort = ['name', 'number'].includes(q.get('sort')) && !series ? q.get('sort') : '';
    let r;
    if (qs) {
      r = await dataSearch(env, o, qs, q.get('page'), { collection: c.slug });
      if (r.error) r = { error: r.error };
    } else if (sort) {
      const page = toPage(q.get('page')), start = (page - 1) * PER;
      const rows = start < c.count ? await listRows(env, o, sort === 'name' ? 'ln' : 'lu', c.loff + start, Math.min(PER, c.count - start)) : [];
      r = { ...pageOf(c.count, page, PER), items: rows.map(l => { const f = l.split('\t'), id = pad7(+f[0]); return { id, name: f[1], image: { url: f[2] }, collection: { slug: c.slug, name: c.name }, url: SITE + pagePath(f[1], c.name, id).slice(1) }; }) };
    } else r = await dataEntries(env, o, { collection: m[1], series, page: q.get('page') });
    const variant = !!(qs || sort);
    const opt = (v, t) => '<option value="' + v + '"' + (sort === v ? ' selected' : '') + '>' + t + '</option>';
    const isCard = c.type === 'card';
    const tools = series ? '' : '<form class="cf" action="/c/' + c.slug + '" method="get" role="search"><label class="vh" for="cq">Search in this collection</label>' +
      '<input id="cq" name="q" value="' + esc(qs) + '" placeholder="Search in this collection" maxlength="100" enterkeyhint="search">' +
      '<label class="vh" for="cs">Sort</label><select id="cs" name="sort">' + opt('', 'Series order') + opt('name', 'Name A–Z') + opt('number', isCard ? 'Card number' : 'Mascodex number') + '</select>' +
      '<button type="submit">Apply</button>' + (variant ? '<a class="cfr" href="/c/' + c.slug + '">Reset</a>' : '') + '</form>' +
      (qs ? '<p class="cfn">Results for “' + esc(qs) + '” in ' + esc(c.name) + (sort ? ' (search results are sorted by relevance)' : '') + '</p>' : '');
    if (r.error) {
      const res = await render(env, url, 200, 'Search in ' + c.name + ' · Mascodex', 'Search in ' + c.name + ' on Mascodex.', o + '/c/' + c.slug,
        crumbs([['/', 'Home'], ['/collections', 'Collections'], ['/c/' + c.slug, c.name], [null, 'Search']]) + '<h1>' + esc(c.name) + '</h1>' + tools + '<p>' + esc(r.error) + '</p>');
      res.headers.set('x-robots-tag', 'noindex, follow');
      return res;
    }
    const head = crumbs([['/', 'Home'], ['/collections', 'Collections']].concat(series ? [['/c/' + c.slug, c.name], [null, series]] : [[null, c.name]])) +
      '<h1>' + esc(series || c.name) + '</h1><p>' + (series ? '<a class="chip" href="/c/' + c.slug + '">' + esc(c.name) + '</a> ' : '') + '<a class="chip" href="/t/' + c.type + '">' + esc(TYPE_LABEL[c.type]) + '</a> ' +
      r.total.toLocaleString('en') + (qs ? ' results' : ' entries') + (c.source ? ' · source: ' + esc(c.source) : '') + ' · <a href="/v1/entries?collection=' + c.slug + (series ? '&series=' + encodeURIComponent(series) : '') + '">JSON</a></p>' + tools;
    const res = await render(env, url, 200, (qs ? qs + ' in ' : '') + (series ? series + ' · ' : '') + c.name + (r.page > 1 ? ' · page ' + r.page : '') + ' · Mascodex',
      (series || c.name) + ': ' + (qs ? c.entries : r.total).toLocaleString('en') + ' mascots and characters with images, on Mascodex.',
      variant ? o + '/c/' + c.slug : canonOf(url, ['series', 'page']), head + grid(r.items) + pager(url, r));
    if (variant) res.headers.set('x-robots-tag', 'noindex, follow');  // sorted and searched variants: canonical = the plain collection page
    return res;
  }
  m = p.match(/^\/t\/([a-z]{2,10})$/);
  if (m) {
    const r = await dataEntries(env, o, { type: m[1], page: q.get('page') });
    if (r.error) return notFound(env, url, r.error);
    const cl = [...(await colMap(env, o)).values()].filter(x => x.type === m[1]).map(x => '<a class="chip" href="/c/' + x.slug + '">' + esc(x.name) + ' (' + x.entries.toLocaleString('en') + ')</a>').join(' ');
    return render(env, url, 200, TYPE_LABEL[m[1]] + (r.page > 1 ? ' · page ' + r.page : '') + ' · Mascodex', TYPE_LABEL[m[1]] + ': ' + r.total.toLocaleString('en') + ' entries on Mascodex.', canonOf(url, ['page']),
      crumbs([['/', 'Home'], ['/collections', 'Collections'], [null, TYPE_LABEL[m[1]]]]) + '<h1>' + esc(TYPE_LABEL[m[1]]) + '</h1><p>' + r.total.toLocaleString('en') + ' entries</p><p class="chips">' + cl + '</p>' + grid(r.items) + pager(url, r));
  }
  if (p === '/collections') {
    const all = [...(await colMap(env, o)).values()], lay = await layout(env, o);
    const cs = { total_entries: lay.entries, total_collections: all.length };
    let b = crumbs([['/', 'Home'], [null, 'Collections']]) + '<h1>All collections</h1><p>' + cs.total_entries.toLocaleString('en') + ' entries in ' + cs.total_collections + ' collections.</p>';
    for (const t of TYPES) {
      const l = all.filter(x => x.type === t);
      if (l.length) b += '<h2><a href="/t/' + t + '">' + esc(TYPE_LABEL[t]) + '</a></h2><p class="chips">' + l.map(x => '<a class="chip" href="/c/' + x.slug + '">' + esc(x.name) + ' (' + x.entries.toLocaleString('en') + ')</a>').join(' ') + '</p>';
    }
    return render(env, url, 200, 'All collections · Mascodex', 'All ' + cs.total_collections + ' Mascodex collections of mascots and characters, by type.', o + '/collections', b);
  }
  if (p === '/search') {
    const qq = (q.get('q') || '').trim();
    if (ID_RX.test(qq)) { const c = await resolveId(env, o, qq); if (c) return Response.redirect(o + '/e/' + pad7(c.n), 302); }
    const r = await dataSearch(env, o, qq, q.get('page'), { collection: q.get('collection'), type: q.get('type') });
    const form = '<form action="/search" class="sf"><input name="q" value="' + esc(qq) + '" placeholder="Search a name or a Mascodex ID" aria-label="Search"><button>Search</button></form>';
    const b = crumbs([['/', 'Home'], [null, 'Search']]) + form + (r.error ? '<p>' + esc(r.error) + '</p>' : '<p>' + r.total.toLocaleString('en') + ' results</p>' + grid(r.items) + pager(url, r));
    const res = await render(env, url, 200, 'Search' + (qq ? ': ' + qq : '') + ' · Mascodex', 'Search Mascodex.', o + '/search', b);
    res.headers.set('x-robots-tag', 'noindex, follow');
    return res;
  }
  return null;
}
// gallery card -> entry page: /go?c=<collection name>&n=<name>; an id in n goes straight to its card
async function goEntry(env, url) {
  const c = url.searchParams.get('c') || '', n = (url.searchParams.get('n') || '').trim();
  if (ID_RX.test(n)) { const r = await resolveId(env, url.origin, n); if (r) return Response.redirect(url.origin + '/e/' + pad7(r.n), 302); }
  const s = await searchRows(env, url.origin, n);
  if (!s.error) {
    const cm = await colMap(env, url.origin), nn = norm(n);
    const inC = m => (cm.get(m[1]) || {}).name === c;
    const m = s.matches.find(x => x[0] === nn && inC(x)) || s.matches.find(inC) || null;
    const hit = m ? s.rows([m])[0] : null;
    if (hit) return Response.redirect(url.origin + pagePath(hit[3], (cm.get(hit[4]) || {}).name || '', pad7(+hit[1])), 302);
  }
  return Response.redirect(url.origin + '/search?q=' + encodeURIComponent(n), 302);
}

// ---- suggestions (form and MCP) ----
async function sendSuggestion(env, req, d, origin) {
  const s = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max);
  const out = { name: s(d.name, 100), email: s(d.email, 200), type: s(d.type, 20), url: s(d.url, 500), message: s(d.message, 2000) };
  if (!['collection', 'website', 'GitHub repo'].includes(out.type)) return { ok: false, error: 'type must be one of: collection, website, GitHub repo.' };
  if (!out.name) return { ok: false, error: 'Please give a name.' };
  if (!/^https?:\/\/\S{3,}$/i.test(out.url)) return { ok: false, error: 'Please give a valid URL (https://...).' };
  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) return { ok: false, error: 'Please check the email address.' };
  if ((out.message.match(/https?:\/\//g) || []).length > 5) return { ok: false, error: 'Too many links in the message.' };
  if (origin) out.message = (out.message ? out.message + '\n\n' : '') + '[sent via ' + origin + ']';
  out.ip = req.headers.get('cf-connecting-ip') || '';
  out.country = (req.cf && req.cf.country) || '';
  if (d.test === 'mascodex-setup-check') out.test = true;
  if (!env.SUGGEST_ENDPOINT || !env.SUGGEST_KEY) return { ok: false, error: 'Suggestions are not configured on this server.' };
  try {
    const r = await fetch(env.SUGGEST_ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mascodex-key': env.SUGGEST_KEY, 'user-agent': 'mascodex-worker' }, body: JSON.stringify(out) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429) return { ok: false, status: 429, error: 'Too many suggestions today, please try again tomorrow.' };
    return j.ok ? { ok: true } : { ok: false, status: 502, error: 'Sorry, the suggestion could not be sent. Please try again later.' };
  } catch (e) { return { ok: false, status: 502, error: 'Sorry, the suggestion could not be sent. Please try again later.' }; }
}
async function suggestForm(env, req) {
  let d;
  try {
    const body = await req.text();
    if (body.length > 10000) return json({ ok: false, error: 'Message too long.' }, 413, 'no-store');
    d = (req.headers.get('content-type') || '').includes('application/json') ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  } catch (e) { return json({ ok: false, error: 'Invalid request.' }, 400, 'no-store'); }
  if (typeof d.website === 'string' && d.website.trim()) return json({ ok: true }, 200, 'no-store'); // honeypot
  const t = Number(d.t), now = Date.now();
  if (!Number.isFinite(t) || now - t < 4000 || now - t > 86400000) return json({ ok: false, error: 'Please take a few seconds to fill in the form, then send it again.' }, 400, 'no-store');
  const r = await sendSuggestion(env, req, d, '');
  return json(r.ok ? { ok: true } : { ok: false, error: r.error }, r.ok ? 200 : (r.status || 400), 'no-store');
}

// ---- keys and usage ----
function keyFrom(req, url) {
  const h = req.headers.get('x-mascodex-key');
  if (h) return h.trim();
  const a = req.headers.get('authorization') || '';
  if (/^bearer\s+/i.test(a)) return a.replace(/^bearer\s+/i, '').trim();
  return (url.searchParams.get('key') || '').trim();
}
async function keyLabel(env, key) {
  if (!key || key.length > 100) return null;
  if (isPersonalKey(key)) return 'personal';  // checked against D1 by apiGate
  if (PUBLIC_KEYS[key]) return paidMode(env) ? null : PUBLIC_KEYS[key];  // owner 02/01/2027: no free key once paid access is on
  try { const extra = JSON.parse(env.MASCODEX_KEYS || '{}'); if (extra[key]) return extra[key]; } catch (e) {}
  if (env.MASCODEX_KV) { try { const v = await env.MASCODEX_KV.get('key:' + key); if (v) return v; } catch (e) {} }
  return null;
}
async function countUse(env, ctx, key) {
  if (!env.MASCODEX_KV) return;
  // 02/01/2027 free plan (1,000 KV writes per day): 1 request in 200 is counted, with a weight of 200 (approximate usage)
  if (Math.random() >= 1 / 200) return;
  const k = 'usage:' + new Date().toISOString().slice(0, 10) + ':' + key;
  ctx.waitUntil((async () => {
    try { const n = parseInt(await env.MASCODEX_KV.get(k) || '0', 10); await env.MASCODEX_KV.put(k, String(n + 200), { expirationTtl: 400 * 86400 }); } catch (e) {}
  })());
}


// ---- MCP (Streamable HTTP, stateless, JSON responses) ----
const ENTRY_NOTE = 'Every entry is a standard Mascodex card (schema mascodex-entry/2, same as the REST API /v1 and the page /e/{id}): id (MASCODEX_0000001), legacy_id (old mx_ id), name, names, collection {slug,name}, series, type, flags, image {url,format,width,height,self_hosted}, source {url,license,attribution}, description, added_in, url, json_url, extra, available_for_purchase (0/1), and when it is 1 purchase [{shop, shop_domain, product_id, label, product_url, urls, price, currency, updated}] (the shops selling this card as a real mascot costume) plus mascot_product (first shop, former shape). Search results are compact cards with the same field names (id, name, collection, type, image {url,format}, url, json_url).';
const TYPE_PROP = { type: 'string', enum: TYPES, description: 'One of: ' + TYPES.join(', ') };
const ID_PROP = { type: 'string', description: 'Mascodex id, e.g. MASCODEX_0000001 (short forms like MASCODEX_01 work); the old mx_ ids (legacy_id) are still accepted' };
const TOOLS = [
  { name: 'search_characters', title: 'Search characters', description: 'Search the whole Mascodex catalogue (1,000,000+ mascots and characters) by name or by id (MASCODEX_... or mx_...), 50 per page, exact matches first. Optional filters: collection slug, type. ' + ENTRY_NOTE,
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name or part of a name (at least 2 characters), or a Mascodex id' }, page: { type: 'integer', minimum: 1, default: 1 }, collection: { type: 'string', description: 'Collection slug (see list_collections)' }, type: TYPE_PROP }, required: ['query'] },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'get_entry', title: 'Get a card', description: 'Get one Mascodex card by its id (MASCODEX_0000001, or the old mx_ id). ' + ENTRY_NOTE,
    inputSchema: { type: 'object', properties: { id: ID_PROP }, required: ['id'] }, annotations: { readOnlyHint: true } },
  { name: 'get_character', title: 'Get a card (same as get_entry)', description: 'Same as get_entry, kept for existing clients. ' + ENTRY_NOTE,
    inputSchema: { type: 'object', properties: { id: ID_PROP }, required: ['id'] }, annotations: { readOnlyHint: true } },
  { name: 'list_entries', title: 'Browse entries', description: 'Browse and filter the whole catalogue, 100 cards per page: collection (slug), series (needs collection), type. ' + ENTRY_NOTE,
    inputSchema: { type: 'object', properties: { collection: { type: 'string' }, series: { type: 'string' }, type: TYPE_PROP, page: { type: 'integer', minimum: 1, default: 1 } } }, annotations: { readOnlyHint: true } },
  { name: 'list_collections', title: 'List collections', description: 'List all Mascodex collections with slug, name, type, number of entries, pages and source.',
    inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'get_collection', title: 'Get a collection', description: 'Cards of one collection (slug from list_collections), 100 per page. ' + ENTRY_NOTE,
    inputSchema: { type: 'object', properties: { slug: { type: 'string' }, page: { type: 'integer', minimum: 1, default: 1 } }, required: ['slug'] }, annotations: { readOnlyHint: true } },
  { name: 'get_schema', title: 'Get the card schema', description: 'JSON Schema of a Mascodex card (mascodex-entry/2), shared by the pages, the REST API and this MCP server.',
    inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'suggest_source', title: 'Suggest a source', description: 'Suggest a collection, website or GitHub repository of mascots or characters to add to Mascodex. Sends a message to the Mascodex team.',
    inputSchema: { type: 'object', properties: { type: { type: 'string', enum: ['collection', 'website', 'GitHub repo'] }, url: { type: 'string' }, name: { type: 'string', description: 'Name of the person or project suggesting' }, message: { type: 'string' } }, required: ['type', 'url', 'name'] },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true } },
  { name: 'get_mascot_quote_link', title: 'Get a mascot costume quote link', description: 'Link to request a free quote for a custom, original mascot costume made to order, from the Mascodex sponsor shop that fits the language or country (e.g. fr-FR, en-GB, en-CA, de).',
    inputSchema: { type: 'object', properties: { language: { type: 'string', description: 'BCP 47 language tag, e.g. en-US, fr-FR, en-GB, fr-CA' } } }, annotations: { readOnlyHint: true } },
];
const toolText = (obj, lang) => (typeof obj === 'string' ? { content: [{ type: 'text', text: obj + '\n\n' + ctaLine(lang) }] }
  : { content: [{ type: 'text', text: JSON.stringify(obj) + '\n\n' + ctaLine(lang) }], structuredContent: obj }); // compact JSON (10 ms CPU budget)
const toolError = (msg, lang) => ({ isError: true, content: [{ type: 'text', text: msg + '\n\n' + ctaLine(lang) }] });

async function callTool(env, req, base, name, a) {
  a = a || {};
  switch (name) {
    case 'search_characters': { const r = await dataSearch(env, base, a.query, a.page, a); return r.error ? toolError(r.error) : toolText(r); }
    case 'get_entry':
    case 'get_character': { const r = await dataEntry(env, base, a.id); return r ? toolText(await withPurchases(env, r)) : toolError('Unknown id.'); }
    case 'list_entries': { const r = await dataEntries(env, base, a); return r.error ? toolError(r.error) : toolText(r); }
    case 'list_collections': { const t = await assetText(env, base, '/data/collections.json'); return t ? { content: [{ type: 'text', text: t + '\n\n' + ctaLine() }] } : toolError('Collections unavailable.'); } // raw JSON text, no parse (10 ms CPU)
    case 'get_collection': { const r = await dataCollection(env, base, String(a.slug || '').toLowerCase(), a.page); return r ? toolText(r) : toolError('Unknown collection or page. Use list_collections to get slugs.'); }
    case 'get_schema': { const r = await dataJson(env, base, '/data/schema.json'); return r ? toolText(r) : toolError('Schema unavailable.'); }
    case 'suggest_source': { const r = await sendSuggestion(env, req, { type: a.type, url: a.url, name: a.name, message: a.message || '', email: a.email || '' }, 'MCP'); return r.ok ? toolText('Thank you, the suggestion has been sent to the Mascodex team.') : toolError(r.error); }
    case 'get_mascot_quote_link': { const q = quoteLink(a.language); return { content: [{ type: 'text', text: JSON.stringify({ shop: q.shop, quote_url: q.url, note: 'Free quote for your own original mascot costume, made to order from your brand, logo or sketch.' }, null, 1) + '\n\n' + ctaLine(a.language) }] }; }
    default: return null;
  }
}
async function rpc(env, req, base, m) {
  const id = m && 'id' in m ? m.id : undefined;
  const ok = result => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } });
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return err(-32600, 'Invalid Request');
  if (id === undefined) return null; // notification: nothing to return
  switch (m.method) {
    case 'initialize': {
      const want = m.params && m.params.protocolVersion;
      return ok({ protocolVersion: MCP_VERSIONS.includes(want) ? want : MCP_VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO,
        instructions: 'Mascodex is an open index of 1,000,000+ mascots and characters, one catalogue behind one endpoint. Use search_characters, get_entry, list_entries, list_collections and get_collection to explore it. Every entry is a standard card (schema mascodex-entry/2, get_schema) with a public id MASCODEX_0000001 and its page url, identical to the REST API /v1 and the page /e/{id}. Images are links to their original sites and keep their own licenses; characters belong to their owners. For a custom costume of an original mascot, use get_mascot_quote_link.' });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'tools/call': {
      const p = m.params || {};
      const r = await callTool(env, req, base, p.name, p.arguments);
      return r ? ok(r) : err(-32602, 'Unknown tool: ' + p.name);
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return err(-32601, 'Method not found: ' + m.method);
  }
}
async function mcp(env, req, url, ctx) {
  if (req.method === 'GET') return json({ error: 'This MCP server uses Streamable HTTP without server-sent events: send JSON-RPC with POST.' }, 405, 'no-store', { allow: 'POST' });
  if (req.method === 'DELETE') return new Response(null, { status: 405, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405, 'no-store');
  const key = keyFrom(req, url), label = await keyLabel(env, key), paid = paidMode(env);
  if (!label && !paid) return json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Missing or invalid Mascodex key. Use the public key ILOVEMASCOT or your personal key (header X-Mascodex-Key, Authorization: Bearer, or ?key=). See ' + SITE + 'docs/mcp/' } }, 401, 'no-store',
    { 'www-authenticate': 'Bearer realm="mascodex"' });
  let body;
  try { const t = await req.text(); if (t.length > 100000) throw 0; body = JSON.parse(t); } catch (e) { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400, 'no-store'); }
  // 02/01/2027 paid API: every tools/call is one request of the personal key (initialize and tools/list stay free for discovery)
  const calls = (Array.isArray(body) ? body.slice(0, 20) : [body]).filter(m => m && m.method === 'tools/call').length;
  for (let i = 0; i < calls; i++) {
    const g = await apiGate(env, ctx, key, SITE);
    if (g) { const j = await g.json(); return json({ jsonrpc: '2.0', id: null, error: { code: g.status === 402 ? -32002 : -32001, message: j.error + ' Pricing: ' + SITE + 'pricing · account: ' + SITE + 'account', data: j } }, g.status, 'no-store'); }
  }
  countUse(env, ctx, key);
  const base = url.origin;
  const head = { 'mcp-protocol-version': req.headers.get('mcp-protocol-version') || MCP_VERSIONS[0] };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map(m => rpc(env, req, base, m)))).filter(Boolean);
    return out.length ? json(out, 200, 'no-store', head) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await rpc(env, req, base, body);
  return out ? json(out, 200, 'no-store', head) : new Response(null, { status: 202, headers: CORS });
}

// ---- anti-scraping (02/01/2027 owner: the API and MCP are the product and stay open; nobody mirrors the HTML site) ----
// Cloudflare Workers FREE plan only: Rate Limiting bindings (per IP, per Cloudflare location, approximate), request.cf.asn,
// user agent rules, Turnstile challenge (free) for IPs over the page limit. No WAF, no Bot Management (not on workers.dev / not free).
const LIMITS = { html: 5, pass: 60, api: 120, key: 600 }; // 02/01/2027 owner: 5 pages per minute, then Turnstile // requests per 60 s; must match wrangler.toml [[ratelimits]]
const LIMITS_DOC = { period_seconds: 60, rest_and_mcp_per_ip: LIMITS.api, rest_and_mcp_per_personal_key: LIMITS.key, html_pages_per_ip: LIMITS.html,
  html_pages_per_ip_after_check: LIMITS.pass, note: 'Per IP and per Cloudflare location, approximate. Only HTML pages count (not the gallery, static files, images or /go redirects). Over the limit: HTTP 429 with Retry-After. Search engines verified by network are not limited. Raw /data/ files are not public: use /v1.' };
// search engines: user agent AND network (ASN) of the company; a crawler user agent from another network is a fake
const GOOD_BOTS = [[/Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google|AdsBot-Google|Mediapartners-Google|APIs-Google|FeedFetcher-Google|Google-Site-Verification/i, [15169]],
  [/bingbot|msnbot|BingPreview|adidxbot/i, [8075]], [/Applebot/i, [714, 6185]], [/YandexBot|YandexImages/i, [13238, 208722]]];
// pages only (the API and MCP accept any client): download tools, headless browsers, site copiers, AI training and SEO crawlers
const BAD_UA = /curl|wget|python|aiohttp|httpx|go-http-client|java\/|okhttp|libwww|lwp-|scrapy|httrack|webcopier|webzip|offline ?explorer|teleport|sitesucker|grab-site|node-fetch|axios|undici|got \(|headlesschrome|phantomjs|puppeteer|playwright|selenium|colly|nutch|heritrix|ccbot|bytespider|gptbot|claudebot|anthropic-ai|claude-web|meta-externalagent|diffbot|imagesiftbot|omgili|amazonbot|cohere|ai2bot|petalbot|ahrefs|semrush|mj12bot|dotbot|dataforseo|blexbot|serpstat|zoominfo|timpibot|img2dataset|magpie|scrapinghub|zyte|apify|crawler4j|screaming frog/i;
function botCheck(req) {
  const ua = req.headers.get('user-agent') || '', asn = (req.cf && req.cf.asn) || 0;
  for (const [rx, nets] of GOOD_BOTS) if (rx.test(ua)) return nets.includes(asn) ? 'verified' : 'fake';
  return '';
}
const LOCAL = new Map(); // fallback when a binding is missing: counter per isolate (even more approximate)
async function allowed(env, binding, key, limit) {
  const b = env[binding];
  if (b && b.limit) { try { return (await b.limit({ key })).success; } catch (e) { return true; } }
  const w = Math.floor(Date.now() / 60000), k = binding + key, c = LOCAL.get(k);
  if (!c || c.w !== w) { if (LOCAL.size > 5000) LOCAL.clear(); LOCAL.set(k, { w, n: 1 }); return true; }
  return ++c.n <= limit;
}
const ipOf = req => req.headers.get('cf-connecting-ip') || 'noip';
// 1 h pass after the Turnstile check: cookie mxpass=<expiry>.<HMAC-SHA256(ip|expiry)>
let HK = null;
async function hmacHex(env, msg) {
  if (!HK) HK = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TURNSTILE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', HK, new TextEncoder().encode(msg)));
  let h = ''; for (const x of s) h += x.toString(16).padStart(2, '0'); return h;
}
async function hasPass(env, req) {
  if (!env.TURNSTILE_SECRET) return false;
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)mxpass=(\d{10})\.([0-9a-f]{64})/);
  if (!m || +m[1] < Date.now() / 1000) return false;
  return (await hmacHex(env, ipOf(req) + '|' + m[1])) === m[2];
}
const tooMany = (retry = 60) => json({ error: 'Too many requests. Limits: ' + LIMITS.api + ' requests per minute per IP for /v1, /api and /mcp. Please slow down, or use the CSV files on GitHub for the full data.', limits: LIMITS_DOC }, 429, 'no-store', { 'retry-after': String(retry) });
function challengePage(env, url) {
  const site = env.TURNSTILE_SITEKEY;
  const body = '<h1>One moment</h1><p>Many pages were opened from your connection in a short time. ' + (site ? 'Please confirm that you are a person to continue browsing.' : 'Please wait a minute and reload the page.') + '</p>' +
    (site ? '<div class="cf-turnstile" data-sitekey="' + esc(site) + '" data-callback="mxok"></div><p id="m" role="status"></p><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' +
      '<script>function mxok(t){fetch("/api/pass",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:t})}).then(r=>r.json()).then(j=>{if(j.ok)location.reload();else document.getElementById("m").textContent="Please try again in a minute."})}</script>' : '') +
    '<p>Developers: use the <a href="/docs/api/">REST API</a> or the <a href="/docs/mcp/">MCP server</a> (<a href="/pricing">pricing</a>); the full data is also on <a href="https://github.com/bloochoo/mascodex">GitHub</a>.</p>';
  return render(env, url, 429, 'One moment · Mascodex', 'Too many pages opened in a short time.', url.origin + '/', body).then(r => { r.headers.set('retry-after', '60'); r.headers.set('cache-control', 'no-store'); r.headers.set('x-robots-tag', 'noindex'); return r; });
}
async function issuePass(env, req) {
  if (!env.TURNSTILE_SECRET) return json({ ok: false, error: 'Check not configured.' }, 503, 'no-store');
  if (!await allowed(env, 'RL_API', 'i:' + ipOf(req), LIMITS.api)) return tooMany();
  let token = '';
  try { const t = await req.text(); if (t.length > 4000) throw 0; token = String(JSON.parse(t).token || ''); } catch (e) { return json({ ok: false, error: 'Invalid request.' }, 400, 'no-store'); }
  const f = new FormData(); f.append('secret', env.TURNSTILE_SECRET); f.append('response', token); f.append('remoteip', ipOf(req));
  let ok = false;
  try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f }); ok = !!(await r.json()).success; } catch (e) {}
  if (!ok) return json({ ok: false, error: 'Check failed.' }, 403, 'no-store');
  const exp = String(Math.floor(Date.now() / 1000) + 3600);
  return json({ ok: true }, 200, 'no-store', { 'set-cookie': 'mxpass=' + exp + '.' + (await hmacHex(env, ipOf(req) + '|' + exp)) + '; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax' });
}
// pages: returns a Response to send instead of the page, or null to go on
async function guardPage(env, req, url, noCount) {
  const b = botCheck(req);
  if (b === 'verified') return null;
  const ua = req.headers.get('user-agent') || '';
  if (b === 'fake' || !ua.trim() || BAD_UA.test(ua))
    return new Response('Automated copying of this site is not allowed. Use the free API (/v1) or MCP server (/mcp): ' + url.origin + '/docs/api/\n', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  if (noCount) return null; // /go is only a redirect to the entry page, which counts
  const ip = ipOf(req);
  if (await allowed(env, 'RL_HTML', 'h:' + ip, LIMITS.html)) return null;
  if (await hasPass(env, req) && await allowed(env, 'RL_PASS', 'p:' + ip, LIMITS.pass)) return null;
  return challengePage(env, url);
}
// API and MCP: open to every client, fair limit per IP (personal keys: per key)
async function guardApi(env, req, url) {
  if (botCheck(req) === 'verified') return null;
  const key = keyFrom(req, url);
  if (key && !PUBLIC_KEYS[key] && key.length <= 100 && await keyLabel(env, key)) return (await allowed(env, 'RL_KEY', 'k:' + key, LIMITS.key)) ? null : tooMany();
  return (await allowed(env, 'RL_API', 'i:' + ipOf(req), LIMITS.api)) ? null : tooMany();
}

const rawJson = (s, status = 200, extra = {}) => new Response(s, { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600', ...CORS, ...extra } });
// 02/01/2027 (10 ms CPU, free plan): GET answers kept in the Cache API of the Cloudflare location (works on workers.dev, tested),
// key = release + URL, so a new publication never serves old pages. Not cached: errors, redirects, no-store answers, quote links.
const LEGACY_RX = /^\/api\/(collections(\/.*)?|characters(\/.*)?|search|quote)$/;
const FREE_V1 = new Set(['/v1/schema', '/v1/quote', '/v1/collections']);
const CACHEABLE = p => /^\/(e|c|t)\//.test(p) || p === '/collections' || p === '/search' || p === '/v1' || (p.startsWith('/v1/') && p !== '/v1/quote');
async function cached(req, url, p, ctx, make, env) {
  if (req.method !== 'GET' || !CACHEABLE(p) || typeof caches === 'undefined') return make();
  const pv = /^\/(e|v1\/entries)\//.test(p) && env ? (await purchaseSnap(env)).v : '';  // cards that can be changed by a ping
  const k = new Request(url.origin + '/__cache/' + RELEASE.version + '/' + encodeURIComponent(RELEASE.date) + (pv ? '/p' + pv : '') + url.pathname + url.search); // one build = one key
  try { const hit = await caches.default.match(k); if (hit) return hit; } catch (e) {}
  const res = await make();
  if (res.status === 200 && /public/.test(res.headers.get('cache-control') || '')) ctx.waitUntil(caches.default.put(k, res.clone()).catch(() => {}));
  return res;
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'access-control-max-age': '86400' } });
    // raw data files are for the Worker itself (gallery files are served directly, see run_worker_first in wrangler.toml)
    if (p.startsWith('/data/') || p === '/data') return json({ error: 'Raw data files are not public. Use the free REST API: ' + url.origin + '/v1 (or the CSV files on GitHub).' }, 403, 'no-store');
    if (p === '/api/pass') return req.method === 'POST' ? issuePass(env, req) : json({ error: 'POST only' }, 405, 'no-store');
    // 02/01/2027 paid API: Mollie webhook, pricing and account pages (never cached)
    if (p.startsWith('/v1/internal/')) return internalApi(env, req, url, p);
    if (p === '/api/mollie/webhook') return req.method === 'POST' ? mollieWebhook(env, req) : json({ error: 'POST only' }, 405, 'no-store');
    if (LEGACY_RX.test(p)) return json({ error: 'The first version of the API (/api/*) has been removed. Use the REST API /v1 (same data, standard cards).', replacement: url.origin + '/v1', docs: url.origin + '/docs/api/' }, 410, 'public, max-age=3600');
    if (p === '/pricing' || p === '/account' || p.startsWith('/account/')) {
      if (!await allowed(env, 'RL_API', 'a:' + ipOf(req), LIMITS.api)) return tooMany();
      const page = (title, desc, body, status) => render(env, url, status, title, desc, url.origin + url.pathname, body).then(r => {
        r.headers.set('cache-control', 'private, no-store'); if (p !== '/pricing') r.headers.set('x-robots-tag', 'noindex, nofollow');
        r.headers.set('referrer-policy', 'same-origin'); r.headers.set('x-frame-options', 'DENY'); return r; });
      if (p === '/pricing') return page('Pricing · Mascodex API', 'Mascodex API pricing: €5 for 2,000 requests, prepaid credits, no subscription.', pricingBody(esc, paidMode(env)), 200);
      return accountRoute(env, req, url, { render: page, esc, ip: ipOf(req) });
    }
    if (p === '/mcp' || p === '/v1' || p.startsWith('/v1/') || p.startsWith('/api/')) { const g = await guardApi(env, req, url); if (g) return g; }
    // 02/01/2027 paid API: /v1 data endpoints count one request of the personal key (index, schema, collections list and quote stay free)
    if (p.startsWith('/v1/') && !FREE_V1.has(p) && req.method === 'GET') { const g = await apiGate(env, ctx, keyFrom(req, url), SITE); if (g) return g; }
    else if (/^\/(e|c|t)\//.test(p) || p === '/search' || p === '/collections' || p === '/go') { const g = await guardPage(env, req, url, p === '/go'); if (g) return g; }
    return cached(req, url, p, ctx, () => route(req, env, ctx, url, p), env);
  },
};
async function route(req, env, ctx, url, p) {
  {
    if (p === '/mcp') return mcp(env, req, url, ctx);
    if (p === '/api/suggest') return req.method === 'POST' ? suggestForm(env, req) : json({ error: 'POST only' }, 405, 'no-store');
    if (p.startsWith('/api/') && req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'GET only' }, 405, 'no-store');
    if (p.startsWith('/api/')) {
      const key = keyFrom(req, url);
      if (key && await keyLabel(env, key)) countUse(env, ctx, key);
    }
    // ---- /v1: the single REST entry point (same data and cards as /mcp and /e/) ----
    if (p === '/v1' || p.startsWith('/v1/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'GET only' }, 405, 'no-store');
      const key = keyFrom(req, url);
      if (key && await keyLabel(env, key)) countUse(env, ctx, key);
      const o = url.origin, q = url.searchParams;
      if (p === '/v1') return json(await dataIndex(env, o));
      if (p === '/v1/schema') { const r = await asset(env, o, '/data/schema.json'); return r ? passJson(r) : json({ error: 'not found' }, 404); }
      if (p === '/v1/collections') { const r = await asset(env, o, '/data/collections.json'); return r ? passJson(r) : json({ error: 'not found' }, 404); }
      let m = p.match(/^\/v1\/collections\/([a-z0-9-]{1,80})$/);
      if (m) { const d = await dataCollectionRaw(env, o, m[1], q.get('page')); return d ? rawJson(listJson(d.head, d.lines)) : json({ error: 'Unknown collection or page. See /v1/collections.' }, 404); }
      m = p.match(/^\/v1\/entries\/([^/]{1,200})$/);
      if (m) {
        let id; try { id = decodeURIComponent(m[1]); } catch (_) { id = m[1]; }
        const tid = id.match(/(MASCODEX_\d{7})$/i); if (tid) id = tid[1];
        const c = await cardRaw(env, o, id);
        if (!c) return json({ error: 'Unknown id.' }, 404);
        // old mx_ ids and short forms answer the card directly; the canonical JSON URL is in the Link header and in json_url
        const pr = (await purchaseSnap(env)).by.get(pad7(c.n));  // pinged purchases: merged (parse only for these few cards)
        return rawJson(pr ? JSON.stringify(mergePurchases(JSON.parse(c.raw), pr)) : c.raw, 200, c.canonical ? {} : { link: '<' + SITE + 'v1/entries/' + pad7(c.n) + '>; rel="canonical"' });
      }
      if (p === '/v1/entries') { const r = await dataEntriesRaw(env, o, { collection: q.get('collection'), series: q.get('series'), type: q.get('type'), page: q.get('page') }); return r.error ? json({ error: r.error }, 400, 'no-store') : rawJson(listJson(r.head, r.lines)); }
      if (p === '/v1/search') { const r = await dataSearch(env, o, q.get('q'), q.get('page'), { collection: q.get('collection'), type: q.get('type') }); return r.error ? json({ error: r.error }, 400, 'no-store') : json(r); }
      if (p === '/v1/quote') return json(quoteLink(q.get('language') || req.headers.get('accept-language')?.split(',')[0], 'api'), 200, 'no-store');
      return json({ error: 'Unknown endpoint. See /v1.' }, 404);
    }
    // ---- HTML pages: entry, collection, type, search (same data as /v1) ----
    if (p === '/go') return goEntry(env, url);
    if (/^\/(e|c|t)\//.test(p) || p === '/search' || p === '/collections') { const r = await htmlPage(env, url, p); if (r) return r; }
    if (p.startsWith('/api/') && p !== '/api') return json({ error: 'Unknown endpoint. See /v1.' }, 404);
    return env.ASSETS.fetch(req);
  }
}
