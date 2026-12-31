"""Mascodex card, schema "mascodex-entry/2" (02/01/2027; mascodex-entry/1 from 31/12/2026).
02/01/2027 owner: one standard card everywhere (page /e/, REST /v1, MCP), public id MASCODEX_0000001 (mxids.py),
old mx_ id kept as legacy_id, image.format, description, url and json_url.
ONE normaliser for every collection (catalogue CSV rows -> canonical entry), used by build_worker.py (API + MCP data)
and by the pre-publish gate (work/v9/gate9.py). The JSON Schema is schema/entry.v1.json in the repository; validate()
checks exactly the same rules (no jsonschema dependency)."""
import hashlib, re, unicodedata

SCHEMA_VERSION = 'mascodex-entry/2'
SITE = 'https://mascodex-api.shy-truth-5cb7.workers.dev/'
# standard card: same fields, same order everywhere. collection_slug and languages = mascodex-entry/1 names, kept for one version (deprecated)
FIELDS = ['id', 'legacy_id', 'name', 'names', 'collection', 'series', 'type', 'flags', 'image', 'source', 'description', 'added_in', 'url', 'json_url',
          'extra', 'collection_slug', 'languages', 'available_for_purchase']  # 02/01/2027: available_for_purchase (0/1) on every card
# 02/01/2027 optional, last field: the card became a real mascot costume sold by a Mascodex sponsor shop (registry work/products/)
OPTIONAL = ['purchase', 'mascot_product']  # in this order, both present together (cards generated into a shop product)
MP_FIELDS = ['shop', 'shop_domain', 'product_id', 'label', 'url', 'urls', 'price']
PURCHASE_FIELDS = ['shop', 'shop_domain', 'product_id', 'label', 'product_url', 'urls', 'price', 'currency', 'updated']
IMAGE_FORMATS = ['PNG', 'JPEG', 'GIF', 'WEBP', 'SVG', 'AVIF', 'BMP', 'TIFF', 'ICO']
NOT_IMAGE = ['MP4', 'WEBM', 'MOV', 'OGV', 'PDF', 'NOT_IMAGE']
MIME = {'PNG': 'image/png', 'JPEG': 'image/jpeg', 'GIF': 'image/gif', 'WEBP': 'image/webp', 'SVG': 'image/svg+xml', 'AVIF': 'image/avif',
        'BMP': 'image/bmp', 'TIFF': 'image/tiff', 'ICO': 'image/x-icon'}
import json as _json, os as _os, urllib.parse as _up
# formats read at build time from the Content-Type (work/ids/formats.py, HEAD requests, cache) for URLs without an extension
_FMT_CACHE = '/root/llm/gh_spotsound/work/ids/formats.json'
FORMATS = _json.load(open(_FMT_CACHE)) if _os.path.exists(_FMT_CACHE) else {}
_EXT = {'jpg': 'JPEG', 'jpeg': 'JPEG', 'tif': 'TIFF', 'tiff': 'TIFF', 'svg': 'SVG', 'mp4': 'MP4', 'webm': 'WEBM', 'mov': 'MOV', 'ogv': 'OGV', 'pdf': 'PDF'}
_RXE = re.compile(r'\.(png|jpe?g|gif|webp|svg|avif|bmp|tiff?|ico|mp4|webm|mov|ogv|pdf)(?::[a-z]+)?(?:/revision/.*)?$')
_RXE2 = re.compile(r'\.(png|jpe?g|gif|webp|svg|avif|bmp|tiff?|ico)(?=/)')
def image_format(u):
    """PNG, JPEG, WEBP... from the extension or the format=/fm= parameter, else the Content-Type cache, else None."""
    if not u: return None
    try: x = _up.urlsplit(u)
    except ValueError: return None
    q = _up.parse_qs(x.query)
    f = ((q.get('format') or q.get('fm') or [''])[0]).lower()
    p = _up.unquote(x.path).lower()
    m = _RXE.search(p) or _RXE2.search(p)
    e = f or (m.group(1) if m else '')
    if not e:
        last = p.rstrip('/').rsplit('/', 1)[-1]
        if last in ('png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'): e = last
    if e:
        return _EXT.get(e, e.upper())
    c = FORMATS.get(u) or ''
    if c in IMAGE_FORMATS or c in NOT_IMAGE: return c
    if c.startswith('OTHER:video/') or c.startswith('OTHER:audio/') or c == 'OTHER:text/html': return 'NOT_IMAGE'
    return None
