# XState

Повноекранний фокус-простір із годинником, циклом фокус/перерва, панелями завдань, звуків і нотаток, а також меню персоналізації.

## Запуск

Потрібен Node.js 20 або новіший.

```bash
npm install
npm run dev
```

Production-перевірка: `npm run build`. Список завдань, нотатки, ім'я, формат годинника та завантажене тло зберігаються локально в браузері.
Щоб додати власні фони, покладіть зображення у `public/custom-wallpapers` і перезапустіть dev-сервер або зберіть сайт. Підтримуються PNG, JPG, JPEG, WebP, AVIF і GIF; вони автоматично з'являться у категорії Custom.

## Supabase та деплой

Локальні ключі Supabase зберігайте у `.env.local` (`NEXT_PUBLIC_SUPABASE_URL` і `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Файл виключено з Git.

Щоб опублікувати застосунок на Vercel:

1. Імпортуйте репозиторій `Disdainer0/XState` у Vercel. Платформа автоматично визначить Next.js; залиште стандартні Root Directory та Build Command.
2. У Project Settings → Environment Variables додайте `NEXT_PUBLIC_SUPABASE_URL` і `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` для Production, Preview та Development.
3. Запустіть Deploy. Подальші push у `main` і pull request-и деплоїтимуться Vercel автоматично.
4. Після успішного деплою вимкніть старий GitHub Pages у Settings → Pages, якщо він ще активний.

GitHub Actions workflow запускає lint і production build, але не виконує деплой; деплої керуються інтеграцією репозиторію з Vercel. Middleware оновлює сесію Supabase на серверних запитах.

### Налаштування автентифікації

1. У Supabase Dashboard → SQL Editor виконайте `supabase/migrations/20261227000000_accounts.sql`, потім `supabase/migrations/20261228010000_enable_workspace_realtime.sql`. Друга міграція вмикає Realtime для таблиці робочих просторів і оновлення часу синхронізації.
2. У Authentication → URL Configuration задайте Site URL і додайте URL застосунку та `http://localhost:3000/**` до Redirect URLs.
3. Для Google відкрийте Authentication → Sign In / Providers → Google, увімкніть провайдера та задайте OAuth Client ID і Client Secret. У Google Cloud Console додайте Supabase OAuth callback `https://<project-ref>.supabase.co/auth/v1/callback` до Authorized redirect URIs.
4. Email-реєстрація використовує підтвердження адреси, якщо воно увімкнене у Supabase. Посилання повертає користувача через `/auth/callback`; URL застосунку має бути дозволений у Redirect URLs.
5. У Google Cloud → OAuth consent screen вкажіть публічні адреси документів:
   - Privacy Policy: `https://x-state-puce.vercel.app/privacy`
   - Terms of Service: `https://x-state-puce.vercel.app/terms`

Гостьовий вибір зберігається локально й не показує екран входу після кожного перезавантаження. Під час першого входу дані поточного браузера копіюються в акаунт; подальші зміни синхронізуються з Supabase і доставляються у відкриті вкладки через Realtime без перезавантаження. Якщо в акаунті вже є дані, а локальні дані ще не були пов’язані з цим акаунтом, застосунок запропонує об’єднати їх або використати хмарну версію.

У разі вбудовування XState в Notion сторінка входу відкривається прямим посиланням у новій вкладці браузера, без popup. OAuth callback обмінює PKCE-код на сесію, після чого вона передається в Embed через перевірений `postMessage` handoff. У самому iframe Supabase Auth зберігає сесію в partitioned `localStorage`, а не в third-party cookies; стан React оновлюється через `INITIAL_SESSION`/`SIGNED_IN`. Callback для Supabase залишається `https://<project-ref>.supabase.co/auth/v1/callback`.

## Поточна версія

Це MVP: головний годинник, focus/break таймер, завдання, нотатник, панель звуків із шумом, локальні аудіофайли, налаштування тем, годинника, статистики, цитат і fullscreen. Фони можна обирати з бібліотеки або завантажити власне зображення. Віддалені сцени завантажуються з Unsplash. Supabase Auth підтримує Google OAuth, реєстрацію та вхід через Email, відновлення пароля, гостьовий режим і синхронізацію робочого простору.

NestJS API, мобільні клієнти, Tauri, LiveKit, Redis, R2 і Sentry ще не реалізовані.

 