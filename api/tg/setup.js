// Rahbar: botni sozlash (webhook, menyu tugmasi) va admin ulash havolasi
const crypto = require('crypto');
const { getDoc, auth, readBody, send, wrap, tg, kvGet, kvSet, BOT } = require('../_lib');
module.exports = wrap(async (req, res) => {
  const p = auth(req, 's');
  if (!p) return send(res, 401, { error: 'Qayta kiring' });
  const d = await getDoc();
  const u = d && (d.doc.users || []).find((x) => x.id === p.id);
  if (!u || u.role !== 'rahbar') return send(res, 403, { error: 'Faqat rahbar' });
  if (!BOT) return send(res, 200, { ok: false, noToken: true });
  const me = await tg('getMe');
  if (!me || !me.ok) return send(res, 200, { ok: false, error: 'Bot tokeni noto‘g‘ri' });
  const b = await readBody(req);
  const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  let code = await kvGet('admin_code', null);
  if (!code || b.newCode) { code = crypto.randomBytes(9).toString('base64url'); await kvSet('admin_code', code); }
  let hook = await kvGet('hook_secret', null);
  if (!hook) { hook = crypto.randomBytes(18).toString('base64url'); await kvSet('hook_secret', hook); }
  if (b.apply !== false) {
    await tg('setWebhook', { url: `${host}/api/tg/webhook`, secret_token: hook, allowed_updates: ['message'] });
    await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Do‘kon', web_app: { url: `${host}/?tg=1` } } });
    await tg('setMyCommands', { commands: [{ command: 'start', description: 'Do‘konni ochish' }] });
    const nm = d && d.doc.shop && d.doc.shop.name;
    if (nm) await tg('setMyShortDescription', { short_description: `${nm} — onlayn buyurtma` }).catch(() => {});
  }
  const admins = await kvGet('admin_chats', []);
  send(res, 200, { ok: true, bot: me.result.username, adminLink: `https://t.me/${me.result.username}?start=admin_${code}`, admins: (admins || []).length });
});