TYPES = ['mascot', 'anime', 'cartoon', 'comic', 'game', 'card', 'toy', 'other']  # 02/01/2027: 'emoji' removed (owner: no emoji; DiceBear, Robohash, Game-icons are not emoji)
FLAGS = ['self_hosted', 'upscaled', 'photo', 'image_unreliable']
# 02/01/2027: image hosts known to fail in browsers (invalid https certificate, hotlink or bot block) -> flag image_unreliable
UNRELIABLE_HOSTS = {'animobil.info': 'invalid https certificate', 'www.animobil.info': 'invalid https certificate', 'pets.neopets.com': 'hotlink/bot block (HTTP 403)'}

def slug(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def page_slug(name, collection):
    """02/01/2027 SEO: readable part of the entry URL, '<name>-<collection>' in ASCII, at most 60 characters (same function in the Worker)."""
    a, b = slug(name or ''), slug(collection or '')
    s = (a + '-' + b) if a and b and a != b else (a or b)
    if len(s) > 60:
        s = s[:60]; i = s.rfind('-')
        s = s[:i] if i >= 30 else s
    return s.strip('-')

def page_url(name, collection, pid):
    ps = page_slug(name, collection)
    return SITE + 'e/' + (ps + '-' if ps else '') + pid

_T = [
    # 02/01/2027 owner: generated avatars and game icons are kept, they are not emoji
    ('cartoon', r'^(DiceBear|Robohash)$'),
    ('game', r'^Game-icons$'),
    ('card', r'(?i:\bcards?\b)|Magic · |Yu-Gi-Oh|Hearthstone|Lorcana|Triple Triad|Duelyst|Marvel Champions|Star Wars Unlimited|TCG'),
    ('toy', r'LEGO|Funko|Amiibo|Plush|GUND|Squishable|Aurora|Warmies|Palm Pals|Bellzi|Rainylune|Tokidoki|Gloomy Bear|Pusheen|LINE FRIENDS|Sanrio$|'
            r'Shopkins|Webkinz|Kidrobot|Wild Republic|Playmobil|Barbie|Monster High|Lalaloopsy|Sylvanian|Littlest Pet Shop|Tamagotchi'),
    ('mascot', r'[Mm]ascot|Yuru-chara|Hanyu|Gophers|Sanrio · Portraits'),
    ('comic', r'Comic|Superheroes|Tintin|Asterix|Smurfs|Peanuts|Mr\. Men|Marvel|\bDC\b'),
    ('anime', r'Anime|AniList|Naruto|One Piece|Dragon Ball|Bleach|My Hero Academia|JoJo|Jujutsu|Demon Slayer|Attack on Titan|Hunter x Hunter|'
              r'Fairy Tail|Sailor Moon|Doraemon|Shin-chan|Gundam|Touhou|Beyblade|Bakugan|Cookie Run|Digimon(?! · Cards)|Yo-kai'),
    ('cartoon', r'Disney|Simpsons|Futurama|SpongeBob|Adventure Time|Gumball|Looney|Scooby|Ben 10|Thomas|PAW Patrol|Peppa|Bluey|My Little Pony|'
                r'Care Bears|Moomin|Gravity Falls|Steven Universe|Rick and Morty|Bob’s Burgers|South Park|Family Guy|Hazbin|Avatar|Pixar|'
                r'DreamWorks|Miraculous|Winx|Barbapapa|Gabby|Sesame|Muppets|TV series|Transformers|TMNT|Rabbids|Hello Kitty'),
    ('game', r'Pokémon|Pokemon|Fortnite|League|LoL|Valorant|Overwatch|Genshin|Honkai|Zenless|Arknights|Blue Archive|Zelda|Mario|Kirby|Sonic|'
             r'Final Fantasy|FF |Kingdom Hearts|Monster Hunter|Palworld|Nexomon|Warframe|Counter-Strike|Wesnoth|Dungeons|Open5e|Guild Wars|'
             r'TFT|Animal Crossing|Splatoon|Pikmin|Dragon Quest|Hollow Knight|Cuphead|Undertale|Spyro|Crash|Pac-Man|Fire Emblem|'
             r'Five Nights|Shovel Knight|Plants vs|Clash|Brawl|Persona|Street Fighter|Tekken|Mortal Kombat|Mega Man|Smash|Italian Brainrot|Roblox|Angry Birds'),
]
_TC = [(t, re.compile(p)) for t, p in _T]
def kind(collection, family=''):
    for t, rx in _TC:
        if rx.search(collection): return t
    if family == 'Cards': return 'card'
    if family in ('Plush', 'Toys and figures'): return 'toy'
    if family == 'Japanese mascots': return 'mascot'
    return 'other'

def stable_id(r):
    """Stable across rebuilds: collection + name + series + source page (not the row position)."""
    h = hashlib.sha1('\x1f'.join([r[0], r[1], r[3], r[4]]).encode('utf-8')).hexdigest()
    return 'mx_' + h[:12]

def attribution(r):
    lic = r[15] or ''
    m = re.search(r'(Data from [^;·()]+(\([^)]*\))?)', lic + ' ' + r[3])
    if m: return m.group(1).strip()
    return 'Source: ' + (r[4] or r[17] or r[0])

KIND_NOUN = {'mascot': 'mascot', 'toy': 'figure', 'card': 'card'}
def _cut(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    if len(s) <= n: return s
    s = s[:n - 1]
    return (s[:s.rfind(' ')] if ' ' in s[n // 2:] else s).rstrip(' ,;:·-') + '…'
def clean_desc(s):
    """Source description: plain text, no markdown, no HTML, at most 300 characters."""
    s = re.sub(r'<[^>]+>', ' ', s or '')
    s = re.sub(r'[*_`#>|]+', ' ', s).replace('[', '').replace(']', '')
    return _cut(s, 300)
def fallback_desc(name, collection, series, typ):
    ser = _cut(series, 90) if series and series.strip().lower() != name.strip().lower() else ''
    return _cut('%s, %s from %s%s. Image, source and license on Mascodex.' % (name.strip(), KIND_NOUN.get(typ, 'character'), collection, ' (%s)' % ser if ser else ''), 300)

def entry(r, sid=None, dims=None, ctype=None, i18n=None, num=None, desc=None):
    """Catalogue row (18 columns + Mascodex_ID, English) -> standard card (field order = FIELDS)."""
    img = (r[2] or '').strip().replace(' ', '%20')
    self_hosted = '/assets/' in img and 'mascodex' in img
    flags = []
    if self_hosted: flags.append('self_hosted')
    if 'upscaled' in (r[15] or ''): flags.append('upscaled')
    if r[5] == 'Photo' or 'Commons photo' in r[3]: flags.append('photo')
    if _up.urlsplit(img).netloc.lower() in UNRELIABLE_HOSTS or img.startswith('http://'): flags.append('image_unreliable')
    w, h = (dims or {}).get(img, (None, None))
    if 'upscaled to 300 px' in (r[15] or ''): w, h = 300, 300
    names = {'en': r[1]}
    if r[6] and r[6] != r[1]: names['fr'] = r[6]
    for l, n in sorted(((i18n or {}).get(r[2]) or {}).items()):  # Names_multilingual.json {image url: {language: name}}
        if l != 'en' and n and n != r[1] and l not in names: names[l] = n
    extra = {k: v for k, v in (('family', r[9]), ('mal_id', r[12]), ('myanimelist', r[13]), ('arda_repository', r[14]),
                               ('trade_shows', r[16]), ('repositories', r[17]), ('origin_type', r[5])) if v}
    legacy = sid or stable_id(r)
    if num is None and len(r) > 18 and r[18]:
        import mxids; num = mxids.parse(r[18])
    pid = mxids_fmt(num) if num else None
    typ = ctype or kind(r[0], r[9])
    d = clean_desc((desc or {}).get(r[2]) or (desc or {}).get(img) or ((desc or {}).get(r[4]) if r[4] else '') or '') or fallback_desc(r[1], r[0], r[3], typ)
    e = {
        'id': pid,
        'legacy_id': legacy,
        'name': r[1],
        'names': names,
        'collection': {'slug': slug(r[0]), 'name': r[0]},
        'series': r[3] or None,
        'type': typ,
        'flags': flags,
        'image': {'url': img, 'format': image_format(img), 'width': w, 'height': h, 'self_hosted': self_hosted},
        'source': {'url': r[4] or None, 'license': r[15] or None, 'attribution': attribution(r)},
        'description': d,
        'added_in': r[10] or None,
        'url': page_url(r[1], r[0], pid) if pid else None,
        'json_url': SITE + 'v1/entries/' + pid if pid else None,
        'extra': extra,
        'collection_slug': slug(r[0]),
        'languages': sorted(names),
        'available_for_purchase': 0,
    }
    return e
def mxids_fmt(n): return 'MASCODEX_%07d' % n

_ID = re.compile(r'^MASCODEX_[0-9]{7}$')
_LID = re.compile(r'^mx_[0-9a-f]{12}(-[0-9]+)?$')
def validate(e):
    """Returns '' if the entry matches mascodex-entry/1, else the first problem."""
    if list(e) != FIELDS and list(e) != FIELDS + OPTIONAL: return 'fields/order'
    if e['available_for_purchase'] not in (0, 1) or isinstance(e['available_for_purchase'], bool): return 'available_for_purchase'
    if 'purchase' in e:
        if not isinstance(e['purchase'], list) or not e['purchase'] or e['available_for_purchase'] != 1: return 'purchase'
        for it in e['purchase']:
            if not isinstance(it, dict) or list(it) != PURCHASE_FIELDS: return 'purchase.item'
            if not isinstance(it['product_url'], str) or not it['product_url'].startswith('https://'): return 'purchase.product_url'
            if it['price'] is not None and not isinstance(it['price'], (int, float)): return 'purchase.price'
    elif e['available_for_purchase'] != 0: return 'available_for_purchase'
    if 'mascot_product' in e:
        mp = e['mascot_product']
        if not isinstance(mp, dict) or list(mp) != MP_FIELDS: return 'mascot_product'
        if not isinstance(mp['shop'], str) or not mp['shop'] or not isinstance(mp['label'], str) or not mp['label']: return 'mascot_product.shop/label'
        if not isinstance(mp['product_id'], int) or mp['product_id'] <= 0: return 'mascot_product.product_id'
        if not isinstance(mp['url'], str) or not re.match(r'^https://\S+$', mp['url']): return 'mascot_product.url'
        if not isinstance(mp['urls'], dict) or not all(isinstance(v, str) and v.startswith('https://') for v in mp['urls'].values()): return 'mascot_product.urls'
        pr = mp['price']
        if pr is not None and (not isinstance(pr, dict) or list(pr) != ['amount', 'currency', 'vat_included', 'country'] or not isinstance(pr['amount'], (int, float))): return 'mascot_product.price'
    if not isinstance(e['id'], str) or not _ID.match(e['id']): return 'id'
    if not isinstance(e['legacy_id'], str) or not _LID.match(e['legacy_id']): return 'legacy_id'
    if not isinstance(e['name'], str) or not e['name'].strip(): return 'name'
    if not isinstance(e['names'], dict) or 'en' not in e['names'] or not all(isinstance(k, str) and isinstance(v, str) for k, v in e['names'].items()): return 'names'
    c = e['collection']
    if not isinstance(c, dict) or list(c) != ['slug', 'name'] or not isinstance(c['name'], str) or not c['name']: return 'collection'
    if not isinstance(c['slug'], str) or not re.match(r'^[a-z0-9-]{1,80}$', c['slug']) or e['collection_slug'] != c['slug']: return 'collection.slug'
    if e['series'] is not None and not isinstance(e['series'], str): return 'series'
    if e['type'] not in TYPES: return 'type'
    im = e['image']
    if not isinstance(im, dict) or list(im) != ['url', 'format', 'width', 'height', 'self_hosted']: return 'image'
    if not isinstance(im['url'], str) or not re.match(r'^https?://\S+$', im['url']): return 'image.url'
    if im['format'] is not None and im['format'] not in IMAGE_FORMATS: return 'image.format'
    for k in ('width', 'height'):
        if im[k] is not None and not (isinstance(im[k], int) and im[k] >= 200): return 'image.' + k
    if not isinstance(im['self_hosted'], bool): return 'image.self_hosted'
    s = e['source']
    if not isinstance(s, dict) or list(s) != ['url', 'license', 'attribution']: return 'source'
    if s['url'] is not None and not isinstance(s['url'], str): return 'source.url'
    if s['license'] is not None and not isinstance(s['license'], str): return 'source.license'
    if not isinstance(s['attribution'], str) or not s['attribution']: return 'source.attribution'
    if not isinstance(e['languages'], list) or not e['languages'] or not all(isinstance(x, str) for x in e['languages']): return 'languages'
    if not isinstance(e['description'], str) or not e['description'] or len(e['description']) > 300: return 'description'
    if e['added_in'] is not None and not isinstance(e['added_in'], str): return 'added_in'
    if e['url'] != page_url(e['name'], e['collection']['name'], e['id']) or e['json_url'] != SITE + 'v1/entries/' + e['id']: return 'url'
    if not isinstance(e['flags'], list) or any(f not in FLAGS for f in e['flags']): return 'flags'
    if not isinstance(e['extra'], dict): return 'extra'
    return ''

def collection_types(rows):
    """One type per collection (from its name, else its most frequent family)."""
    import collections as _c
    fam = _c.defaultdict(_c.Counter)
    for r in rows: fam[r[0]][r[9]] += 1
    return {c: kind(c, f.most_common(1)[0][0]) for c, f in fam.items()}

def legacy_ids(rows):
    """mx_ ids in catalogue order (collision -> suffix -2, -3...)."""
    out, seen = [], {}
    for r in rows:
        sid = stable_id(r)
        if sid in seen:
            seen[sid] += 1; sid = '%s-%d' % (sid, seen[sid])
        else:
            seen[sid] = 1
        out.append(sid)
    return out

def numbers(rows, persist=False):
    """MASCODEX numbers of the rows (registry mxids.py; persist=True only in the real build)."""
    import mxids
    return mxids.assign(legacy_ids(rows), [r[10] for r in rows], persist=persist)

def entries(rows, dims=None, i18n=None, persist=False, desc=None):
    """All rows -> standard cards with their MASCODEX id and legacy mx_ id."""
    ct = collection_types(rows)
    lids = legacy_ids(rows)
    import mxids
    if not _os.path.exists(mxids.REG) and rows and all(len(r) > 18 and mxids.parse(r[18]) for r in rows):
        nums = [mxids.parse(r[18]) for r in rows]  # copy of the repository without the registry: ids of the Mascodex_ID column
    else:
        nums = mxids.assign(lids, [r[10] for r in rows], persist=persist)
    return [entry(r, sid, dims, ct[r[0]], i18n, n, desc) for r, sid, n in zip(rows, lids, nums)]
