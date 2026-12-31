// Mascodex paid API (02/01/2027, owner): accounts with magic-link login, hashed personal API keys, prepaid credits bought with Mollie.
// Cloudflare Workers FREE plan: D1 (binding DB) for accounts, keys, ledger and usage; no KV writes.
// PAID_MODE (var, default "off"): while off, everything works, personal keys are checked and their usage counted, nothing is decremented,
// requests without a key are still served. When "on": /v1 and MCP tools/call need a personal key with credits (else 401 / 402).
//
// Usage is NOT written per request (D1 free plan: 100,000 writes/day). Each isolate keeps a counter per account and flushes it
// at most every FLUSH_MS (one ledger row + one usage upsert + the balance update, in one batch). Approximation, documented in docs/API.md:
// an account can go over its balance by the requests served in the last FLUSH_MS by every isolate, and the balance shown can lag by as much.

export const PACKS = [  // owner 02/01/2027: 5 EUR = 2,000 requests (0.0025 EUR/request), no volume discount. Prices include VAT.
  { id: 'p2k', eur: 5, requests: 2000 },
  { id: 'p10k', eur: 25, requests: 10000 },
  { id: 'p50k', eur: 125, requests: 50000 },
];
const KEY_TTL_MS = 60000, FLUSH_MS = 30000, SESSION_S = 30 * 86400, LOGIN_TTL_S = 900;
const enc = new TextEncoder();
const hex = b => { let h = ''; for (const x of new Uint8Array(b)) h += x.toString(16).padStart(2, '0'); return h; };
export const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rand = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
const now = () => Date.now();
export const paidMode = env => String(env.PAID_MODE || 'off').toLowerCase() === 'on';
let SK = null;
async function hmac(env, msg) {
  if (!SK) SK = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', SK, enc.encode(msg)));
}
function safeEq(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// ---------- API gate: personal keys, credits, batched usage ----------
const KEYS = new Map();     // key hash -> { uid, bal, revoked, t }
const PENDING = new Map();  // uid -> requests not yet written
let lastFlush = now();
export const isPersonalKey = k => /^mxk_[0-9a-f]{8}_[0-9a-f]{32}$/.test(k || '');
async function keyInfo(env, key) {
  const h = await sha256(key), c = KEYS.get(h);
  if (c && now() - c.t < KEY_TTL_MS) return c;
  const r = await env.DB.prepare('SELECT k.user_id AS uid, k.revoked, u.balance FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.hash = ?').bind(h).first();
  const v = r ? { uid: r.uid, bal: r.balance, revoked: !!r.revoked, t: now() } : { uid: 0, bal: 0, revoked: true, t: now() };
  if (KEYS.size > 2000) KEYS.clear();
  KEYS.set(h, v); return v;
}
export async function flushUsage(env, force) {
  if (!env.DB || !PENDING.size || (!force && now() - lastFlush < FLUSH_MS)) return;
  lastFlush = now();
  const day = new Date().toISOString().slice(0, 10), items = [...PENDING]; PENDING.clear();
  const st = [];
  for (const [uid, n] of items) {
    if (paidMode(env)) {
      st.push(env.DB.prepare("INSERT INTO ledger (user_id, delta, reason, ts) VALUES (?, ?, 'usage', ?)").bind(uid, -n, now()));
      st.push(env.DB.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').bind(n, uid));
    }
    st.push(env.DB.prepare('INSERT INTO usage (user_id, day, count) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET count = count + excluded.count').bind(uid, day, n));
  }
  try { await env.DB.batch(st); } catch (e) { for (const [uid, n] of items) PENDING.set(uid, (PENDING.get(uid) || 0) + n); }
}
const payJson = (o, status, site) => new Response(JSON.stringify(Object.assign(o, { pricing: site + 'pricing', account: site + 'account', docs: site + 'docs/api/' })), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
// returns null to serve the request, or the Response (401/402) to send instead
export async function apiGate(env, ctx, key, site) {
  const paid = paidMode(env);
  if (!isPersonalKey(key)) {
    if (!paid) return null;  // off: open as before
    return payJson({ error: key ? 'Unknown API key. Create a personal key in your account.' : 'An API key is required. Create an account, buy credits and create a personal key.', code: 'payment_required' }, 402, site);
  }
  if (!env.DB) return paid ? payJson({ error: 'Accounts are unavailable, please try again later.', code: 'unavailable' }, 503, site) : null;
  let k;
  try { k = await keyInfo(env, key); } catch (e) { return paid ? payJson({ error: 'Accounts are unavailable, please try again later.', code: 'unavailable' }, 503, site) : null; }
  if (k.revoked) return payJson({ error: 'This API key is unknown or revoked.', code: 'invalid_key' }, 401, site);
  const pend = PENDING.get(k.uid) || 0;
  if (paid && k.bal - pend <= 0) return payJson({ error: 'No credits left on this account. Buy a pack to continue.', code: 'payment_required', balance: Math.max(0, k.bal - pend) }, 402, site);
  PENDING.set(k.uid, pend + 1);
  if (ctx) ctx.waitUntil(flushUsage(env, false)); else await flushUsage(env, false);
  return null;
}

// ---------- sessions and CSRF ----------
function cookie(req, name) { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)')); return m ? m[1] : ''; }
async function session(env, req) {
  const v = cookie(req, 'mxs'), p = v.split('.');
  if (p.length !== 3 || !/^\d+$/.test(p[0]) || !/^\d+$/.test(p[1]) || +p[1] < now() / 1000) return null;
  if (!safeEq(p[2], await hmac(env, 's|' + p[0] + '|' + p[1]))) return null;
  return { uid: +p[0], exp: +p[1], raw: v };
}
const csrfOf = (env, s) => hmac(env, 'c|' + s.raw);
async function sessionCookie(env, uid) { const exp = Math.floor(now() / 1000) + SESSION_S; return 'mxs=' + uid + '.' + exp + '.' + (await hmac(env, 's|' + uid + '|' + exp)) + '; Path=/; Max-Age=' + SESSION_S + '; Secure; HttpOnly; SameSite=Lax'; }
const redirect = (to, extra = {}) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', ...extra } });

// ---------- Mollie ----------
const mollieBase = env => (env.MOLLIE_API_BASE || 'https://api.mollie.com/v2').replace(/\/+$/, '');
async function mollie(env, path, init = {}) {
  const r = await fetch(mollieBase(env) + path, { ...init, headers: { authorization: 'Bearer ' + env.MOLLIE_API_KEY, 'content-type': 'application/json', ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}
// webhook: Mollie posts id=tr_...; the payment is read again from Mollie, the account is credited once (unique mollie_payment_id)
export async function mollieWebhook(env, req) {
  let id = '';
  try { id = String(new URLSearchParams(await req.text()).get('id') || ''); } catch (e) {}
  if (!/^tr_[A-Za-z0-9]{4,40}$/.test(id) || !env.DB || !env.MOLLIE_API_KEY) return new Response('ok', { status: 200 });  // never tell a caller more
  const { status, j } = await mollie(env, '/payments/' + id);
  if (status !== 200 || j.id !== id) return new Response('ok', { status: 200 });
  // the payment as Mollie gives it is the reference (read with our key): metadata user + pack, amount = price of the pack, EUR
  const meta = j.metadata || {}, pack = PACKS.find(p => p.id === meta.pack), uid = parseInt(meta.user, 10);
  const cents = Math.round(parseFloat((j.amount || {}).value || '0') * 100);
  if (!pack || !(uid > 0)) return new Response('ok', { status: 200 });
  const t = now();
  await env.DB.prepare('INSERT INTO payments (id, user_id, pack, amount_cents, status, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, updated = excluded.updated')
    .bind(id, uid, pack.id, cents, String(j.status || ''), t, t).run();
  if (j.status === 'paid' && cents === pack.eur * 100 && (j.amount || {}).currency === 'EUR') {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO ledger (user_id, delta, reason, mollie_payment_id, amount_cents, ts) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) ON CONFLICT(mollie_payment_id) DO NOTHING")
        .bind(uid, pack.requests, 'purchase:' + pack.id, id, cents, t, uid),
      env.DB.prepare('UPDATE users SET balance = (SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE user_id = ?) WHERE id = ?').bind(uid, uid),
    ]);
    KEYS.clear();
  }
  return new Response('ok', { status: 200 });
}

// ---------- pages: /pricing and /account ----------
const euro = n => '€' + (Number.isInteger(n) ? String(n) : n.toFixed(2));
const fmtN = n => Number(n).toLocaleString('en');
function priceCards(esc, form) {
  return '<div class="packs">' + PACKS.map(p => '<div class="pack"><b class="pp">' + euro(p.eur) + '</b><span class="pr">' + fmtN(p.requests) + ' requests</span>' +
    '<small>' + euro(p.eur / p.requests * 1000) + ' per 1,000 requests</small>' + (form ? form(p) : '<a class="pill" href="/account?pack=' + p.id + '">Buy</a>') + '</div>').join('') + '</div>';
}
const PAGE_CSS = '<style>.packs{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin:18px 0}.pack{display:flex;flex-direction:column;gap:6px;align-items:flex-start;padding:18px;border:1px solid #dfe4dc;border-radius:14px;background:#fff}' +
  '.pack .pp{font:600 34px/1 Fredoka,system-ui,sans-serif;color:#12594c}.pack .pr{font-weight:600}.pack small{color:#59696c}.pack form{margin:6px 0 0}.pack button,.pack .pill{margin:6px 0 0;min-height:44px}' +
  '.hero{padding:18px 20px;border-radius:14px;background:#12594c;color:#fff;margin:14px 0}.hero b{font:600 clamp(26px,4vw,38px)/1.1 Fredoka,system-ui,sans-serif;display:block}.hero p{margin:.4em 0 0}' +
  '.box{padding:16px 18px;border:1px solid #dfe4dc;border-radius:14px;background:#fff;margin:14px 0}.bal{font:600 30px/1.1 Fredoka,system-ui,sans-serif;color:#12594c}' +
  '.keynew{word-break:break-all;background:#fff7ef;border:1px solid #f0c9a8;padding:12px;border-radius:10px}.inl{display:inline}.inl button{margin:0;padding:6px 12px;font-size:14px}' +
  '.note{color:#59696c;font-size:14px}.ok{color:#12594c;font-weight:600}.err{color:#9c3447;font-weight:600}table.t{display:table}</style>';
export function pricingBody(esc, paid) {
  return PAGE_CSS + '<h1>Pricing</h1><div class="hero"><b>€5 / 2,000 requests</b><p>Prepaid credits for the Mascodex REST API (/v1) and MCP server. No subscription, credits never expire.</p></div>' +
    priceCards(esc) +
    '<p class="note">Prices include VAT. One request = one call to /v1 or one MCP tool call. ' +
    (paid ? 'A personal API key with credits is required.' : 'Paid access is not switched on yet: the API stays open while accounts are being set up.') +
    ' The website pages stay free. Payment by card through Mollie (hosted checkout).</p>' +
    '<p><a class="pill" href="/account">Create an account or sign in</a><a class="pill" href="/docs/api/">API documentation</a></p>';
}

async function sendMagic(env, email, link) {
  if (!env.MAIL_ENDPOINT || !env.SUGGEST_KEY) return false;
  try {
    const r = await fetch(env.MAIL_ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mascodex-key': env.SUGGEST_KEY, 'user-agent': 'mascodex-worker' },
      body: JSON.stringify({ kind: 'login', to: email, link }) });
    return r.ok;
  } catch (e) { return false; }
}
async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITEKEY) return true;
  const f = new FormData(); f.append('secret', env.TURNSTILE_SECRET); f.append('response', token || ''); f.append('remoteip', ip);
  try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f }); return !!(await r.json()).success; } catch (e) { return false; }
}

