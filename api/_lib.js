// Kanselyariya ERP — server yordamchilari (Vercel Node funksiyalari uchun)
const crypto = require('crypto');

const SB_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SECRET = process.env.APP_SECRET || '';
const BOT = process.env.TELEGRAM_BOT_TOKEN || '';
const DOC_ID = 'erp/main';

function need() {
  const miss = [];
  if (!SB_URL) miss.push('SUPABASE_URL');
  if (!SB_KEY) miss.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!SECRET || SECRET.length < 24) miss.push('APP_SECRET');
  return miss;
}

async function sb(path, opt = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method: opt.method || 'GET',
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${SB_KEY}`,
      'Content-Type': 'application/json',
      ...(opt.prefer ? { Prefer: opt.prefer } : {}),
    },
    body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

async function getDoc() {
  const a = await sb(`kans_docs?id=eq.${encodeURIComponent(DOC_ID)}&select=json,at`);
  if (!a || !a[0]) return null;
  return { json: a[0].json, at: +a[0].at, doc: JSON.parse(a[0].json) };
}
async function getDocAt() {
  const a = await sb(`kans_docs?id=eq.${encodeURIComponent(DOC_ID)}&select=at`);
  return a && a[0] ? +a[0].at : 0;
}
async function putDoc(json, at) {
  await sb('kans_docs?on_conflict=id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: { id: DOC_ID, json, at, updated_at: new Date().toISOString() },
  });
}

// --- token ---
const b64u = (b) => Buffer.from(b).toString('base64url');
function sign(p, days) {
  const body = b64u(JSON.stringify({ ...p, exp: Date.now() + days * 864e5 }));
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function verify(tok) {
  if (!tok || typeof tok !== 'string' || !tok.includes('.')) return null;
  const [body, mac] = tok.split('.');
  const exp = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (!mac || mac.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(exp))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}
function auth(req, kind) {
  const h = req.headers.authorization || '';
  const p = verify(h.replace(/^Bearer\s+/i, ''));
  if (!p) return null;
  if (kind && p.k !== kind) return null;
  return p;
}

const hashPin = (pin, salt) => crypto.createHash('sha256').update(`${salt}:${pin}`).digest('hex');
const np = (s) => String(s || '').replace(/\D/g, '').slice(-9);

// --- Telegram ---
function tgCheck(str) {
  // initData yoki requestContact javobini bot tokeni bilan tekshiradi
  if (!BOT || !str) return null;
  const p = new URLSearchParams(str);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => `${k}=${v}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(BOT).digest();
  const calc = crypto.createHmac('sha256', key).update(dcs).digest('hex');
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const ad = +p.get('auth_date') || 0;
  if (ad && Date.now() / 1000 - ad > 86400 * 7) return null;
  const out = {};
  for (const [k, v] of p.entries()) {
    try { out[k] = /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch (e) { out[k] = v; }
  }
  return out;
}
async function tg(method, body) {
  if (!BOT) return null;
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  return r.json().catch(() => null);
}
async function kvGet(k, def) {
  const a = await sb(`kans_kv?k=eq.${encodeURIComponent(k)}&select=v`);
  return a && a[0] ? a[0].v : def;
}
async function kvSet(k, v) {
  await sb('kans_kv?on_conflict=k', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { k, v, updated_at: new Date().toISOString() } });
}
async function tgAdmin(text) {
  const chats = await kvGet('admin_chats', []);
  for (const c of chats || []) await tg('sendMessage', { chat_id: c, text }).catch(() => {});
}
async function tgCust(custId, text) {
  const a = await sb(`kans_auth?cust=eq.${encodeURIComponent(custId)}&select=tg`);
  if (a && a[0] && a[0].tg) await tg('sendMessage', { chat_id: a[0].tg, text }).catch(() => {});
}

// --- snapshotlar ---
const PUB = ['v', 'demo', 'shop', 'cats', 'prods', 'stock', 'rules', 'pay', 'qr', 'req', 'taxi', 'loyal', 'ctypes', 'whs', 'branches', 'zones', 'cnt', 'roles', 'at'];
const ARR = ['users', 'moves', 'sups', 'purch', 'custs', 'sales', 'orders', 'ledger', 'exps', 'couriers', 'notes', 'audit', 'tgq', 'payreq', 'shifts', 'plans'];
function pubSnap(d) {
  const o = {};
  for (const k of PUB) if (d[k] !== undefined) o[k] = d[k];
  for (const k of ARR) o[k] = [];
  o.tg = { token: '', chat: '', ev: {} };
  o.sms = { provider: '', sender: '' };
  o.pub = 1;
  return o;
}
function cleanCust(c) {
  if (!c) return c;
  const { pin, salt, ...rest } = c;
  return { ...rest, pin: pin ? 'set' : '' };
}
function custSnap(d, cid, extra) {
  const o = pubSnap(d);
  delete o.pub;
  let c = (d.custs || []).find((x) => x.id === cid);
  if (!c && extra) c = extra;
  o.custs = c ? [cleanCust(c)] : [];
  const mine = (x) => x && x.cust === cid;
  o.orders = (d.orders || []).filter(mine);
  o.sales = (d.sales || []).filter(mine);
  o.ledger = (d.ledger || []).filter(mine);
  o.payreq = (d.payreq || []).filter(mine);
  o.plans = (d.plans || []).filter(mine);
  o.notes = (d.notes || []).filter((n) => n.to === cid);
  o.cs = 1;
  return o;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (e) { return {}; }
}
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function wrap(fn) {
  return async (req, res) => {
    const miss = need();
    if (miss.length) return send(res, 503, { error: 'Server sozlanmagan: ' + miss.join(', ') });
    try { await fn(req, res); } catch (e) { send(res, 500, { error: 'Server xatosi', detail: String(e.message || e).slice(0, 200) }); }
  };
}

module.exports = { sb, getDoc, getDocAt, putDoc, sign, verify, auth, hashPin, np, tgCheck, tg, kvGet, kvSet, tgAdmin, tgCust, pubSnap, custSnap, cleanCust, readBody, send, wrap, BOT };
