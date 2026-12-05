// Xodimlar uchun to'liq hujjat: o'qish va yozish (token bilan)
const { getDoc, getDocAt, putDoc, auth, readBody, send, wrap } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const p = auth(req, 's');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  if (req.method === 'GET') {
    const since = +(req.query && req.query.since) || 0;
    if (since) {
      const at = await getDocAt();
      if (at <= since) return send(res, 200, { at, same: true });
    }
    const d = await getDoc();
    return send(res, 200, d ? { json: d.json, at: d.at } : { empty: true });
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    const b = await readBody(req);
    if (!b.json || typeof b.json !== 'string') return send(res, 400, { error: 'json kerak' });
    let parsed;
    try { parsed = JSON.parse(b.json); } catch (e) { return send(res, 400, { error: 'json buzuq' }); }
    if (!parsed.users || !parsed.users.length) return send(res, 400, { error: 'Hujjatda foydalanuvchi yo‘q' });
    if (p.setup === 1 && (await getDocAt())) return send(res, 403, { error: 'Tizim allaqachon sozlangan' });
    if (p.setup !== 1 && !parsed.users.some((u) => u.id === p.id && u.status === 'faol')) return send(res, 403, { error: 'Ruxsat yo‘q' });
    await putDoc(b.json, +b.at || Date.now());
    return send(res, 200, { ok: true });
  }
  send(res, 405, { error: 'Usul noto‘g‘ri' });
});
