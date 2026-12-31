#!/usr/bin/env python3
"""Builds public/ for the Mascodex Worker: gallery, suggestion page, API docs, data split into small JSON/TSV files.
Reads the repository (mascot_catalogue/ and assets/). Usage: python3 build_worker.py [repo_dir]"""
import csv, json, os, re, shutil, unicodedata, collections, html
import sys
W = os.path.dirname(os.path.abspath(__file__)) + '/'
R = (sys.argv[1].rstrip('/') + '/') if len(sys.argv) > 1 else os.path.dirname(W.rstrip('/')) + '/'
P = W + 'public/'
SITE = 'https://mascodex-api.shy-truth-5cb7.workers.dev/'
csv.field_size_limit(10**9)
if os.path.isdir(P): shutil.rmtree(P)
os.makedirs(P + 'data')
shutil.copytree(R + 'assets', P + 'assets')

import glob
PARTS = sorted(glob.glob(R + 'mascot_catalogue/Mascot_catalogue_part*.csv'), key=lambda f: int(re.search(r'part(\d+)', f).group(1)))
assert PARTS, 'no catalogue parts'
rows = [r for f in PARTS for r in list(csv.reader(open(f, encoding='utf-8-sig', newline=''), delimiter=';'))[1:]]
def slug(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
def dump(path, obj):
    with open(P + path, 'w', encoding='utf-8') as f: json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
def norm(s):  # same rule as the Worker (JS): lower, NFKD, then remove accents U+0300-U+036F only
    return re.sub('[\u0300-\u036f]', '', unicodedata.normalize('NFKD', s.lower()))
def flat(s): return s.replace('\t', ' ').replace('\n', ' ').replace('\r', ' ')
def fnv(s):  # FNV-1a 32 bits on UTF-8, last byte in hex (same function in the Worker)
    h = 0x811c9dc5
    for b in s.encode('utf-8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return '%02x' % (h & 255)

# ONE standard card for everything (mxschema.py, schema/entry.v2.json): page /e/, REST /v1 and MCP serve these objects as they are.
# 02/01/2027 (owner: Cloudflare Workers FREE plan, 0 $): a FIXED number of data files, whatever the number of entries;
# no request parses a big JSON: entries are single lines (NDJSON), lists are Uint32 binaries, indexes are TSV read with indexOf.
sys.path.insert(0, W)
import mxschema as M, struct, array
try: import mxrelease  # server only (release registry); a copy of the repository builds as version "dev"
except ImportError: mxrelease = None
REL = mxrelease.prepare() if mxrelease else {'version': 'dev', 'date': '', 'date_paris': '', 'label': 'dev build', 'changelog': 'https://github.com/bloochoo/mascodex/blob/main/CHANGELOG.md'}  # 02/01/2027 owner: version + release date on every page, /v1 and MCP, changelog at each publication
REL_BADGE = ('<a class="mxv" href="%s" title="Release notes" style="position:absolute;top:3px;right:10px;z-index:60;font:500 11px/1.5 ui-monospace,Menlo,monospace;'
  'color:#59696c;background:rgba(247,246,241,.9);padding:0 6px;border-radius:6px;text-decoration:none">%s</a>') % (REL['changelog'], html.escape(REL['label']))
# 02/01/2027 owner: no right click on the site, no image dragging (links and keyboard unchanged)
NOCTX = ("<script>document.addEventListener('contextmenu',function(e){e.preventDefault()});"
         "document.addEventListener('dragstart',function(e){if(e.target&&e.target.tagName==='IMG')e.preventDefault()});</script>")
SV = M.SCHEMA_VERSION
I18N = json.load(open(R + 'mascot_catalogue/Names_multilingual.json', encoding='utf-8')) if os.path.exists(R + 'mascot_catalogue/Names_multilingual.json') else {}
DESC = json.load(open(R + 'mascot_catalogue/Descriptions.json', encoding='utf-8')) if os.path.exists(R + 'mascot_catalogue/Descriptions.json') else {}
recs = M.entries(rows, i18n=I18N, persist=True, desc=DESC)  # persist: new entries get their MASCODEX number for good (registry work/ids/)
# 02/01/2027 owner: a card that became a real mascot costume on one of the sponsor shops shows a big "Get this mascot costume" block.
# Registry work/products/mascot_products.tsv (register_mascot_product.py); displayed price read now from the shop (VAT incl., default country),
# inactive or unreadable products are left out. Bundled in the cards (optional field mascot_product): no request-time fetch, no KV.
PRODUCTS = {}
try:
    sys.path.insert(0, '/root/llm/gh_spotsound/work/products'); import shops as SH
    # 02/01/2027: pings of the shops (D1 table purchases) folded into the registry; D1 decides available and URLs when it has the row
    _D1 = SH.fold_d1(SH.d1_purchases())
    print('D1 purchases', len(_D1))
    _byid = {e['id']: e for e in recs}
    _rows = collections.defaultdict(list)
    for _r in SH.load():
        _e = _byid.get(_r['mascodex_id']); _s = SH.SHOPS.get(_r['shop'])
        if not _e or not _s: print('product registry: unknown card or shop', _r); continue
        _d = _D1.get((_r['mascodex_id'], _r['shop']))
        if _d is not None and not _d['available']: print('product registry: hidden by ping', _r['mascodex_id'], _r['shop']); continue
        _inf = SH.shop_info(_r['shop'], _r['product_id'])
        if _inf is not None and (not _inf.get('exists') or not _inf.get('active')): print('product registry: inactive product', _r); continue
        if _d is not None:
            _urls = json.loads(_d['urls'] or '{}') or {_r['langs'].split(',')[0]: _d['url']}
            _url = _d['url']
        else:
            _langs = [l for l in _r['langs'].split(',') if l]
            _multi = len(_langs) > 1 or (_inf is not None and len(_inf.get('langs') or []) > 1)
            _urls = {l: SH.product_url(_r['shop'], _r['product_id'], l, _r['hint'], _multi) for l in _langs}
            _url = _urls.get('en') or next(iter(_urls.values()))
        _price, _cur = None, None
        if _inf and _inf.get('price', 0) > 0: _price, _cur = round(float(_inf['price']), 2), _inf['currency']
        elif _d is not None and _d['price']: _price, _cur = round(float(_d['price']), 2), _d['currency']
        _rows[_r['mascodex_id']].append({'shop': _s['name'], 'shop_domain': _r['shop'], 'product_id': int(_r['product_id']), 'label': _r['label'],
            'product_url': _url, 'urls': _urls, 'price': _price, 'currency': _cur if _price is not None else None,
            'updated': (_d['updated'] // 1000 if _d is not None else int(__import__('time').time()))})
    for _mid, _ps in _rows.items():
        _e = _byid[_mid]; _p0 = _ps[0]
        _e['available_for_purchase'] = 1
        _e['purchase'] = _ps
        # mascot_product = the first shop, same shape as before (kept for compatibility)
        _e['mascot_product'] = {'shop': _p0['shop'], 'shop_domain': _p0['shop_domain'], 'product_id': _p0['product_id'], 'label': _p0['label'], 'url': _p0['product_url'],
                                'urls': _p0['urls'], 'price': ({'amount': _p0['price'], 'currency': _p0['currency'], 'vat_included': True,
                                'country': {'EUR': 'FR', 'GBP': 'GB', 'CAD': 'CA'}.get(_p0['currency'], '')} if _p0['price'] is not None else None)}
        PRODUCTS[_mid] = [p['shop_domain'] for p in _ps]
    SHOP_STYLE = {_k: {'name': _v['name'], 'color': _v['color'], 'button': _v['button'], 'hover': _v['hover'], 'logo': _v['logo'], 'line': _v['line']}
                  for _k, _v in SH.SHOPS.items()}
    for _k, _v in SHOP_STYLE.items(): assert SH.contrast_white(_v['button']) >= 3, 'white on %s button below 3:1' % _k
except ImportError:
    SHOP_STYLE = {}
print('mascot products', len(PRODUCTS))
if os.environ.get('MASCODEX_TEST_DROP_INVALID'): recs = [e for e in recs if not M.validate(e)]  # tests only (the real build gets rows already checked by gate9)
bad = [(e['legacy_id'], M.validate(e)) for e in recs if M.validate(e)]
assert not bad, 'schema %s: %d invalid entries, e.g. %s' % (SV, len(bad), bad[:3])
N = len(recs)
NUM = [int(e['id'][9:]) for e in recs]
assert len(set(NUM)) == N, 'two entries with the same MASCODEX id'
MAXN = max(NUM)
def u32(path, values):
    a = array.array('I', values); assert a.itemsize == 4
    if sys.byteorder != 'little': a.byteswap()
    open(P + path, 'wb').write(a.tobytes())
LAY = {'e_chunks': 4096, 'n_parts': 64, 'p_parts': 16, 'all_parts': 8, 'all_block': 65536, 's_shards': 2048, 'ix_shards': 256, 'sr_shards': 256}
# 02/01/2027 (10 ms CPU, free plan): cards are stored in LIST order = (type, collection, series, catalogue position), so that every list
# (type, collection, series, whole catalogue) is a contiguous range: a page of 100 reads 1 or 2 chunk files, never dozens.
# 1. data/e/<k>.ndjson: storage index s -> chunk k = s // CH, line s % CH (CH = ceil(N / 4096), fixed number of files)
#    data/n/<p>.bin: MASCODEX number -> storage index (Uint32, 0xFFFFFFFF = none), numbers [p*NP, (p+1)*NP)
#    data/p/<p>.bin: storage index -> catalogue position (old numeric /api ids), PP per part
TORD = {t: i for i, t in enumerate(M.TYPES)}
def _sk(n):
    e = recs[n]
    return (TORD.get(e['type'], 99), e['collection']['name'].lower(), e['collection']['name'], flat(norm((e['series'] or '').strip())), n)
ORDER = sorted(range(N), key=_sk)
SIDX = [0] * N
for si, n in enumerate(ORDER): SIDX[n] = si
CH = -(-N // LAY['e_chunks'])
os.makedirs(P + 'data/e')
for k in range(LAY['e_chunks']):
    with open(P + 'data/e/%d.ndjson' % k, 'w', encoding='utf-8') as f:
        for n in ORDER[k * CH:(k + 1) * CH]: f.write(json.dumps(recs[n], ensure_ascii=False, separators=(',', ':')) + '\n')
NP = -(-(MAXN + 1) // LAY['n_parts'])
nmap = [0xFFFFFFFF] * (NP * LAY['n_parts'])
for n in range(N): nmap[NUM[n]] = SIDX[n]
os.makedirs(P + 'data/n')
for k in range(LAY['n_parts']): u32('data/n/%d.bin' % k, nmap[k * NP:(k + 1) * NP])
del nmap
PP = -(-N // LAY['p_parts'])
os.makedirs(P + 'data/p')
for k in range(LAY['p_parts']): u32('data/p/%d.bin' % k, ORDER[k * PP:(k + 1) * PP])
LAY.update(e_chunk=CH, n_part=NP, p_part=PP)
# 2. catalogue order (position -> number), also the old numeric ids of /api (position + 1): data/all/<p>.bin, Uint32 LE,
#    blocks of 65536 positions round robin over 8 files
os.makedirs(P + 'data/all')
AP, AB = LAY['all_parts'], LAY['all_block']
parts = [[] for _ in range(AP)]
for b in range(0, N, AB): parts[(b // AB) % AP].extend(NUM[b:b + AB])
for k in range(AP): u32('data/all/%d.bin' % k, parts[k])
# 3. legacy mx_ id -> number: data/ix/<2 hex>.tsv, lines "<12 hex[-n]>\t<number>"
os.makedirs(P + 'data/ix')
ix = collections.defaultdict(list)
for e in recs: ix[e['legacy_id'][3:5]].append('%s\t%s' % (e['legacy_id'][3:], e['id'][9:].lstrip('0')))
for k in ('%02x' % i for i in range(256)): open(P + 'data/ix/%s.tsv' % k, 'w').write('\n' + '\n'.join(ix.get(k, [])) + '\n')
# 4. collections: contiguous storage ranges; data/cidx.json {slug: [first storage index, count]}
byc = collections.defaultdict(list)
for n, e in enumerate(recs): byc[e['collection']['name']].append(n)
srcs = {}
for r in list(csv.reader(open(R + 'mascot_catalogue/Collection_sources.csv', encoding='utf-8-sig', newline=''), delimiter=';'))[1:]:
    srcs[r[0]] = r[5]
PG = 100
cols, slugs, ctype, cidx = [], set(), {}, {}
for c, lst in sorted(byc.items(), key=lambda x: x[0].lower()):
    sl = recs[lst[0]]['collection']['slug']; assert sl not in slugs, sl; slugs.add(sl)
    fam = collections.Counter(recs[n]['extra'].get('family', '') for n in lst).most_common(1)[0][0]
    ctype[sl] = recs[lst[0]]['type']
    pages = (len(lst) + PG - 1) // PG
    cols.append({'slug': sl, 'name': c, 'type': ctype[sl], 'entries': len(lst), 'pages': pages, 'family': fam, 'source': srcs.get(c, ''),
                 'url': SITE + 'v1/collections/' + sl})
    ss = sorted(SIDX[n] for n in lst)
    assert ss[-1] - ss[0] + 1 == len(ss), 'collection not contiguous: ' + c
    cidx[sl] = [ss[0], len(ss)]
dump('data/cidx.json', cidx)
# 4b. 02/01/2027 owner: collection pages sorted by name or by number (card number "set-NNN" for card collections, else the Mascodex id).
#     Two compact lists in collection order (same offset per collection in both): data/ln/<k>.tsv (name A-Z) and data/lu/<k>.tsv (number),
#     rows "<number>\t<name>\t<image url>", L_PARTS files of L_ROWS rows (fixed number of files). A page of 100 reads 1 or 2 files.
_CARDNO = re.compile(r'^([^\s\u00b7]+?)-(\d+)([a-z]?)(?:\s|$)')
def _numkey(n):
    e = recs[n]
    if e['type'] == 'card':
        m = _CARDNO.match(e['series'] or '')
        if m: return (0, m.group(1).lower(), int(m.group(2)), m.group(3), NUM[n])
    return (1, '', NUM[n], '', NUM[n])
def _namekey(n): return (norm(recs[n]['name']).strip(), NUM[n])
LN, LU, LOFF = [], [], {}
for c in cols:
    lst = byc[c['name']]; LOFF[c['slug']] = len(LN)
    LN.extend(sorted(lst, key=_namekey)); LU.extend(sorted(lst, key=_numkey))
LAY['l_parts'] = 512; LAY['l_rows'] = -(-N // LAY['l_parts'])
for d, L in (('ln', LN), ('lu', LU)):
    os.makedirs(P + 'data/' + d)
    for k in range(LAY['l_parts']):
        with open(P + 'data/%s/%d.tsv' % (d, k), 'w', encoding='utf-8') as f:
            for n in L[k * LAY['l_rows']:(k + 1) * LAY['l_rows']]: f.write('%d\t%s\t%s\n' % (NUM[n], flat(recs[n]['name']), flat(recs[n]['image']['url'])))
del LN, LU
# small TSV read by the Worker instead of parsing collections.json (cold isolates, 10 ms CPU): slug, name, type, entries, pages, source, first, count
open(P + 'data/cm.tsv', 'w', encoding='utf-8').write(''.join('\t'.join([c['slug'], flat(c['name']), c['type'], str(c['entries']), str(c['pages']), flat(c['source'] or ''), str(cidx[c['slug']][0]), str(cidx[c['slug']][1]), str(LOFF[c['slug']])]) + '\n' for c in cols))
TYPES = collections.Counter(e['type'] for e in recs)
dump('data/collections.json', {'schema_version': SV, 'total_entries': N, 'total_collections': len(cols), 'version': REL['version'], 'release': REL,
                               'types': dict(TYPES), 'collections': cols})
# 5. types: contiguous storage ranges (layout.json types {type: [first, count]})
TRANGE = {}
for si, n in enumerate(ORDER):
    t = recs[n]['type']
    if t not in TRANGE: TRANGE[t] = [si, 0]
    TRANGE[t][1] += 1
LAY['types'] = TRANGE
# 6. series: data/sr/<fnv>.tsv, lines "<slug US norm(series)>\t<first storage index>,<count>" (contiguous)
def flat(s): return s.replace('\t', ' ').replace('\n', ' ').replace('\r', ' ')
sr = collections.defaultdict(lambda: collections.defaultdict(list))
for n, e in enumerate(recs):
    if e['series']:
        key = e['collection']['slug'] + '\x1f' + flat(norm(e['series'].strip()))
        sr[fnv(key)][key].append(SIDX[n])
os.makedirs(P + 'data/sr')
for k in ('%02x' % i for i in range(256)):
    _o = []
    for kk, v in sr.get(k, {}).items():
        v.sort(); assert v[-1] - v[0] + 1 == len(v), 'series not contiguous: ' + kk
        _o.append('%s\t%d,%d\n' % (kk, v[0], len(v)))  # first storage index, count
    open(P + 'data/sr/%s.tsv' % k, 'w', encoding='utf-8').write('\n' + ''.join(_o))
del sr
# 7. search: words of the name, key = first 3 letters (first 2 characters outside a-z0-9), one more letter for the busy prefixes (layout.json hot); data/s/<fnv10(key)>.tsv
#    rows "<key>\t<norm name>\t<number>\t<position>\t<name>\t<collection slug>\t<image url>\t<image format>"
def base_key(t): return t[:3] if re.fullmatch(r'[a-z0-9]+', t[:3]) else t[:2]
def fnv10(s):
    h = 0x811c9dc5
    for b in s.encode('utf-8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h % LAY['s_shards']
words = []
for n, d in enumerate(recs): words.append({t for t in re.findall(r'\w+', norm(d['name'])) if len(t) >= 2})
# busy prefixes get one more letter, again while they stay busy (hot list read by the Worker)
HOTS, level = set(), {}
cur = collections.Counter(base_key(t) for ws in words for t in ws)
while True:
    busy = {k for k, v in cur.items() if v > 4000}
    if not busy: break
    HOTS |= busy
    nxt = collections.Counter()
    for ws in words:
        for t in ws:
            k = base_key(t)
            while k in HOTS and len(t) > len(k): k = t[:len(k) + 1]
            if k not in HOTS or len(t) <= len(k): nxt[k] += 1
    cur = collections.Counter({k: v for k, v in nxt.items() if k not in HOTS})
    if len(HOTS) > 20000: break
HOT = sorted(HOTS)
# very common short words (e.g. "the"): not indexed alone, the Worker searches with another word of the query
_res = collections.Counter()
for ws in words:
    for t in ws:
        k = base_key(t)
        while k in HOTS and len(t) > len(k): k = t[:len(k) + 1]
        if k in HOTS: _res[t] += 1
STOP = []  # 02/01: no stop word any more, the busy keys are capped below (first 1,000 rows in catalogue order)
STOPS = set(STOP)
def skey(t):
    k = base_key(t)
    while k in HOTS and len(t) > len(k): k = t[:len(k) + 1]
    return k
os.makedirs(P + 'data/s')
# per key: a NAMES block (lines "<normalised name>\t<collection slug>") then a DATA block (same order, rows
# "<number>\t<position>\t<name>\t<collection slug>\t<image url>\t<image format>"); first line of each shard = JSON {key: [offset, names bytes, data bytes]}
# (offsets from the start of the second line): the Worker decodes only the small names block, then only the data rows it returns (10 ms CPU budget)
sh = [collections.defaultdict(list) for _ in range(LAY['s_shards'])]
for n, d in enumerate(recs):
    nb = (flat(norm(d['name'])) + '\t' + d['collection']['slug'] + '\n').encode('utf-8')
    rb = ('%d\t%d\t%s\t%s\t%s\t%s\n' % (NUM[n], n, flat(d['name']), d['collection']['slug'], flat(d['image']['url']), d['image']['format'] or '')).encode('utf-8')
    for k in {skey(t) for t in words[n] if t not in STOPS}: sh[fnv10(k)][k].append((nb, rb))
del words
SBIG = KBIG = 0
for i in range(LAY['s_shards']):
    head, body, off = {}, [], 0
    for k in sorted(sh[i]):
        rows = sh[i][k][:1000] if k in HOTS else sh[i][k]  # busy keys: first 1,000 rows (10 ms CPU budget)
        nbl = b''.join(x[0] for x in rows); dbl = b''.join(x[1] for x in rows)
        head[k] = [off, len(nbl), len(dbl)]; body += [nbl, dbl]; off += len(nbl) + len(dbl); KBIG = max(KBIG, len(nbl))
    hb = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    open(P + 'data/s/%d.tsv' % i, 'wb').write(hb + b'\n' + b''.join(body))
    SBIG = max(SBIG, len(hb) + 1 + off)
    sh[i] = None
dump('data/layout.json', dict(LAY, hot=HOT, stop=STOP, max_number=MAXN, entries=N))
shutil.copy(R + 'schema/entry.v2.json' if os.path.exists(R + 'schema/entry.v2.json') else W + 'entry.v2.json', P + 'data/schema.json')
# min card check (02/01 owner): name, image, id, format; cards without format are counted
NOFMT = collections.Counter(e['collection']['name'] for e in recs if not e['image']['format'])
json.dump({'entries': N, 'max_number': MAXN, 'no_format': sum(NOFMT.values()), 'no_format_by_collection': NOFMT.most_common(),
           'fallback_description': sum(1 for e in recs if e['description'].endswith('Image, source and license on Mascodex.')),
           'biggest_search_shard': SBIG, 'biggest_search_key_bytes': KBIG}, open(W + 'build_stats.json', 'w'), ensure_ascii=False, indent=1)

# gallery: asset paths and site links
GH_URL = 'https://github.com/bloochoo/mascodex'
OG = ('<meta property="og:type" content="website"><meta property="og:site_name" content="Mascodex"><meta property="og:image" content="%sassets/brand/social-card.png">'
      '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">'
      '<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/assets/brand/mascodex-icon.svg">'
      '<link rel="apple-touch-icon" href="/assets/brand/icon-180.png"><meta name="theme-color" content="#12594C">') % SITE
g = open(R + 'mascot_catalogue/Mascot_gallery.html', encoding='utf-8').read()
g = g.replace('../assets/', '/assets/').replace('href="%ssuggest/" target="_blank" rel="noopener"' % SITE, 'href="/suggest/"')
g = g.replace('href="%sdocs/' % SITE, 'href="/docs/').replace('<a href="%s" class="brand">' % SITE, '<a href="/" class="brand">')
g = g.replace('<link rel="icon" href="/assets/brand/favicon.ico">', '')
g = g.replace('<title>', '<meta name="description" content="Mascodex: an open index of %s mascots and characters in %d collections. Search, filter and view images from their original sites.">'
              '<meta property="og:title" content="Mascodex: an open index of mascots and characters"><meta property="og:url" content="%s">%s<link rel="canonical" href="%s"><title>'
              % ('{:,}'.format(N), len(cols), SITE, OG, SITE), 1)
g = g.replace("'Open this file in a recent version of Chrome, Safari or Firefox.'", "'Please use a recent version of Chrome, Safari or Firefox.'")
OLDV = "if(im)viewer(im.src,n,[group,fr&&fr!==n?fr:'',t].filter(Boolean).join(' · '),src)"
assert OLDV in g, 'gallery click hook not found'
g = g.replace(OLDV, "location.href='/go?c='+encodeURIComponent(group)+'&n='+encodeURIComponent(n)")
OLDN = "const none=()=>f.replaceChildren(link('View source',src));"
assert OLDN in g, 'gallery fail hook not found'
g = g.replace(OLDN, "const none=()=>a.remove();")  # online: a card whose image does not display hides itself
# 02/01 : la page dépassait 25 Mo (limite Cloudflare) à cause de la table « back » (illustrations de secours) : sortie en 4 fichiers chargés après la page
_bi = g.find(',back=') + 6; _bj = g.find(';let data=', _bi)
if _bi > 5 and _bj > _bi:
    _back = json.loads(g[_bi:_bj]); _ks = list(_back); os.makedirs(P + 'data/back', exist_ok=True)
    for _k in range(4):
        json.dump({x: _back[x] for x in _ks[_k::4]}, open(P + 'data/back/%d.json' % _k, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    g = g[:_bi] + '{}' + ";Promise.all([0,1,2,3].map(k=>fetch('/data/back/'+k+'.json').then(r=>r.json()))).then(a=>a.forEach(o=>Object.assign(back,o))).catch(()=>{})" + g[_bj:]
# 02/01 : la liste des fiches (gzip en base64 dans la page) dépasse à elle seule 25 Mo : en ligne, elle est servie à part en binaire (2 morceaux)
_gi = g.find("let data=decode(atob('")
if _gi >= 0:
    import base64
    _gs = _gi + len("let data=decode(atob('"); _ge = g.find("'", _gs)
    _raw = base64.b64decode(g[_gs:_ge]); os.makedirs(P + 'data/gal', exist_ok=True)
    _h = (len(_raw) + 1) // 2
    open(P + 'data/gal/0.bin', 'wb').write(_raw[:_h]); open(P + 'data/gal/1.bin', 'wb').write(_raw[_h:])
    g = g[:_gi] + "let data=new Uint8Array(await new Blob(await Promise.all(['/data/gal/0.bin','/data/gal/1.bin'].map(u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.arrayBuffer()})))).arrayBuffer())" + g[_ge + 3:]
g = re.sub(r'<span>V\d+ · \d{4}-\d\d-\d\d</span></nav>', '</nav>', g)  # 02/01/2027 owner: old static label removed, only the release badge shows
# 02/01/2027 owner: on the gallery cards the collection label, the "Show · <collection>" line and the name are real links (crawlable <a href>)
_G1 = "a.append(f,heart,node('small',group+(pics[i]?' · embedded':'')),node('b',n),node('em',"
assert _G1 in g, 'gallery card hook not found'
g = g.replace(_G1, "let _cs=node('small',''),_ca=node('a',group);_ca.href=mxC(group);_ca.className='mxl';_cs.append(_ca);if(pics[i])_cs.append(' · embedded');"
  "let _nb=node('b',''),_na=node('a',n);_na.href='/go?c='+encodeURIComponent(group)+'&n='+encodeURIComponent(n);_na.className='mxl';_nb.append(_na);a.append(f,heart,_cs,_nb,node('em',", 1)
_G2 = "if(brands[i])a.append(node('div','Show · '+brands[i]));"
assert _G2 in g, 'gallery show hook not found'
g = g.replace(_G2, "if(brands[i]){let _d=node('div','Show · ');if(groups.has(brands[i])){let _b=node('a',brands[i]);_b.href=mxC(brands[i]);_b.className='mxl';_d.append(_b)}else _d.append(brands[i]);a.append(_d)}", 1)
_G3 = "function card(row){"
assert g.count(_G3) == 1, 'gallery card() not found'
g = g.replace(_G3, "const mxC=s=>'/c/'+String(s).toLowerCase().normalize('NFKD').replace(/\\p{M}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');" + _G3, 1)
g = g.replace('</head>', '<style>#cards article a.mxl{color:inherit;text-decoration:none}#cards article a.mxl:hover{text-decoration:underline;text-underline-offset:3px}#cards article a.mxl:focus-visible{outline:3px solid #d42a30;outline-offset:2px;border-radius:3px}</style></head>', 1)
_GN = '<nav class="links"><a href="/docs/api/">API</a><a href="/docs/mcp/">MCP</a>'
if _GN in g: g = g.replace(_GN, _GN + '<a href="/pricing">Pricing</a><a href="/account">Account</a>', 1)  # 02/01/2027 paid API
else: print('warning: gallery nav not found, Pricing/Account links not added')
_bo = g.find('<header'); assert _bo > 0, 'gallery <header> not found'
g = g[:_bo] + REL_BADGE + NOCTX + g[_bo:]
assert len(g.encode('utf-8')) < 24 * 2**20, 'index.html trop gros : %d' % len(g.encode('utf-8'))
open(P + 'index.html', 'w', encoding='utf-8').write(g)

GH_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>'
STYLE = """<style>@font-face{font-family:Fredoka;font-weight:500;font-display:swap;src:url(/assets/brand/fredoka-medium.woff2) format("woff2")}
@font-face{font-family:Fredoka;font-weight:600;font-display:swap;src:url(/assets/brand/fredoka-semibold.woff2) format("woff2")}
*{box-sizing:border-box}body{margin:0 auto;max-width:920px;padding:20px 5%;font:16px/1.6 system-ui,sans-serif;color:#162f32;background:#f7f6f1}
a{color:#106656}h1,h2,h3{font-family:Fredoka,system-ui,sans-serif;font-weight:600;letter-spacing:-.01em;line-height:1.2}h1{font-size:clamp(30px,4.5vw,44px);margin:.5em 0 .3em}
h2{font-size:26px;margin:1.6em 0 .4em}h3{font-size:20px;margin:1.4em 0 .3em}
header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px 18px;padding-bottom:12px;border-bottom:1px solid #dfe4dc}
header img{height:42px;width:auto;display:block}header nav{display:flex;flex-wrap:wrap;gap:6px 16px;font-family:Fredoka,system-ui,sans-serif;font-weight:500}
header nav a,footer a{text-decoration:none}header nav a:hover,footer a:hover{text-decoration:underline}.gh{display:inline-flex;align-items:center;gap:5px}
label{display:block;font-weight:600;margin:14px 0 4px}input,select,textarea{width:100%;border:1px solid #bfd0ca;border-radius:8px;background:#fff;padding:11px;font:inherit;color:inherit}
textarea{min-height:140px}button{margin-top:18px;background:#12594c;color:#fff;border:0;border-radius:9px;padding:13px 22px;font:600 16px Fredoka,system-ui,sans-serif;cursor:pointer}
button:disabled{opacity:.5}.hp{position:absolute;left:-5000px}#msg{margin-top:16px;font-weight:600}
code{background:#e7ece6;border-radius:5px;padding:1px 5px;font-size:.92em}pre{background:#1f2a2c;color:#eef3ef;border-radius:10px;padding:14px;overflow:auto;line-height:1.45}pre code{background:none;padding:0;color:inherit}
table{width:100%;border-collapse:collapse;display:block;overflow:auto}td,th{text-align:left;padding:7px 9px;border-bottom:1px solid #dcdcd5;vertical-align:top}th{font-family:Fredoka,system-ui,sans-serif;font-weight:600}
.pill{display:inline-block;background:#12594c;color:#fff!important;border-radius:9px;padding:9px 15px;margin:4px 8px 4px 0;text-decoration:none;font-family:Fredoka,system-ui,sans-serif;font-weight:600}
.cta{margin:28px 0;padding:16px 18px;border-radius:12px;background:#fff7ef;border:1px solid #f0c9a8}.cta a.pill{background:#d42a30}
footer{margin:44px 0 20px;padding-top:16px;border-top:1px solid #dfe4dc;font-size:14px;color:#59696c;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}</style>"""
SPONSORS = [('SPOTSOUND.FR', 'https://www.spotsound.fr/en/'), ('SPOTSOUND.CO.UK', 'https://www.spotsound.co.uk/'), ('SPOTSOUND.CA', 'https://www.spotsound.ca/en/'),
            ('RedBrokoly.com', 'https://www.redbrokoly.com/en/'), ('BiggyMonkey.com', 'https://www.biggymonkey.com/en/'), ('Masticot.com', 'https://www.masticot.com/en/')]
NAV = REL_BADGE + NOCTX + ('<header><a href="/"><img src="/assets/brand/mascodex-logo.svg" alt="Mascodex" width="190" height="42"></a><nav><a href="/">Gallery</a><a href="/collections">Collections</a><a href="/api/">Live API</a>'
       '<a href="/docs/api/">API docs</a><a href="/docs/mcp/">MCP docs</a><a href="/pricing">Pricing</a><a href="/account">Account</a><a href="/suggest/">Suggest a source</a><a class="gh" href="%s">%sGitHub</a></nav></header>') % (GH_URL, GH_SVG)
FOOT = ('<div class="cta"><b>Need a mascot costume? Made to order, delivered worldwide.</b> Your own original mascot, designed from your brand, logo or sketch. '
        '<a class="pill" href="https://www.redbrokoly.com/en/form/devisredbrokoly-g1.html?utm_source=mascodex&utm_medium=site&utm_campaign=sponsor" rel="sponsored noopener">Get a free quote</a></div>'
        '<footer><a class="gh" href="%s">%sMascodex on GitHub</a><span>Sponsors: %s</span></footer>') % (
        GH_URL, GH_SVG, ' · '.join('<a href="%s?utm_source=mascodex&utm_medium=site&utm_campaign=sponsor" rel="sponsored noopener">%s</a>' % (u, n) for n, u in SPONSORS))
def page(path, title, desc, body):
    d = P + path.strip('/'); os.makedirs(d, exist_ok=True)
    url = SITE + path.strip('/') + '/'
    open(d + '/index.html', 'w', encoding='utf-8').write(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>%s</title>'
        '<meta name="description" content="%s"><meta property="og:title" content="%s"><meta property="og:url" content="%s">%s<link rel="canonical" href="%s">'
        % (html.escape(title), html.escape(desc), html.escape(title), url, OG, url) + STYLE + NAV + body + FOOT + '</html>')

page('suggest/', 'Suggest a source · Mascodex', 'Suggest a collection, website or GitHub repository of mascots and characters for Mascodex.', """
<h1>Suggest a collection, website or GitHub repo</h1>
<p>Know a set of mascots or characters that Mascodex should index? Send us the link. We review every suggestion; open data (GitHub repositories, APIs, wikis with clear licenses) is the easiest to add.</p>
<form id="f" novalidate>
<label for="name">Your name</label><input id="name" name="name" required maxlength="100" autocomplete="name">
<label for="email">Email (optional, only to reply to you)</label><input id="email" name="email" type="email" maxlength="200" autocomplete="email">
<label for="type">Type</label><select id="type" name="type"><option value="collection">Collection</option><option value="website">Website</option><option value="GitHub repo">GitHub repo</option></select>
<label for="url">URL</label><input id="url" name="url" type="url" required maxlength="500" placeholder="https://">
<label for="message">Message (optional)</label><textarea id="message" name="message" maxlength="2000"></textarea>
<div class="hp" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
<button id="send" type="submit">Send suggestion</button><div id="msg" role="status"></div></form>
<script>
const t0=Date.now(),f=document.getElementById('f'),m=document.getElementById('msg'),b=document.getElementById('send');
f.onsubmit=async e=>{e.preventDefault();m.textContent='';
 const d=Object.fromEntries(new FormData(f).entries());d.t=t0;
 if(!d.name.trim()||!/^https?:\\/\\/\\S{3,}$/i.test(d.url.trim())){m.style.color='#9c3447';m.textContent='Please give your name and a valid URL (https://…).';return}
 b.disabled=true;
 try{const r=await fetch('/api/suggest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}),j=await r.json();
  if(j.ok){f.reset();m.style.color='#12594c';m.textContent='Thank you! Your suggestion has been sent.'}else{m.style.color='#9c3447';m.textContent=j.error||'Sorry, the suggestion could not be sent. Please try again later.'}}
 catch(err){m.style.color='#9c3447';m.textContent='Network error, please try again.'}b.disabled=false};
</script>""")

ex = recs[0]
page('api/', 'Live API · Mascodex', 'One entry point for the whole Mascodex catalogue: free read-only REST API (/v1) and MCP server (/mcp), same data, same schema.', """
<h1>Mascodex Live API</h1>
<p><a class="pill" href="/docs/api/">API documentation</a><a class="pill" href="/docs/mcp/">MCP documentation</a><a class="pill" href="/v1/schema">Entry schema</a><a class="pill" href="https://github.com/bloochoo/mascodex">GitHub</a></p>
<p>One entry point for the whole catalogue: <code>%s</code>. REST under <code>/v1</code>, MCP at <code>/mcp</code>, same data, same entry schema (<code>%s</code>). %s entries in %d collections. CORS enabled, responses cached for an hour. Access with prepaid credits: <b>€5 for 2,000 requests</b> (<a href="/pricing">pricing</a>, <a href="/account">account and API keys</a>); during the launch the API still answers without a key. The full data is also on <a href="https://github.com/bloochoo/mascodex">GitHub</a> as CSV.</p>
<table><tr><th>Endpoint</th><th>Returns</th></tr>
<tr><td><a href="/v1"><code>GET /v1</code></a></td><td>Index: endpoints, totals, types, schema version</td></tr>
<tr><td><a href="/v1/search?q=pikachu"><code>GET /v1/search?q=pikachu&amp;page=1</code></a></td><td>Search names (2+ characters) or ids, 50 compact cards per page, exact matches first. Optional <code>collection</code>, <code>type</code></td></tr>
<tr><td><a href="/v1/entries/%s"><code>GET /v1/entries/{id}</code></a></td><td>One card by its Mascodex id (<code>MASCODEX_0000001</code>; old <code>mx_</code> ids accepted)</td></tr>
<tr><td><a href="/v1/entries?type=toy"><code>GET /v1/entries?collection=&amp;series=&amp;type=&amp;page=</code></a></td><td>Browse and filter the whole catalogue, 100 per page (<code>series</code> needs <code>collection</code>)</td></tr>
<tr><td><a href="/v1/collections"><code>GET /v1/collections</code></a></td><td>All collections: slug, name, type, entries, pages, source</td></tr>
<tr><td><a href="/v1/collections/pokemon?page=1"><code>GET /v1/collections/{slug}?page=1</code></a></td><td>Entries of one collection, 100 per page</td></tr>
<tr><td><a href="/v1/schema"><code>GET /v1/schema</code></a></td><td>JSON Schema of an entry</td></tr>
<tr><td><a href="/v1/quote?language=en-GB"><code>GET /v1/quote?language=en-GB</code></a></td><td>Free quote link for your own original mascot costume</td></tr></table>
<p>Send your personal key <code>mxk_...</code> in the header <code>X-Mascodex-Key</code> (or <code>Authorization: Bearer</code>, or <code>?key=</code>). One request = one data call or one MCP tool call. The first version of the API (<code>/api/...</code>) was removed on 2 January 2027 (HTTP 410).</p>
<h2>MCP server</h2><p>Same host, endpoint <code>%smcp</code> (Streamable HTTP), your personal key (header <code>X-Mascodex-Key</code>, <code>Authorization: Bearer</code> or <code>?key=</code>); during the launch the public key <code>ILOVEMASCOT</code> still works. The tools return the same objects as the REST API.</p>
<pre>claude mcp add --transport http mascodex %smcp --header "X-Mascodex-Key: mxk_your_key"</pre>
<p>Tools: search_characters, get_entry (alias get_character), list_entries, list_collections, get_collection, get_schema, suggest_source, get_mascot_quote_link. Setup for other clients: <a href="/docs/mcp/">MCP documentation</a>.</p>
<h2>Standard card (%s)</h2><p>The same card, fields in the same order, on the entry page <code>/e/{id}</code>, in the REST API and in the MCP answers. Every card has a unique id <code>MASCODEX_</code> + 7 digits, never changed or reused; the old <code>mx_</code> id is in <code>legacy_id</code>. Field by field: <a href="/docs/schema/">card schema</a>.</p><pre>%s</pre>
<p>Images link to their original site and keep the license of their source, except entries flagged <code>self_hosted</code>. Characters belong to their owners.</p>""" % (
    SITE, SV, '{:,}'.format(N), len(cols), ex['id'], SITE, SITE, SV, html.escape(json.dumps(ex, ensure_ascii=False, indent=1))))

# docs rendered from the repository (docs/API.md, docs/MCP.md)
import markdown
def md_page(src, path, title, desc):
    t = open(R + 'docs/' + src, encoding='utf-8').read()
    h = markdown.markdown(t, extensions=['tables', 'fenced_code', 'toc'])
    h = h.replace('href="MCP.md', 'href="/docs/mcp/').replace('href="API.md', 'href="/docs/api/').replace('href="SCHEMA.md', 'href="/docs/schema/').replace('href="../', 'href="%s/blob/main/' % GH_URL)
    # bare URLs become links (outside <pre> blocks and existing links)
    parts = re.split(r'(<pre>.*?</pre>|<a\b.*?</a>|<[^>]+>)', h, flags=re.S)
    for k in range(0, len(parts), 2):
        parts[k] = re.sub(r'https?://[^\s<>"\']+[^\s<>"\'.,;:)]', lambda m: '<a href="%s">%s</a>' % (m.group(0), m.group(0)), parts[k])
    h = ''.join(parts)
    page(path, title, desc, h)
md_page('API.md', 'docs/api/', 'API documentation · Mascodex', 'Mascodex REST API: endpoints, parameters, pagination, JSON examples, errors, CORS and keys.')
md_page('SCHEMA.md', 'docs/schema/', 'Card schema · Mascodex', 'The mascodex-entry/2 schema: one standard card for every Mascodex entry, on the entry pages, in the REST API and in the MCP server.')
md_page('MCP.md', 'docs/mcp/', 'MCP server documentation · Mascodex', 'Use Mascodex in Claude, ChatGPT, Cursor and VS Code with the remote MCP server.')
shutil.copy(R + 'assets/brand/favicon.ico', P + 'favicon.ico')
open(P + '404.html', 'w').write('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · Mascodex</title>' + STYLE + NAV + '<h1>Page not found</h1><p><a href="/">Back to the gallery</a></p>' + FOOT + '</html>')
EXTRA_CSS = ('<style>.bc{font-size:14px;margin:14px 0 4px;color:#59696c}.bc a{text-decoration:none}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:16px 0}'
  '.cd{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:inherit;border:1px solid #dfe4dc;border-radius:10px;padding:8px;background:#fff}.cd:hover{border-color:#12594C}'
  '.cd img{width:100%;height:150px;object-fit:contain}.cd small{color:#59696c}.cd a{text-decoration:none;color:inherit}.cd a.cdn:hover b,.cd a.cdc:hover small{text-decoration:underline;text-underline-offset:3px}.cd a.cdc small{color:#106656}.cd a:focus-visible{outline:3px solid #d42a30;outline-offset:2px;border-radius:4px}'
  '.chip{display:inline-block;padding:2px 10px;border:1px solid #dfe4dc;border-radius:99px;margin:2px 0;text-decoration:none;font-size:14px}'
  '.pg{display:flex;gap:16px;align-items:center;justify-content:center;margin:20px 0}.ent{display:grid;grid-template-columns:minmax(200px,360px) 1fr;gap:24px;margin-top:12px}'
  '.ent .pic img{width:100%;max-height:420px;object-fit:contain}.ent th{text-align:left;padding:4px 12px 4px 0;vertical-align:top;color:#59696c}.ent td{padding:4px 0;word-break:break-word}'
  '.sf{display:flex;gap:8px;margin:12px 0}.sf input{flex:1;padding:8px;font-size:16px}@media(max-width:700px){.ent{grid-template-columns:1fr}}'
  # 02/01/2027 entry page refinement: image on a soft checkerboard, chips, ID badge, clean table, same-collection carousel
  '.ent{align-items:start}.ent .pic{display:flex;align-items:center;justify-content:center;min-height:280px;padding:18px;border:1px solid #dfe4dc;border-radius:16px;'
  'background:#fff;background-image:conic-gradient(#f2f1ea 25%,#fff 0 50%,#f2f1ea 0 75%,#fff 0);background-size:22px 22px}'
  '.ent .pic img{max-height:440px;width:auto;max-width:100%;object-fit:contain}.ent h1{margin:.1em 0 .35em;overflow-wrap:anywhere}.chips .cc{background:#12594c;color:#fff;border-color:#12594c}'
  '.idb{display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;margin:.5em 0;padding:4px 12px;border-radius:99px;background:#e7ece6;font-size:14px}'
  '.idb span{color:#59696c}.idb code{background:none;padding:0;font-weight:700;color:#12594c}.desc{color:#2b4447}'
  'table.dt{display:table;width:100%;margin-top:10px;font-size:15px}table.dt th{width:120px;white-space:nowrap;font-weight:600}table.dt td{word-break:break-word}'
  '.iu a{word-break:break-all}button.cp{margin:0 0 0 6px;padding:2px 9px;border-radius:6px;font:600 12px system-ui,sans-serif;vertical-align:middle}'
  '.same{margin:34px 0 10px}.same .sh{display:flex;align-items:center;justify-content:space-between;gap:10px}.same h2{margin:0}'
  'button.ra{margin:0 0 0 6px;padding:0;width:38px;height:38px;border-radius:50%;font-size:22px;line-height:38px}'
  '.track{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:12px 2px 14px;scrollbar-width:thin}'
  '.track .cd{flex:0 0 160px;scroll-snap-align:start}.track .more{justify-content:center;align-items:center;text-align:center;background:#f0f4ef}'
  '.track:focus-visible,.cd:focus-visible,button:focus-visible{outline:3px solid #d42a30;outline-offset:2px}'
  '@media(hover:none){.rb{display:none}}@media(max-width:700px){.ent .pic{min-height:200px}table.dt th{width:auto}}'
  # 02/01/2027 owner: buy block for cards that became a mascot costume (colours = the shop's buy button, white text, 3:1+ at 20px bold)
  '.mp{margin:14px 0 16px;padding:16px 18px 14px;border:2px solid var(--mpc);border-radius:16px;background:#fff;box-shadow:0 6px 22px rgba(22,47,50,.10)}'
  '.mpt{display:flex;align-items:center;justify-content:space-between;gap:10px}.mpt img{height:36px;width:auto;display:block}'
  '.mpk{font:600 12px/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#fff;background:var(--mpb);padding:6px 9px;border-radius:99px}'
  '.mp h2{font-size:22px;margin:12px 0 4px}.mp p{margin:0 0 12px;color:#2b4447}'
  'a.mpb{display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;padding:12px 22px;border-radius:12px;background:var(--mpb);color:#fff;'
  'font:600 20px/1.2 Fredoka,system-ui,sans-serif;text-decoration:none;text-align:center;box-shadow:0 4px 0 var(--mph);transition:background .15s,transform .1s}'
  'a.mpb:hover{background:var(--mph)}a.mpb:active{transform:translateY(2px);box-shadow:0 2px 0 var(--mph)}a.mpb:focus-visible{outline:3px solid #162f32;outline-offset:3px}'
  '.mps{margin:10px 0 0!important;font-size:14px;color:#59696c!important}.mps b{color:#162f32;font-size:16px}'
  '.mp2{margin:18px 0 0}a.mpb2{display:inline-flex;min-height:48px;font-size:17px;padding:10px 18px}'
  '@media(max-width:700px){.mp{padding:14px}.mp h2{font-size:20px}a.mpb2{display:flex;width:100%}.hasmp .pic{min-height:0;padding:10px}.hasmp .pic img{max-height:190px}.hasmp h1{font-size:30px;margin:.2em 0}.hasmp .mp h2{font-size:18px;margin-top:8px}}'
  # collection tools: search in this collection + sort (GET form, no JS)
  '.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
  '.cf{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0 6px}.cf input{flex:1 1 240px;width:auto;min-height:44px;padding:9px 12px}'
  '.cf select{width:auto;flex:0 1 190px;min-height:44px;padding:9px 10px}.cf button{margin:0;min-height:44px;padding:9px 18px}'
  '.cfr{padding:9px 6px}.cfn{color:#59696c;font-size:15px;margin:4px 0}@media(max-width:700px){.cf select,.cf button{flex:1 1 40%}}</style>')
open(P + 'data/tpl.html', 'w', encoding='utf-8').write('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{{T}}</title>'
  '<meta name="description" content="{{D}}"><meta property="og:title" content="{{T}}"><meta property="og:description" content="{{D}}"><meta property="og:url" content="{{U}}">'
  + re.sub(r'(<meta property="og:image".*?og:image:height" content="630">)', r'<!--ogi-->\1<!--/ogi-->', OG) + '<link rel="canonical" href="{{U}}"><!--ld-->' + STYLE + EXTRA_CSS + NAV + '<main>{{B}}</main>' + FOOT + '</html>')
# sitemaps (02/01/2027): index + pages + every card /e/MASCODEX_... (50,000 URLs per file, only cards with a name, an image and an id)
SM = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
open(P + 'sitemap-pages.xml', 'w').write(SM + ''.join('<url><loc>%s%s</loc></url>' % (SITE, x) for x in ['', 'collections', 'api/', 'docs/api/', 'docs/mcp/', 'docs/schema/', 'suggest/', 'pricing'] + ['c/' + c['slug'] for c in cols] + ['t/' + t for t in TYPES]) + '</urlset>\n')
ok_cards = [e['url'] for e in sorted((e for e in recs if e['name'].strip() and e['image']['url']), key=lambda e: e['id'])]  # readable canonical URLs
SMF = ['sitemap-pages.xml']
for k in range(0, len(ok_cards), 50000):
    f = 'sitemap-e-%d.xml' % (k // 50000 + 1); SMF.append(f)
    open(P + f, 'w').write(SM + ''.join('<url><loc>%s</loc></url>' % html.escape(u) for u in ok_cards[k:k + 50000]) + '</urlset>\n')
open(P + 'sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join('<sitemap><loc>%s%s</loc></sitemap>' % (SITE, f) for f in SMF) + '</sitemapindex>\n')
AI_BOTS = ['GPTBot', 'CCBot', 'ClaudeBot', 'anthropic-ai', 'Claude-Web', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'meta-externalagent', 'FacebookBot',
           'Diffbot', 'ImagesiftBot', 'omgili', 'Amazonbot', 'cohere-ai', 'AI2Bot', 'Timpibot', 'img2dataset', 'PetalBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot',
           'DotBot', 'DataForSeoBot', 'BLEXBot', 'serpstatbot', 'HTTrack', 'Scrapy']
open(P + 'robots.txt', 'w').write(''.join('User-agent: %s\n' % b for b in AI_BOTS) + 'Disallow: /\n\n'
    'User-agent: *\nAllow: /\nDisallow: /api/search\nDisallow: /v1/search\nDisallow: /v1/entries\nDisallow: /data/\nDisallow: /go\nDisallow: /account\nSitemap: %ssitemap.xml\n' % SITE)
open(P + '_headers', 'w').write('/data/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=3600\n/assets/*\n  Cache-Control: public, max-age=86400\n')
open(W + 'src/shops.js', 'w').write('// written by build_worker.py (work/products/shops.py: real buy-button colours of the shops), do not edit\nexport const SHOP_STYLE = %s;\n' % json.dumps(SHOP_STYLE, ensure_ascii=False))
open(W + 'src/release.js', 'w').write('// written by build_worker.py at every publication (mxrelease.py), do not edit\nexport const RELEASE = %s;\n' % json.dumps(REL, ensure_ascii=False))
if mxrelease: mxrelease.finish(NUM, cols, TYPES, SV, P + 'data/schema.json')
n = sum(len(fs) for _, _, fs in os.walk(P))
big = max((os.path.getsize(os.path.join(d, f)), f) for d, _, fs in os.walk(P) for f in fs)
print('files', n, 'largest', big, 'collections', len(cols), 'entries', N, 'biggest search shard', SBIG)
