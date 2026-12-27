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

## Поточна версія

Це MVP: головний годинник, focus/break таймер, завдання, локальний нотатник, панель звуків із шумом, локальні аудіофайли, налаштування тем, годинника, статистики, цитат і fullscreen. Фони можна обирати з бібліотеки або завантажити власне зображення. Віддалені сцени завантажуються з Unsplash. Supabase-клієнти й оновлення сесій підготовлені; інтерфейс автентифікації, схеми таблиць і синхронізація даних ще не реалізовані.

 NestJS API, облікові записи, синхронізація між пристроями, мобільні клієнти, Tauri, LiveKit, PostgreSQL, Redis, R2 і Sentry ще не реалізовані.

 