// h = { render(title, desc, body, status, extraHeaders) -> Promise<Response>, esc, ip }
export async function accountRoute(env, req, url, h) {
  const p = url.pathname.replace(/\/+$/, ''), esc = h.esc, site = url.origin + '/';
  if (!env.DB || !env.SESSION_SECRET) return h.render('Account · Mascodex', 'Mascodex account', '<h1>Account</h1><p>Accounts are not available yet.</p>', 503);
  const t = Math.floor(now() / 1000);
  const post = req.method === 'POST';
  let form = null;
  if (post) {
    // CSRF: same-origin POST only (SameSite=Lax cookie + Origin check + token for signed-in forms)
    const o = req.headers.get('origin');
    if (o && o !== url.origin) return new Response('Forbidden', { status: 403 });
    const ct = req.headers.get('content-type') || '';
    if (!ct.includes('application/x-www-form-urlencoded')) return new Response('Unsupported', { status: 415 });
    const txt = await req.text(); if (txt.length > 4000) return new Response('Too large', { status: 413 });
    form = new URLSearchParams(txt);
  }
  // magic link: request
  if (p === '/account/login' && post) {
    const email = String(form.get('email') || '').trim().toLowerCase().slice(0, 200);
    const back = msg => redirect('/account?m=' + msg);
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) return back('email');
    if (!await turnstileOk(env, form.get('cf-turnstile-response'), h.ip)) return back('check');
    const hour = t - 3600;
    const lim = await env.DB.batch([
      env.DB.prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ? AND created > ?').bind(email, hour),
      env.DB.prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE ip = ? AND created > ?').bind(h.ip, hour),
    ]);
    if (lim[0].results[0].n >= 3 || lim[1].results[0].n >= 10) return back('limit');
    const tok = rand(24);
    await env.DB.prepare('INSERT INTO login_tokens (hash, email, ip, created, expires) VALUES (?, ?, ?, ?, ?)').bind(await sha256(tok), email, h.ip, t, t + LOGIN_TTL_S).run();
    const ok = await sendMagic(env, email, site + 'account/verify?t=' + tok);
    return back(ok ? 'sent' : 'mailfail');
  }
  // magic link: use (single use, 15 min)
  if (p === '/account/verify') {
    const tok = String(url.searchParams.get('t') || '');
    if (!/^[0-9a-f]{48}$/.test(tok)) return redirect('/account?m=link');
    const hh = await sha256(tok);
    const r = await env.DB.prepare('UPDATE login_tokens SET used = ? WHERE hash = ? AND used IS NULL AND expires > ? RETURNING email').bind(t, hh, t).first();
    if (!r) return redirect('/account?m=link');
    await env.DB.prepare('INSERT INTO users (email, balance, created) VALUES (?, 0, ?) ON CONFLICT(email) DO NOTHING').bind(r.email, t).run();
    const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(r.email).first();
    return redirect('/account', { 'set-cookie': await sessionCookie(env, u.id) });
  }
  const s = await session(env, req);
  if (p === '/account/logout' && post) return redirect('/account', { 'set-cookie': 'mxs=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
  if (!s) {
    if (p !== '/account') return redirect('/account');
    const m = { sent: ['ok', 'Check your inbox: we sent you a sign-in link (valid 15 minutes).'], email: ['err', 'Please enter a valid e-mail address.'],
      limit: ['err', 'Too many sign-in links requested. Please try again in an hour.'], link: ['err', 'This sign-in link is invalid or expired. Ask for a new one.'],
      check: ['err', 'Please complete the check below.'], mailfail: ['err', 'The e-mail could not be sent. Please try again later.'] }[url.searchParams.get('m')];
    const ts = env.TURNSTILE_SITEKEY ? '<div class="cf-turnstile" data-sitekey="' + esc(env.TURNSTILE_SITEKEY) + '"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '';
    return h.render('Sign in · Mascodex', 'Sign in to your Mascodex account: API keys, credits and usage.', PAGE_CSS + '<h1>Your Mascodex account</h1>' +
      (m ? '<p class="' + m[0] + '" role="status">' + esc(m[1]) + '</p>' : '') +
      '<div class="box"><p>Sign in or create an account with your e-mail: we send you a link, no password.</p><form method="post" action="/account/login">' +
      '<label for="em">E-mail</label><input id="em" name="email" type="email" required maxlength="200" autocomplete="email">' + ts + '<button type="submit">Send me a sign-in link</button></form></div>' +
      '<p><a href="/pricing">Pricing</a> · €5 / 2,000 requests</p>', 200);
  }
  const csrf = await csrfOf(env, s);
  if (post && !safeEq(String(form.get('csrf') || ''), csrf)) return new Response('Invalid form, please reload the page.', { status: 403 });
  if (p === '/account/keys' && post) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM api_keys WHERE user_id = ? AND revoked IS NULL').bind(s.uid).first();
    if (n.n >= 10) return redirect('/account?m=keys');
    const pre = rand(4), key = 'mxk_' + pre + '_' + rand(16);
    await env.DB.prepare('INSERT INTO api_keys (user_id, prefix, hash, label, created) VALUES (?, ?, ?, ?, ?)').bind(s.uid, 'mxk_' + pre, await sha256(key), String(form.get('label') || '').slice(0, 60), t).run();
    // shown once: the page is rendered directly (never stored, never in a URL)
    return accountPage(env, url, h, s, csrf, key);
  }
  if (p === '/account/revoke' && post) {
    await env.DB.prepare('UPDATE api_keys SET revoked = ? WHERE id = ? AND user_id = ? AND revoked IS NULL').bind(t, parseInt(form.get('id') || '0', 10), s.uid).run();
    KEYS.clear();
    return redirect('/account?m=revoked');
  }
  if (p === '/account/buy' && post) {
    const pack = PACKS.find(x => x.id === form.get('pack'));
    if (!pack || !env.MOLLIE_API_KEY) return redirect('/account?m=buyfail');
    const ref = rand(8);
    const { status, j } = await mollie(env, '/payments', { method: 'POST', body: JSON.stringify({
      amount: { currency: 'EUR', value: pack.eur.toFixed(2) }, description: 'Mascodex API credits: ' + fmtN(pack.requests) + ' requests',
      redirectUrl: site + 'account?paid=' + ref, webhookUrl: site + 'api/mollie/webhook', metadata: { user: String(s.uid), pack: pack.id, ref } }) });
    const co = j && j._links && j._links.checkout && j._links.checkout.href;
    if (status !== 201 || !j.id || !co) return redirect('/account?m=buyfail');
    await env.DB.prepare('INSERT INTO payments (id, user_id, pack, amount_cents, status, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING').bind(j.id, s.uid, pack.id, pack.eur * 100, String(j.status || 'open'), t, t).run();
    return redirect(co);
  }
  if (p !== '/account') return redirect('/account');
  return accountPage(env, url, h, s, csrf, null);
}
async function accountPage(env, url, h, s, csrf, newKey) {
  const esc = h.esc;
  const [u, keys, use, pays] = await env.DB.batch([
    env.DB.prepare('SELECT email, balance, created FROM users WHERE id = ?').bind(s.uid),
    env.DB.prepare('SELECT id, prefix, label, created, revoked FROM api_keys WHERE user_id = ? ORDER BY id DESC LIMIT 30').bind(s.uid),
    env.DB.prepare('SELECT day, count FROM usage WHERE user_id = ? ORDER BY day DESC LIMIT 14').bind(s.uid),
    env.DB.prepare('SELECT id, pack, amount_cents, status, created FROM payments WHERE user_id = ? ORDER BY created DESC LIMIT 30').bind(s.uid),
  ]);
  const me = u.results[0]; if (!me) return redirect('/account', { 'set-cookie': 'mxs=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
  const d = x => new Date(x * 1000).toISOString().slice(0, 10);
  const hid = '<input type="hidden" name="csrf" value="' + csrf + '">';
  const m = { revoked: ['ok', 'Key revoked.'], keys: ['err', 'You can have 10 active keys at most.'], buyfail: ['err', 'The payment could not be started. Please try again later.'] }[url.searchParams.get('m')];
  const paidMsg = url.searchParams.get('paid') ? '<p class="ok" role="status">Thank you! Your credits appear here as soon as the payment is confirmed (usually a few seconds; reload the page).</p>' : '';
  const paid = paidMode(env);
  const body = PAGE_CSS + '<h1>Your Mascodex account</h1>' + paidMsg + (m ? '<p class="' + m[0] + '" role="status">' + esc(m[1]) + '</p>' : '') +
    '<div class="box"><p>Signed in as <b>' + esc(me.email) + '</b></p><p class="bal">' + fmtN(me.balance) + ' requests left</p>' +
    (paid ? '' : '<p class="note">Paid access is not switched on yet: your requests are counted but not deducted.</p>') +
    '<form class="inl" method="post" action="/account/logout"><button type="submit">Sign out</button></form></div>' +
    '<h2>Buy credits</h2><p>€5 / 2,000 requests, prices include VAT.</p>' +
    priceCards(esc, p => '<form method="post" action="/account/buy">' + hid + '<input type="hidden" name="pack" value="' + p.id + '"><button type="submit">Buy ' + euro(p.eur) + '</button></form>') +
    '<h2>API keys</h2>' + (newKey ? '<p class="ok">New key created. Copy it now: it will not be shown again.</p><p class="keynew"><code>' + esc(newKey) + '</code></p>' : '') +
    '<p>Send the key in the header <code>X-Mascodex-Key</code> (or <code>Authorization: Bearer</code>, or <code>?key=</code>).</p>' +
    '<form method="post" action="/account/keys">' + hid + '<label for="kl">Label (optional)</label><input id="kl" name="label" maxlength="60" placeholder="e.g. my app"><button type="submit">Create a key</button></form>' +
    (keys.results.length ? '<table class="t"><tr><th>Key</th><th>Label</th><th>Created</th><th></th></tr>' + keys.results.map(k => '<tr><td><code>' + esc(k.prefix) + '_…</code></td><td>' + esc(k.label || '') + '</td><td>' + d(k.created) + '</td><td>' +
      (k.revoked ? 'revoked ' + d(k.revoked) : '<form class="inl" method="post" action="/account/revoke">' + hid + '<input type="hidden" name="id" value="' + k.id + '"><button type="submit">Revoke</button></form>') + '</td></tr>').join('') + '</table>' : '<p>No key yet.</p>') +
    '<h2>Usage</h2>' + (use.results.length ? '<table class="t"><tr><th>Day (UTC)</th><th>Requests</th></tr>' + use.results.map(x => '<tr><td>' + x.day + '</td><td>' + fmtN(x.count) + '</td></tr>').join('') + '</table>' : '<p>No requests yet.</p>') +
    '<p class="note">Usage is recorded in batches: it can appear up to a minute late.</p>' +
    '<h2>Purchases</h2>' + (pays.results.length ? '<table class="t"><tr><th>Date</th><th>Pack</th><th>Amount</th><th>Status</th></tr>' + pays.results.map(x => { const pk = PACKS.find(q => q.id === x.pack);
      return '<tr><td>' + d(x.created) + '</td><td>' + (pk ? fmtN(pk.requests) + ' requests' : esc(x.pack)) + '</td><td>' + euro(x.amount_cents / 100) + '</td><td>' + esc(x.status) + '</td></tr>'; }).join('') + '</table>' : '<p>No purchase yet.</p>');
  return h.render('Account · Mascodex', 'Your Mascodex account.', body, 200);
}
