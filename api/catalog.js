// Ommaviy katalog: login sahifasi va mini ilova uchun (mijoz/xodim ma'lumotlarisiz)
const { getDoc, pubSnap, send, wrap } = require('./_lib');
module.exports = wrap(async (req, res) => {
  const d = await getDoc();
  if (!d) return send(res, 200, { empty: true });
  send(res, 200, { json: JSON.stringify(pubSnap(d.doc)), at: d.at });
});
