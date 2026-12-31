"""Mascodex public ids MASCODEX_0000001... (02/01/2027, owner: "ID unique mascodex : MASCODEX_01 etc.").
One number per entry, given once and never changed or reused. The registry (legacy mx_ id -> number) lives on the
server in /root/llm/gh_spotsound/work/ids/ (registry.tsv + counter.txt), with a dated backup at each change.
New entries get the next numbers: oldest version first (V1, V2... V10), then catalogue order.
Removed entries keep their line in the registry (the number stays retired).
Only assign(..., persist=True) writes; every other call (pre-publish gate, tests) is read-only and gives
provisional numbers above the counter, never saved."""
import os, re, time, shutil, fcntl

D = os.environ.get('MASCODEX_IDS_DIR', '/root/llm/gh_spotsound/work/ids/')
REG, CNT, BAK = D + 'registry.tsv', D + 'counter.txt', D + 'backup/'
PREFIX, WIDTH = 'MASCODEX_', 7
RX = re.compile(r'^MASCODEX_(\d{1,7})$', re.I)

def fmt(n): return '%s%0*d' % (PREFIX, WIDTH, n)
def parse(s):
    m = RX.match(str(s or '').strip())
    return int(m.group(1)) if m and int(m.group(1)) > 0 else None

def load():
    reg = {}
    if os.path.exists(REG):
        with open(REG, encoding='utf-8') as f:
            for line in f:
                k, _, v = line.rstrip('\n').partition('\t')
                if k: reg[k] = int(v)
    cnt = int(open(CNT).read().strip()) if os.path.exists(CNT) else 0
    if reg:
        assert cnt >= max(reg.values()), 'counter %d below the registry maximum %d' % (cnt, max(reg.values()))
        assert len(set(reg.values())) == len(reg), 'registry: a number is used twice'
    return reg, cnt

def _vrank(v):
    m = re.match(r'^V(\d+)', v or '')
    return int(m.group(1)) if m else 10 ** 6

def assign(legacy_ids, added_in, persist=False):
    """legacy_ids, added_in: lists in catalogue order. Returns the list of numbers."""
    reg, cnt = load()
    new = [i for i, k in enumerate(legacy_ids) if k not in reg]
    new.sort(key=lambda i: (_vrank(added_in[i]), i))
    fresh = {}
    for i in new:
        cnt += 1; fresh[legacy_ids[i]] = cnt
    assert cnt <= 10 ** WIDTH - 1, 'MASCODEX ids: more than 7 digits'
    if persist and fresh:
        os.makedirs(BAK, exist_ok=True)
        lock = open(D + '.lock', 'w'); fcntl.flock(lock, fcntl.LOCK_EX)
        stamp = time.strftime('%Y%m%d-%H%M%S')
        for p in (REG, CNT):
            if os.path.exists(p): shutil.copy2(p, BAK + os.path.basename(p) + '.' + stamp)
        with open(REG + '.tmp', 'w', encoding='utf-8') as f:
            if os.path.exists(REG): f.write(open(REG, encoding='utf-8').read().rstrip('\n') + ('\n' if reg else ''))
            f.write(''.join('%s\t%d\n' % (k, v) for k, v in fresh.items()))
            f.flush(); os.fsync(f.fileno())
        open(CNT + '.tmp', 'w').write(str(cnt) + '\n')
        os.replace(REG + '.tmp', REG); os.replace(CNT + '.tmp', CNT)
        # keep the 30 most recent backups of each file
        for base in ('registry.tsv.', 'counter.txt.'):
            old = sorted(x for x in os.listdir(BAK) if x.startswith(base))
            for x in old[:-30]: os.remove(BAK + x)
        lock.close()
    reg.update(fresh)
    return [reg[k] for k in legacy_ids]
