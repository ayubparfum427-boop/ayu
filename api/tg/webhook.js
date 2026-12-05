// Telegram webhook: /start -> do'kon tugmasi; /start admin_<kod> -> rahbar chatini ulash
const { getDoc, send, wrap, tg, kvGet, kvSet, readBody } = require('../_lib');
module.exports = wrap(async (req, res) => {
  const hook = await kvGet('hook_secret', null);
  if (!hook || req.headers['x-telegram-bot-api-secret-token'] !== hook) return send(res, 401, { ok: false });
  const up = await readBody(req);
  const m = up && up.message;
  if (!m || !m.chat) return send(res, 200, { ok: true });
  const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const text = String(m.text || '');
  const d = await getDoc().catch(() => null);
  const shop = (d && d.doc.shop && d.doc.shop.name) || 'Do‘kon';
  if (text.startsWith('/start admin_')) {
    const code = await kvGet('admin_code', null);
    if (code && text.trim() === `/start admin_${code}`) {
      const list = await kvGet('admin_chats', []);
      if (!list.includes(m.chat.id)) { list.push(m.chat.id); await kvSet('admin_chats', list.slice(-5)); }
      await tg('sendMessage', { chat_id: m.chat.id, text: `✅ Bu chat ${shop} rahbar xabarlariga ulandi. Yangi buyurtma va to‘lovlar shu yerga keladi.` });
      return send(res, 200, { ok: true });
    }
  }
  if (text.startsWith('/start') || text) {
    await tg('sendMessage', {
      chat_id: m.chat.id,
      text: `Assalomu alaykum! ${shop} onlayn do‘koniga xush kelibsiz.\nMahsulotlarni ko‘rish va buyurtma berish uchun pastdagi tugmani bosing.`,
      reply_markup: { inline_keyboard: [[{ text: '🛍 Do‘konni ochish', web_app: { url: `${host}/?tg=1` } }]] },
    });
  }
  send(res, 200, { ok: true });
});
