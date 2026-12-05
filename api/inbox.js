// Xodim: mijoz navbatini olish, band qilish va yakunlash
const { sb, auth, readBody, send, wrap, tgCust } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const p = auth(req, 's');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  if (req.method === 'GET') {
    // 2 daqiqadan beri "work" holatida qotib qolganlarni qayta ochamiz
    await sb(`kans_inbox?st=eq.work&done_at=lt.${new Date(Date.now() - 120e3).toISOString()}`, { method: 'PATCH', prefer: 'return=minimal', body: { st: 'new' } }).catch(() => {});
    const a = await sb('kans_inbox?st=eq.new&order=id.asc&limit=20&select=id,kind,cust,data,created_at');
    return send(res, 200, { items: a || [] });
  }
  const b = await readBody(req);
  const id = +b.id;
  if (!id) return send(res, 400, { error: 'id kerak' });
  if (b.claim) {
    const r = await sb(`kans_inbox?id=eq.${id}&st=eq.new`, { method: 'PATCH', prefer: 'return=representation', body: { st: 'work', done_at: new Date().toISOString() } });
    return send(res, 200, { ok: !!(r && r.length) });
  }
  const st = b.st === 'ok' ? 'ok' : 'rej';
  const r = await sb(`kans_inbox?id=eq.${id}`, { method: 'PATCH', prefer: 'return=representation', body: { st, reason: b.reason || null, res: b.res || null, done_at: new Date().toISOString() } });
  if (st === 'rej' && r && r[0] && r[0].kind !== 'profile') await tgCust(r[0].cust, `❗ So‘rovingiz qabul qilinmadi: ${b.reason || 'sabab ko‘rsatilmagan'}`).catch(() => {});
  send(res, 200, { ok: true });
});
