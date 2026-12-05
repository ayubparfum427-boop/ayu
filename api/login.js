// Xodim yoki mijoz: telefon + PIN -> token
const { getDoc, sb, sign, hashPin, np, custSnap, readBody, send, wrap } = require('./_lib');
const tries = new Map();
module.exports = wrap(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST kerak' });
  const b = await readBody(req);
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const t = tries.get(ip) || { n: 0, at: 0 };
  if (t.n >= 8 && Date.now() - t.at < 60e3) return send(res, 429, { error: 'Ko‘p urinish. 1 daqiqadan so‘ng urining' });
  const fail = (msg, code = 401) => { tries.set(ip, { n: t.n + 1, at: Date.now() }); send(res, code, { error: msg }); };
  const ph = np(b.phone), pin = String(b.pin || '');
  const d = await getDoc();
  if (!d) {
    // baza bo'sh: birinchi rahbar ilovada sozlaydi
    if (b.kind === 'staff' && b.setup) return send(res, 200, { setup: true, token: sign({ k: 's', id: 'setup', setup: 1 }, 1) });
    return send(res, 404, { error: 'Tizim hali sozlanmagan', empty: true });
  }
  const D = d.doc;
  if (b.kind === 'staff') {
    const u = (D.users || []).find((x) => x.phone === ph);
    if (!u || hashPin(pin, u.salt) !== u.pin) return fail('Telefon yoki PIN noto‘g‘ri');
    if (u.status !== 'faol') return fail('Hisobingiz bloklangan. Rahbarga murojaat qiling', 403);
    tries.delete(ip);
    return send(res, 200, { token: sign({ k: 's', id: u.id }, 7), id: u.id, json: d.json, at: d.at });
  }
  const c = (D.custs || []).find((x) => x.phone === ph);
  let salt = c && c.salt, hp = c && c.pin;
  const a = c ? await sb(`kans_auth?cust=eq.${encodeURIComponent(c.id)}&select=salt,pin`) : null;
  if (a && a[0] && a[0].pin) { salt = a[0].salt; hp = a[0].pin; }
  if (!c) return fail('Bu raqam ro‘yxatda yo‘q. Telegram bot orqali ro‘yxatdan o‘ting yoki do‘konga murojaat qiling', 404);
  if (!hp) return fail('PIN-kod o‘rnatilmagan. Telegram bot orqali kiring yoki do‘kondan PIN so‘rang', 403);
  if (hashPin(pin, salt) !== hp) return fail('PIN noto‘g‘ri');
  if (c.status !== 'faol') return fail('Hisobingiz bloklangan', 403);
  tries.delete(ip);
  send(res, 200, { token: sign({ k: 'c', id: c.id }, 30), id: c.id, json: JSON.stringify(custSnap(D, c.id)), at: d.at });
});
