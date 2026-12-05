// Telegram mini ilova: initData (+ ixtiyoriy kontakt) -> mijoz tokeni
const { getDoc, sb, sign, np, tgCheck, custSnap, readBody, send, wrap, tgAdmin, BOT } = require('../_lib');
module.exports = wrap(async (req, res) => {
  if (!BOT) return send(res, 503, { error: 'Telegram bot ulanmagan (TELEGRAM_BOT_TOKEN)' });
  const b = await readBody(req);
  const init = tgCheck(b.initData);
  if (!init || !init.user || !init.user.id) return send(res, 401, { error: 'Telegram tekshiruvidan o‘tmadi' });
  const tgId = init.user.id;
  const d = await getDoc();
  if (!d) return send(res, 404, { error: 'Do‘kon hali sozlanmagan' });
  const D = d.doc;
  let link = (await sb(`kans_auth?tg=eq.${tgId}&select=cust,phone,name`))[0];
  let extra = null;
  if (!link || !link.cust) {
    if (!b.contact) return send(res, 200, { need: 'contact', name: [init.user.first_name, init.user.last_name].filter(Boolean).join(' ') });
    const ct = tgCheck(b.contact);
    const cu = ct && ct.contact;
    if (!cu || String(cu.user_id) !== String(tgId)) return send(res, 401, { error: 'Kontakt tasdiqlanmadi' });
    const ph = np(cu.phone_number);
    let c = (D.custs || []).find((x) => x.phone === ph);
    let cid;
    const nm = [cu.first_name, cu.last_name].filter(Boolean).join(' ') || 'Telegram mijoz';
    if (c) cid = c.id;
    else {
      cid = 't' + tgId;
      extra = { id: cid, name: nm, phone: ph, addr: '', type: 'oddiy', limit: 0, nasiya: { on: false, days: (D.rules && D.rules.dueDays) || 30, max: 0 }, status: 'faol', created: Date.now(), tg: tgId };
      const had = await sb(`kans_inbox?cust=eq.${cid}&kind=eq.reg&select=id`);
      if (!had.length) {
        await sb('kans_inbox', { method: 'POST', prefer: 'return=minimal', body: { kind: 'reg', cust: cid, data: { cust: extra } } });
        await tgAdmin(`👤 Yangi mijoz (Telegram): ${nm}, +998 ${ph}`).catch(() => {});
      }
    }
    await sb('kans_auth?on_conflict=cust', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { cust: cid, phone: ph, tg: tgId, name: nm, updated_at: new Date().toISOString() } });
    link = { cust: cid };
  }
  const cid = link.cust;
  if (!extra && !(D.custs || []).some((c) => c.id === cid)) {
    const r = (await sb(`kans_inbox?cust=eq.${cid}&kind=eq.reg&select=data&limit=1`))[0];
    if (r) extra = r.data.cust;
  }
  const snap = custSnap(D, cid, extra);
  if (!snap.custs.length) return send(res, 403, { error: 'Hisob topilmadi. Do‘konga murojaat qiling' });
  if (snap.custs[0].status !== 'faol') return send(res, 403, { error: 'Hisobingiz bloklangan' });
  send(res, 200, { token: sign({ k: 'c', id: cid, tg: tgId }, 30), id: cid, json: JSON.stringify(snap), at: d.at });
});
