// Xodim ilovasidan Telegram xabari: rahbar(lar)ga yoki mijozga
const { auth, readBody, send, wrap, tgAdmin, tgCust } = require('../_lib');
module.exports = wrap(async (req, res) => {
  const p = auth(req, 's');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  const b = await readBody(req);
  const list = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
  for (const it of list) {
    const text = String(it.text || '').slice(0, 1500);
    if (!text) continue;
    if (it.to === 'admin') await tgAdmin(text).catch(() => {});
    else if (it.to) await tgCust(String(it.to), text).catch(() => {});
  }
  send(res, 200, { ok: true });
});
