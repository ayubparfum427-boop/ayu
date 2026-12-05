// Mijoz: o'z ma'lumotlari + hali qabul qilinmagan so'rovlari
const { getDoc, sb, auth, custSnap, send, wrap } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const p = auth(req, 'c');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  const d = await getDoc();
  if (!d) return send(res, 404, { error: 'Ma’lumot yo‘q' });
  const pend = await sb(`kans_inbox?cust=eq.${encodeURIComponent(p.id)}&or=(st.in.(new,work),and(st.eq.rej,done_at.gte.${new Date(Date.now()-3*864e5).toISOString()}))&order=id.asc&select=id,kind,data,st,reason,created_at&limit=50`);
  let extra = null;
  if (!(d.doc.custs || []).some((c) => c.id === p.id)) {
    const r = (pend || []).find((x) => x.kind === 'reg');
    if (r) extra = r.data.cust;
  }
  const snap = custSnap(d.doc, p.id, extra);
  if (!snap.custs.length) return send(res, 403, { error: 'Hisob topilmadi', gone: true });
  send(res, 200, { json: JSON.stringify(snap), at: d.at, pending: pend || [] });
});
