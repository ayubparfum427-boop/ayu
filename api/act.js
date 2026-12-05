// Mijoz amali: buyurtma, to'lov so'rovi, profil, PIN -> navbat (inbox)
const { getDoc, sb, auth, readBody, send, wrap, tgAdmin, hashPin } = require('./_lib');
const som = (n) => Math.round(+n || 0).toLocaleString('ru-RU').replace(/,/g, ' ') + ' so‘m';
module.exports = wrap(async (req, res) => {
  const p = auth(req, 'c');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  if (req.method !== 'POST') return send(res, 405, { error: 'POST kerak' });
  const b = await readBody(req);
  const kind = b.kind;
  if (!['order', 'req', 'profile', 'pin'].includes(kind)) return send(res, 400, { error: 'Noma’lum amal' });
  const size = JSON.stringify(b.data || {}).length;
  if (size > 1_500_000) return send(res, 413, { error: 'Fayl juda katta' });
  // spamdan himoya: bir mijoz 1 daqiqada 6 tadan ko'p emas
  const recent = await sb(`kans_inbox?cust=eq.${encodeURIComponent(p.id)}&created_at=gte.${new Date(Date.now() - 60e3).toISOString()}&select=id`);
  if (recent && recent.length >= 6) return send(res, 429, { error: 'Juda tez. Birozdan so‘ng urining' });
  if (kind === 'pin') {
    const pin = String((b.data || {}).pin || '');
    if (!/^\d{4,6}$/.test(pin)) return send(res, 400, { error: 'PIN 4–6 raqam bo‘lsin' });
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    await sb('kans_auth?on_conflict=cust', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { cust: p.id, salt, pin: hashPin(pin, salt), updated_at: new Date().toISOString() } });
    return send(res, 200, { ok: true });
  }
  const row = await sb('kans_inbox', { method: 'POST', prefer: 'return=representation', body: { kind, cust: p.id, data: b.data || {} } });
  // rahbarga Telegram xabari
  try {
    const d = await getDoc();
    const c = d && (d.doc.custs || []).find((x) => x.id === p.id);
    const nm = c ? c.name : ((b.data && b.data.name) || 'Yangi mijoz');
    if (kind === 'order') {
      const lines = ((b.data.args || [])[1] || []).map((l) => {
        const pr = d && (d.doc.prods || []).find((x) => x.id === l.pid);
        return `• ${pr ? pr.name : l.pid} — ${l.qty} ${l.u || ''}`;
      }).join('\n');
      const dl = (b.data.args || [])[2] || {};
      await tgAdmin(`🛒 Yangi buyurtma\n${nm}\n${lines}\nJami: ${som(b.data.total)}\nTo‘lov: ${(b.data.args || [])[3] || ''}\nYetkazish: ${dl.type === 'taxi' ? 'taxi' : 'olib ketadi'}\n\nIlovani oching — buyurtma avtomatik qo‘shiladi.`);
    } else if (kind === 'req') {
      const o = (b.data.args || [])[1] || {};
      await tgAdmin(`💳 To‘lov tasdiqlash kutmoqda\n${nm}: ${som(o.amt)} (${o.m === 'qr' ? 'QR kod' : o.m === 'karta' ? 'karta' : o.m})${o.img ? '\nChek rasmi biriktirilgan' : ''}`);
    }
  } catch (e) {}
  send(res, 200, { ok: true, id: row && row[0] && row[0].id });
});
