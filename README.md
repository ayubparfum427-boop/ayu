# Kanselyariya ERP

Kanselyariya do'koni uchun ERP + onlayn buyurtma ilovasi (rahbar paneli, mijoz ilovasi, Telegram mini ilova).

- `index.html` + `img/` — ilova (statik)
- `api/` — Vercel serverless funksiyalari (Supabase service key orqali, brauzerga kalit berilmaydi)
  - `login`, `doc` — xodimlar: PIN orqali kirish, token bilan to'liq hujjat
  - `catalog` — ommaviy katalog (mijoz ma'lumotlarisiz)
  - `me`, `act` — mijoz: o'z ma'lumotlari, buyurtma/to'lov so'rovlari navbatga (`kans_inbox`)
  - `inbox` — xodim ilovasi navbatni avtomatik import qiladi
  - `tg/auth`, `tg/webhook`, `tg/setup`, `tg/send` — Telegram mini ilova va bot

## Vercel o'zgaruvchilari
- `SUPABASE_URL` (yoki `NEXT_PUBLIC_SUPABASE_URL`)
- `SUPABASE_SERVICE_ROLE_KEY` — maxfiy
- `APP_SECRET` — maxfiy, token imzosi
- `TELEGRAM_BOT_TOKEN` — maxfiy, BotFather tokeni
