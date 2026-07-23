// Generates a full developer documentation PDF (in Russian) with an architecture diagram.
// Run: node scripts/gen-docs.js   (from the server/ directory)
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "../../Документация-разработчика.pdf");

const FONT_R = "C:/Windows/Fonts/arial.ttf";
const FONT_B = "C:/Windows/Fonts/arialbd.ttf";

const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
doc.registerFont("R", FONT_R);
doc.registerFont("B", FONT_B);
doc.pipe(fs.createWriteStream(OUT));

const PAGE_W = doc.page.width;
const M = 50;
const CW = PAGE_W - M * 2; // content width
const ACCENT = "#0d6efd";
const DARK = "#212529";
const MUTED = "#6c757d";
const LIGHT = "#f1f3f5";

// ---- helpers ----------------------------------------------------------------
function ensureSpace(h) {
  if (doc.y + h > doc.page.height - M) doc.addPage();
}
function h1(text) {
  doc.addPage();
  doc.font("B").fontSize(20).fillColor(ACCENT).text(text, M, M);
  doc.moveTo(M, doc.y + 4).lineTo(M + CW, doc.y + 4).strokeColor(ACCENT).lineWidth(2).stroke();
  doc.moveDown(1).fillColor(DARK);
}
function h2(text) {
  ensureSpace(40);
  doc.moveDown(0.6);
  doc.font("B").fontSize(14).fillColor(DARK).text(text);
  doc.moveDown(0.3);
}
function p(text) {
  ensureSpace(30);
  doc.font("R").fontSize(10.5).fillColor(DARK).text(text, { align: "left", lineGap: 2 });
  doc.moveDown(0.3);
}
function bullets(items) {
  doc.font("R").fontSize(10.5).fillColor(DARK);
  for (const it of items) {
    ensureSpace(20);
    doc.text("•  " + it, { indent: 8, lineGap: 2 });
  }
  doc.moveDown(0.3);
}
function code(text) {
  doc.font("R").fontSize(9.5);
  const h = doc.heightOfString(text, { width: CW - 16 }) + 12;
  ensureSpace(h + 6);
  const y = doc.y;
  doc.roundedRect(M, y, CW, h, 4).fill(LIGHT);
  doc.fillColor("#0b5") .font("R").fontSize(9.5).fillColor("#1a4d2e").text(text, M + 8, y + 6, { width: CW - 16 });
  doc.y = y + h + 6;
  doc.fillColor(DARK);
}

// Simple table with wrapped cells and zebra rows.
function table(headers, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  const scale = CW / total;
  const w = widths.map((x) => x * scale);
  const pad = 4;

  const drawRow = (cells, isHeader) => {
    doc.font(isHeader ? "B" : "R").fontSize(isHeader ? 9.5 : 9);
    const heights = cells.map((c, i) => doc.heightOfString(String(c), { width: w[i] - pad * 2 }));
    const rh = Math.max(...heights) + pad * 2;
    ensureSpace(rh);
    const y = doc.y;
    if (isHeader) doc.rect(M, y, CW, rh).fill(ACCENT);
    else if (rowIndex % 2 === 1) doc.rect(M, y, CW, rh).fill("#f8f9fa");
    let x = M;
    for (let i = 0; i < cells.length; i++) {
      doc.fillColor(isHeader ? "#fff" : DARK).font(isHeader ? "B" : "R").fontSize(isHeader ? 9.5 : 9)
        .text(String(cells[i]), x + pad, y + pad, { width: w[i] - pad * 2 });
      x += w[i];
    }
    doc.y = y + rh;
    doc.fillColor(DARK);
  };

  let rowIndex = 0;
  drawRow(headers, true);
  for (const r of rows) { drawRow(r, false); rowIndex++; }
  doc.moveDown(0.5);
}

// Box for the architecture diagram.
function box(x, y, w, h, title, lines, fill = "#ffffff", stroke = ACCENT) {
  doc.roundedRect(x, y, w, h, 6).fillAndStroke(fill, stroke);
  doc.fillColor(DARK).font("B").fontSize(10).text(title, x + 8, y + 7, { width: w - 16 });
  if (lines && lines.length) {
    doc.font("R").fontSize(8).fillColor(MUTED).text(lines.join("\n"), x + 8, y + 22, { width: w - 16, lineGap: 1 });
  }
  doc.fillColor(DARK);
}
function arrow(x1, y1, x2, y2, label) {
  doc.moveTo(x1, y1).lineTo(x2, y2).strokeColor(MUTED).lineWidth(1.2).stroke();
  // arrowhead
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const s = 5;
  doc.moveTo(x2, y2)
    .lineTo(x2 - s * Math.cos(ang - 0.4), y2 - s * Math.sin(ang - 0.4))
    .lineTo(x2 - s * Math.cos(ang + 0.4), y2 - s * Math.sin(ang + 0.4))
    .fill(MUTED);
  if (label) {
    doc.font("R").fontSize(7.5).fillColor(MUTED)
      .text(label, Math.min(x1, x2) - 10, (y1 + y2) / 2 - 4, { width: Math.abs(x2 - x1) + 60, align: "center" });
  }
  doc.fillColor(DARK);
}

// ============================================================================
// ТИТУЛ
// ============================================================================
doc.font("B").fontSize(30).fillColor(ACCENT).text("CV Management System", M, 180);
doc.font("B").fontSize(18).fillColor(DARK).text("Документация для разработчика");
doc.moveDown(0.5);
doc.font("R").fontSize(12).fillColor(MUTED).text(
  "Веб-платформа управления резюме: библиотека атрибутов, позиции-шаблоны и автоматическая генерация CV."
);
doc.moveDown(2);
doc.font("R").fontSize(11).fillColor(DARK).text("Стек: Node.js · Express · Prisma · PostgreSQL · React · Vite · Socket.io · Bootstrap");
doc.text("Версия: 1.0.0");
doc.text("Интерфейс: полная локализация RU/EN, светлая/тёмная тема, современная дизайн-система, адаптив");
doc.text("Развёртывание: dev (npm run dev) или production через PM2; авто-миграция и seed при старте");

// ============================================================================
// 1. ОБЗОР
// ============================================================================
h1("1. Обзор системы");
p("CV Management System — веб-приложение для рекрутинга. Рекрутеры создают «Позиции» (шаблоны резюме с произвольным набором атрибутов). Кандидаты ведут единый переиспользуемый профиль и на его основе автоматически генерируют резюме (CV) под конкретные позиции. Рекрутеры просматривают резюме, ищут кандидатов, ставят лайки и участвуют в обсуждениях.");
h2("Три ключевые функции (killer features)");
bullets([
  "Библиотека атрибутов — атрибут описывается один раз и переиспользуется в профилях, позициях и резюме.",
  "Кастомизируемые позиции-шаблоны — рекрутер собирает шаблон CV из атрибутов библиотеки, задаёт правила доступа.",
  "Автогенерация CV — резюме собирается динамически из данных профиля кандидата и требований позиции.",
]);
h2("Роли пользователей");
bullets([
  "Кандидат (CANDIDATE) — ведёт профиль, заполняет атрибуты, создаёт CV, участвует в обсуждениях.",
  "Рекрутер (RECRUITER) — управляет общей библиотекой атрибутов и позициями, смотрит CV (только чтение), лайкает.",
  "Администратор (ADMIN) — полный доступ, управление пользователями, брендинг сайта; действует как владелец любой страницы.",
  "Неавторизованный — регистрация/вход, просмотр позиций и публичной статистики.",
]);

// ============================================================================
// 2. АРХИТЕКТУРА (ДИАГРАММА)
// ============================================================================
h1("2. Архитектура");
p("Приложение состоит из двух частей — SPA-клиента (React) и сервера (Express), которые общаются по HTTP (REST /api) и WebSocket (Socket.io). Сервер работает с PostgreSQL через ORM Prisma и обращается к внешним сервисам (Cloudinary, OAuth-провайдеры, SMTP).");

// Диаграмма
const dTop = doc.y + 10;
// Клиент
box(M + 90, dTop, CW - 180, 54, "Браузер — Клиент (React SPA)",
  ["Vite dev-сервер :5173 (в production раздаётся Express-ом из client/dist)",
   "react-bootstrap, react-router, i18next, socket.io-client"], "#eef4ff");

// Стрелки клиент -> сервер
arrow(M + CW / 2, dTop + 54, M + CW / 2, dTop + 92, "");
doc.font("R").fontSize(7.5).fillColor(MUTED).text("HTTP /api (cookie-сессия)  ·  WebSocket /socket.io", M + 90, dTop + 66, { width: CW - 180, align: "center" });

// Сервер (большой бокс)
const srvY = dTop + 96;
const srvH = 120;
box(M + 40, srvY, CW - 80, srvH, "Сервер — Node.js + Express  (порт :4000)", [], "#ffffff");
// подмодули внутри сервера
const subY = srvY + 28;
const subW = (CW - 80 - 50) / 4;
const subs = [
  ["Passport", ["Google / GitHub", "Local (email+пароль)"]],
  ["REST-роуты", ["/api/* контроллеры", "валидация, права"]],
  ["Socket.io", ["обсуждения", "realtime"]],
  ["Prisma ORM", ["доступ к БД", "миграции"]],
];
subs.forEach((s, i) => box(M + 50 + i * (subW + 6.5), subY, subW, 70, s[0], s[1], "#f6f9ff"));
doc.font("R").fontSize(7.5).fillColor(MUTED).text("express-session (хранилище в Postgres) · helmet · rate-limit · Swagger /api/docs (Basic Auth)", M + 50, srvY + srvH - 14, { width: CW - 100 });

// Стрелка сервер -> БД
const dbY = srvY + srvH + 34;
arrow(M + CW / 2, srvY + srvH, M + CW / 2, dbY, "");
box(M + CW / 2 - 110, dbY, 220, 46, "PostgreSQL (порт :5432)", ["Данные + хранилище сессий", "Полнотекстовый поиск (tsvector + GIN)"], "#eafaf1", "#20c997");

// Внешние сервисы (справа)
const extX = M + CW - 150;
box(extX, srvY - 6, 150, 34, "Cloudinary (опц.)", ["изображения, если заданы ключи"], "#fff7e6", "#fd7e14");
box(extX, srvY + 34, 150, 34, "Google / GitHub", ["OAuth 2.0"], "#fff7e6", "#fd7e14");
box(extX, srvY + 74, 150, 34, "SMTP", ["подтверждение email"], "#fff7e6", "#fd7e14");
arrow(M + CW - 80, srvY + 20, extX, srvY + 12, "");
arrow(M + CW - 80, srvY + 50, extX, srvY + 50, "");
arrow(M + CW - 80, srvY + 80, extX, srvY + 88, "");

doc.y = dbY + 60;
doc.moveDown(1);
h2("Потоки данных");
bullets([
  "Аутентификация: клиент → /api/auth/* → Passport → сессия в cookie (httpOnly) → сессия хранится в Postgres.",
  "CRUD-операции: React-страницы → api.js (fetch с credentials) → /api/* → Prisma → PostgreSQL.",
  "Realtime-обсуждения: клиент подключается к Socket.io, входит в комнату position:<id>; новый пост рассылается всем.",
  "Изображения — ДВА режима, переключаются переменной ENABLE_CLOUDINARY_UPLOAD (клиент узнаёт режим из GET /main/config). false: кнопка «Загрузить» шлёт файл на POST /api/uploads (multer, до 5 МБ, только png/jpeg/gif/webp), файл ложится в server/uploads под случайным именем, в БД пишется только URL /uploads/<файл>. true: зона drag-n-drop грузит файл напрямую в Cloudinary — на сервер изображение не попадает вовсе (если ключи Cloudinary не заданы, поле вырождается в ввод URL).",
  "Фотография профиля: встроенный атрибут «Personal Photo» при сохранении зеркалится в User.photoUrl, поэтому загруженное фото становится аватаром в резюме, публичном профиле и обсуждениях.",
  "Поиск: /api/search выполняет параметризованный SQL с websearch_to_tsquery по функциональным GIN-индексам.",
]);

// ============================================================================
// 3. МОДУЛИ И БИБЛИОТЕКИ
// ============================================================================
h1("3. Технологический стек и модули");
h2("Backend (server/)");
table(["Модуль", "Назначение"], [
  ["express", "HTTP-сервер и маршрутизация /api"],
  ["@prisma/client, prisma", "ORM и миграции для PostgreSQL"],
  ["pg", "прямой доступ к Postgres (авто-создание БД при старте)"],
  ["passport (+ google-oauth20, github2, local)", "аутентификация: соц-сети и email/пароль"],
  ["express-session, connect-pg-simple", "сессии, хранимые в Postgres"],
  ["socket.io", "WebSocket для обсуждений в реальном времени"],
  ["bcryptjs", "хеширование паролей"],
  ["helmet, express-rate-limit", "заголовки безопасности и защита от брутфорса"],
  ["multer", "приём загружаемых изображений (POST /api/uploads)"],
  ["cloudinary", "опциональная выгрузка изображений в облако вместо локальной папки"],
  ["nodemailer", "отправка писем подтверждения email"],
  ["pdfkit, qrcode", "экспорт CV в PDF с QR-кодом; генерация этой документации"],
  ["swagger-ui-express", "документация API на /api/docs (под Basic Auth)"],
], [40, 60]);

h2("Frontend (client/)");
table(["Модуль", "Назначение"], [
  ["react, react-dom", "UI-библиотека"],
  ["vite", "сборка и dev-сервер"],
  ["react-router-dom", "маршрутизация страниц SPA"],
  ["react-bootstrap, bootstrap", "UI-компоненты и адаптивная вёрстка, светлая/тёмная тема"],
  ["@fontsource-variable/inter", "современный шрифт Inter (офлайн, без CDN)"],
  ["i18next, react-i18next", "локализация интерфейса (RU/EN, полный перевод)"],
  ["@uiw/react-md-editor, react-markdown", "редактирование и рендер Markdown"],
  ["react-select", "поле ввода тегов с автодополнением"],
  ["react-tagcloud", "облако технологических тегов на главной"],
  ["socket.io-client", "клиент WebSocket для обсуждений"],
  ["react-icons", "иконки"],
], [40, 60]);

// ============================================================================
// 4. ПОРТЫ И ЗАПУСК
// ============================================================================
h1("4. Порты, окружение и запуск");
h2("Порты");
table(["Порт", "Сервис"], [
  ["5173", "Vite dev-сервер (клиент) — проксирует /api и /socket.io на :4000"],
  ["4000", "Express-сервер (API, Socket.io, Swagger, в production — раздача SPA)"],
  ["5432", "PostgreSQL"],
], [20, 80]);

h2("Ключевые переменные окружения (server/.env)");
table(["Переменная", "Назначение"], [
  ["DATABASE_URL", "строка подключения к Postgres"],
  ["PORT / CLIENT_URL", "порт сервера / адрес клиента для CORS"],
  ["SESSION_SECRET", "секрет подписи сессионной cookie"],
  ["NODE_ENV", "development | production (в prod: Secure-cookie)"],
  ["REQUIRE_EMAIL_CONFIRMATION", "true = подтверждение email обязательно; false = необязательно"],
  ["ENABLE_DEV_LOGIN", 'по умолчанию "false" — вход без пароля отключён и эндпоинт не создаётся'],
  ["ADMIN_EMAIL / ADMIN_PASSWORD", "учётка администратора, создаётся при старте"],
  ["GOOGLE_/GITHUB_CLIENT_ID/SECRET", "OAuth-провайдеры"],
  ["ENABLE_CLOUDINARY_UPLOAD", 'true = drag-n-drop прямо в Cloudinary; false (по умолчанию) = кнопка «Загрузить» в server/uploads'],
  ["CLOUDINARY_CLOUD_NAME / UPLOAD_PRESET", "ключи для режима Cloudinary (unsigned upload preset)"],
  ["SMTP_*", "SMTP для писем подтверждения"],
  ["SWAGGER_USER / SWAGGER_PASSWORD", "Basic Auth для /api/docs"],
], [45, 55]);

h2("Предварительные требования");
bullets([
  "Node.js 18+ (проверено на v24) и npm (или pnpm/yarn).",
  "PostgreSQL 12+ запущен локально; известен пароль пользователя (обычно postgres).",
  "Git — опционально.",
]);

h2("Шаг 1. Установка зависимостей (в каких папках)");
p("Зависимости ставятся в ТРЁХ местах: в корне (G:/hr — только concurrently для параллельного запуска), в server/ (бэкенд) и в client/ (фронтенд). Проще всего одной командой из корня:");
code("cd G:/hr\nnpm run install:all   # = npm install (корень) + npm --prefix server install + npm --prefix client install");
p("Либо вручную, заходя в каждую папку по отдельности:");
code([
  "cd G:/hr        && npm install     # корень (concurrently)",
  "cd G:/hr/server && npm install     # бэкенд (express, prisma, passport, socket.io, ...)",
  "cd G:/hr/client && npm install     # фронтенд (react, vite, bootstrap, i18next, ...)",
].join("\n"));
p("Если используете pnpm — те же папки, команда pnpm install (в каждой из трёх). Аналогично для yarn (yarn install). Смешивать менеджеры в одном проекте не рекомендуется (используйте один lock-файл).");
code([
  "# вариант с pnpm",
  "cd G:/hr        && pnpm install",
  "cd G:/hr/server && pnpm install",
  "cd G:/hr/client && pnpm install",
].join("\n"));
p("Prisma-клиент генерировать вручную НЕ нужно: точка входа сервера (src/bootstrap.js) перед загрузкой приложения вызывает ensurePrismaClient() и сама запускает prisma generate, если сгенерированного клиента ещё нет ИЛИ файл schema.prisma новее него. Проверка занимает миллисекунды, поэтому при обычном старте ничего не генерируется заново. Ручная команда, если понадобится: cd server && npx prisma generate.");

h2("Шаг 2. Настройка окружения");
p("Скопируйте server/.env.example в server/.env и укажите как минимум пароль Postgres в DATABASE_URL. Остальные переменные (OAuth, Cloudinary, SMTP) необязательны — приложение работает и без них.");
code('DATABASE_URL="postgresql://postgres:ВАШ_ПАРОЛЬ@localhost:5432/cvdb?schema=public"');
p("Базу данных создавать вручную НЕ нужно — сервер создаёт её сам при первом старте (см. ниже).");

h2("Шаг 3. Запуск в режиме разработки");
p("Из корня одной командой поднимаются оба процесса (сервер :4000 + Vite :5173) через concurrently:");
code("cd G:/hr\nnpm run dev");
p("Или по отдельности в двух терминалах:");
code("cd G:/hr/server && npm run dev   # только бэкенд (node --watch-path=./src)\ncd G:/hr/client && npm run dev   # только фронтенд (vite)");
p("Что происходит при старте сервера автоматически (идемпотентно, повторный запуск ничего не дублирует):");
bullets([
  "ensurePrismaClient() — генерирует Prisma-клиент, если его нет или схема новее (src/bootstrap.js, до загрузки приложения);",
  "ensureDatabase() — создаёт базу cvdb, если её ещё нет;",
  "prisma migrate deploy — применяет непринятые миграции;",
  "ensureSearchIndexes() — создаёт функциональные GIN-индексы для полнотекстового поиска;",
  "seed() — категории, встроенные атрибуты, библиотека, демо-пользователи, строка брендинга.",
]);
p("Важно про режим разработки: наблюдение ограничено папкой src (node --watch-path=./src). Раньше --watch следил и за node_modules, которые изменяет prisma migrate deploy при старте, — сервер перезапускал сам себя, попадал на ещё занятый порт и падал с сообщением «Failed running 'src/index.js'». Дополнительно index.js повторяет попытку прослушивания порта при EADDRINUSE и логирует необработанные исключения вместо остановки процесса.");
p("Откройте http://localhost:5173. Учётные записи по умолчанию — в CREDENTIALS.md (admin@cv.local / admin123).");

h2("Шаг 4. Production через PM2");
p("В production Express дополнительно раздаёт собранный клиент (client/dist), поэтому достаточно ОДНОГО процесса на API и UI. Команды из корня:");
code([
  "npm install -g pm2          # однократно, если PM2 не установлен",
  "cd G:/hr",
  "npm run pm2:start           # npm run build (сборка клиента) + pm2 start ecosystem.config.cjs",
  "npm run pm2:logs            # логи",
  "npm run pm2:restart         # перезапуск",
  "npm run pm2:stop            # остановка",
].join("\n"));
p("Приложение будет доступно на http://localhost:4000 (и API, и интерфейс).");

h2("Полезные команды");
table(["Команда (из корня)", "Действие"], [
  ["npm run install:all", "установить зависимости во всех папках"],
  ["npm run dev", "запуск dev: сервер + клиент"],
  ["npm run build", "собрать клиент в client/dist"],
  ["npm run pm2:start / :stop / :restart / :logs", "управление production через PM2"],
  ["npm run docs", "перегенерировать этот PDF"],
  ["cd server && npm run seed", "повторно выполнить seed вручную"],
  ["cd server && npx prisma studio", "визуальный просмотр БД"],
], [42, 58]);

// ============================================================================
// 5. СТРУКТУРА ПРОЕКТА
// ============================================================================
h1("5. Структура проекта");
code([
  "G:/hr",
  "├─ package.json            корневые скрипты (dev, build, pm2:*)",
  "├─ ecosystem.config.cjs    конфигурация PM2",
  "├─ CREDENTIALS.md          все логины/пароли",
  "├─ server/",
  "│  ├─ prisma/schema.prisma  модель данных",
  "│  ├─ prisma/seed.js        идемпотентное наполнение",
  "│  ├─ prisma/migrations/    миграции (0_init, add_bilingual)",
  "│  ├─ uploads/              загруженные изображения (создаётся сама, вне git)",
  "│  └─ src/",
  "│     ├─ bootstrap.js       ТОЧКА ВХОДА: prisma generate при необходимости → index.js",
  "│     ├─ index.js           Express, сессии, Passport, Socket.io, авто-миграция и seed",
  "│     ├─ prisma.js          singleton Prisma-клиента",
  "│     ├─ auth/passport.js   стратегии Google/GitHub/Local",
  "│     ├─ middleware/        auth (роли), basicAuth (Swagger)",
  "│     ├─ lib/               attributeValue, accessRules, badges, mailer, ensurePrismaClient",
  "│     ├─ routes/            контроллеры /api/*",
  "│     └─ docs/openapi.js    OpenAPI-спека",
  "└─ client/",
  "   └─ src/",
  "      ├─ main.jsx           точка входа React",
  "      ├─ App.jsx            маршруты + guard по ролям",
  "      ├─ api.js             обёртка fetch (credentials, ошибки)",
  "      ├─ i18n.js            словари RU/EN",
  "      ├─ auth/AuthContext   пользователь, тема, язык",
  "      ├─ branding/          контекст брендинга (название, логотип, favicon)",
  "      ├─ components/        Layout, Discussion, пикеры, вкладки и т.п.",
  "      └─ pages/             Home, Positions, Profile, CvPage, Admin, ...",
].join("\n"));

// ============================================================================
// 6. МОДЕЛЬ ДАННЫХ
// ============================================================================
h1("6. Модель данных (Prisma / PostgreSQL)");
p("Хранение строго реляционное — CV НЕ сериализуются в JSON. Атрибуты лежат в одной таблице и ссылаются из других. Значение атрибута кандидата — единственное «мастер-значение» (AttributeValue), которое переиспользуется и профилем, и всеми резюме. Правка значения в CV меняет значение в профиле.");
table(["Таблица", "Назначение"], [
  ["User", "пользователи, роли (массив), локаль, тема, пароль (для local-auth)"],
  ["AuthIdentity", "связка соц-идентичностей (provider + providerId) с User"],
  ["Category", "предопределённые категории атрибутов"],
  ["Attribute", "атрибут библиотеки: имя (уникально), тип, опции, встроенный, тюнинг (regex/длина/диапазон)"],
  ["AttributeValue", "МАСТЕР-значение (userId+attributeId, уникально) с версией для оптимистической блокировки"],
  ["Project / Tag / ProjectTag", "проекты кандидата и их технологические теги"],
  ["Position", "позиция-шаблон: заголовок, описание, публичность, макс. проектов, версия"],
  ["PositionAttribute", "какие атрибуты входят в шаблон позиции"],
  ["PositionAccessRule", "правила доступа (атрибут + оператор + значение)"],
  ["PositionProjectTag", "теги для отбора проектов в CV"],
  ["Cv", "резюме (userId+positionId, уникально); hidden при потере доступа"],
  ["Like", "лайк рекрутера к CV (уникально на пару)"],
  ["DiscussionPost", "сообщения обсуждения позиции (append-only)"],
  ["SiteSetting", "брендинг сайта (название, заголовок, логотип, favicon)"],
], [32, 68]);
h2("Типы атрибутов");
p("STRING (строка), TEXT (Markdown), IMAGE (URL в облаке), NUMERIC (число), DATE (дата), PERIOD (диапазон дат), BOOLEAN (флажок), SELECT (выпадающий список). Значение каждого типа хранится в своей типизированной колонке AttributeValue (см. lib/attributeValue.js).");

// ============================================================================
// 7. ЭНДПОИНТЫ API
// ============================================================================
h1("7. Эндпоинты API");
p("Все пути начинаются с /api. Доступ: — публичный, A — требуется вход, R — рекрутер, ADM — админ (админ имеет доступ ко всему).");

h2("Аутентификация — routes/auth.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /auth/providers", "—", "какие провайдеры включены + политика email"],
  ["POST /auth/login", "—", "вход по email/паролю"],
  ["POST /auth/register", "—", "регистрация (с подтверждением email, если включено)"],
  ["GET /auth/confirm", "—", "подтверждение email по токену"],
  ["GET /auth/google | /github", "—", "OAuth-редирект"],
  ["POST /auth/logout", "A", "выход"],
], [38, 12, 50]);

h2("Пользователи и настройки — routes/users.js, settings.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /users/me", "—", "текущий пользователь сессии"],
  ["PUT /users/me/settings", "A", "сохранить локаль/тему"],
  ["GET /users/:id/public", "A", "публичный профиль (ссылки из обсуждений)"],
  ["GET /users", "ADM", "список пользователей"],
  ["PUT /users/:id/roles | /block", "ADM", "назначить роли / заблокировать"],
  ["DELETE /users/:id", "ADM", "удалить пользователя"],
  ["GET /users/:id/badges[.svg]", "A/—", "ачивки: JSON / скачиваемая SVG-панель"],
  ["GET /settings", "—", "брендинг сайта"],
  ["PUT /settings", "ADM", "изменить брендинг (название, логотип, favicon)"],
], [40, 12, 48]);

h2("Атрибуты — routes/attributes.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /attributes", "A", "поиск: q (префикс), categoryId, recent"],
  ["GET /attributes/categories", "A", "список категорий (name + nameRu)"],
  ["POST/PUT/DELETE /attributes/categories[/:id]", "R", "управление категориями (удаление — если пуста)"],
  ["GET /attributes/operators/:type", "A", "допустимые операторы для типа"],
  ["POST /attributes", "R", "создать атрибут (имя уникально)"],
  ["PUT /attributes/:id", "R", "изменить (оптимистическая блокировка)"],
  ["DELETE /attributes/:id", "R", "удалить (кроме встроенных)"],
], [42, 10, 48]);

h2("Позиции — routes/positions.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /positions", "—", "список (таблица); для кандидата — флаг доступности"],
  ["GET /positions/:id", "—", "детали позиции (атрибуты, правила, теги)"],
  ["POST /positions", "R", "создать"],
  ["POST /positions/:id/duplicate", "R", "дублировать шаблон"],
  ["PUT /positions/:id", "R", "изменить (оптимистическая блокировка)"],
  ["DELETE /positions/:id", "R", "удалить"],
  ["GET /positions/:id/cvs", "R", "список CV этой позиции"],
  ["GET /positions/:id/export.csv", "R", "CSV-экспорт всех CV позиции"],
], [42, 10, 48]);

h2("Профиль и проекты — routes/profile.js, projects.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /profile[/:userId]", "A", "профиль (Me/Info/Projects); чужой — только админ"],
  ["PUT /profile/user", "A", "изменить имя/фото (оптимистическая блокировка); кнопка «Сохранить» в профиле"],
  ["POST /profile/attributes", "A", "добавить атрибут из библиотеки в Info"],
  ["DELETE /profile/attributes/:id", "A", "убрать атрибут (кроме встроенных)"],
  ["PUT /profile/value", "A", "сохранение значения: автосейв каждые 6 с И кнопки «Сохранить» (версия, валидация тюнинга)"],
  ["GET /projects/tags", "A", "автодополнение тегов"],
  ["POST/PUT/DELETE /projects", "A", "CRUD проектов кандидата"],
], [42, 10, 48]);

h2("Резюме, лайки, обсуждения — routes/cvs.js, likes.js, discussions.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["POST /cvs", "A", "создать/сгенерировать CV для позиции"],
  ["GET /cvs/mine", "A", "мои резюме"],
  ["GET /cvs/:id", "A", "рендер CV (владелец/админ — правка, рекрутер — чтение); отдаёт canEdit и canDelete"],
  ["DELETE /cvs/:id", "A", "удалить: кандидат — своё резюме, админ — любое; рекрутеру 403"],
  ["GET /cvs/:id/pdf", "A", "PDF-экспорт с QR-кодом"],
  ["GET/POST/DELETE /likes/:cvId", "R", "лайк CV (по одному от рекрутера)"],
  ["GET /discussions/:positionId", "A", "сообщения (хронологически)"],
  ["POST /discussions/:positionId", "A", "добавить сообщение (+ рассылка WebSocket)"],
], [42, 10, 48]);

h2("Главная и поиск — routes/main.js, search.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["GET /main/stats", "—", "публичная статистика"],
  ["GET /main/latest-positions", "—", "последние позиции"],
  ["GET /main/popular-positions", "—", "топ-5 по числу CV"],
  ["GET /main/tag-cloud", "—", "облако тегов"],
  ["GET /main/config", "—", "публичный конфиг: режим загрузки изображений (cloudinaryEnabled) и ключи"],
  ["GET /search?q=", "A", "полнотекстовый поиск (позиции + CV)"],
], [42, 10, 48]);

h2("Загрузка изображений — routes/uploads.js");
table(["Метод и путь", "Дост.", "Назначение"], [
  ["POST /uploads", "A", "multipart-поле file: до 5 МБ, только png/jpeg/gif/webp → { url }"],
  ["GET /uploads/:file", "—", "раздача загруженного файла (express.static из server/uploads)"],
], [42, 10, 48]);
p("Имя файла на диске — случайные 16 байт в hex плюс расширение, выведенное из проверенного MIME-типа: имя, присланное клиентом, не используется (защита от подмены пути и опасных расширений). Папка server/uploads лежит вне src, поэтому загрузка файла не вызывает перезапуск dev-сервера, и добавлена в .gitignore. Эти маршруты задействованы только при ENABLE_CLOUDINARY_UPLOAD=\"false\"; при \"true\" клиент грузит файл напрямую в Cloudinary и сервер в загрузке не участвует.");

// ============================================================================
// 8. FRONTEND
// ============================================================================
h1("8. Frontend: страницы и компоненты");
h2("Страницы (client/src/pages)");
table(["Файл", "Назначение"], [
  ["Home.jsx", "главная: статистика, последние/популярные позиции, облако тегов"],
  ["Login.jsx", "вход: Google/GitHub, email/пароль, регистрация (поля всегда пустые, без автоподстановки)"],
  ["Positions.jsx", "таблица позиций"],
  ["PositionView.jsx", "позиция: обзор, список CV, вкладка обсуждения; кнопки CSV/CV"],
  ["PositionEdit.jsx", "редактор позиции: атрибуты, правила доступа, теги"],
  ["Profile.jsx", "профиль: вкладки Me/Info/Projects/CVs, автосейв + кнопка «Сохранить», ачивки"],
  ["AttributeLibrary.jsx", "CRUD атрибутов библиотеки + фильтры + тюнинг полей"],
  ["CvPage.jsx", "резюме: правка «на месте», кнопки «Сохранить резюме» и «Удалить резюме», пустые красным, лайк, PDF"],
  ["Admin.jsx", "админка: брендинг + управление пользователями"],
  ["PublicProfile.jsx / SearchResults.jsx", "публичный профиль / результаты поиска"],
], [35, 65]);
h2("Ключевые компоненты и контексты");
table(["Файл", "Назначение"], [
  ["auth/AuthContext.jsx", "текущий пользователь, тема (data-bs-theme), смена языка, роли"],
  ["branding/BrandingContext.jsx", "загрузка настроек бренда, установка title и favicon"],
  ["components/Layout.jsx", "шапка: навигация, ГЛОБАЛЬНЫЙ ПОИСК, переключатели темы и языка"],
  ["components/AttributeValueInput.jsx", "ввод значения по типу атрибута (общий для профиля и CV)"],
  ["components/AttributePicker.jsx", "выбор атрибута: префикс, недавние, категория"],
  ["components/TagInput.jsx", "теги с автодополнением (react-select)"],
  ["components/ImageUpload.jsx", "два режима по ENABLE_CLOUDINARY_UPLOAD: кнопка «Загрузить» (локально) или drag-n-drop в Cloudinary"],
  ["components/Discussion.jsx", "обсуждение через Socket.io"],
  ["components/BrandingSettings.jsx", "редактор бренда в админке"],
], [35, 65]);

// ============================================================================
// 9. КЛЮЧЕВЫЕ МЕХАНИКИ
// ============================================================================
h1("9. Ключевые механики");
h2("Автосохранение, ручное сохранение и оптимистическая блокировка");
p("Профиль сохраняется автоматически каждые 6 секунд (не на каждое нажатие), значения в резюме — с задержкой 800 мс после последнего изменения. Автосохранение дополнено ЯВНЫМИ кнопками: «Сохранить» в шапке профиля (Profile.jsx → saveNow) и «Сохранить резюме» на странице CV (CvPage.jsx → saveAll). Обе используют тот же путь записи, что и автосейв: кнопка профиля вызывает тот же flush(), а кнопка резюме сбрасывает отложенные таймеры и записывает все накопленные правки сразу. Отдельного эндпоинта для них нет — дублирующейся логики сохранения не возникает. Каждая блокируемая запись (значение, атрибут, позиция, профиль) имеет числовое поле version. Сохранение шлёт текущую версию; сервер обновляет запись только если версия совпала (updateMany WHERE id AND version), увеличивает версию и возвращает новую. При несовпадении — HTTP 409, клиент показывает предупреждение и загружает актуальные данные. Реализация: pages/Profile.jsx (flush), routes/profile.js.");
h2("Генерация CV");
p("При создании CV из позиции атрибуты позиции добавляются в профиль кандидата (пустыми, если их ещё нет). Страница CV подставляет мастер-значения из профиля; пустые поля выделяются красным. Правка «на месте» пишет в мастер-значение профиля (routes/cvs.js + PUT /profile/value). Рекрутер видит CV только для чтения, админ может править. Проекты фильтруются по тегам позиции и ограничиваются maxProjects.");
h2("Правила доступа к позициям");
p("Позиция публичная (для всех) либо ограниченная набором правил (атрибут + оператор + значение), которые должны выполняться ВСЕ. Операторы зависят от типа атрибута. Движок: lib/accessRules.js. При потере доступа уже созданные CV не удаляются, а скрываются (hidden).");
h2("Полнотекстовый поиск");
p("routes/search.js использует параметризованный SQL с websearch_to_tsquery по функциональным GIN-индексам (создаются при старте в index.js: position_fts, user_name_fts, attrvalue_fts) — без полного сканирования таблиц. Рекрутеры также ищут по CV (имя кандидата и текстовые значения атрибутов).");
h2("Обсуждения в реальном времени");
p("Socket.io: клиент входит в комнату position:<id>. Новый пост сохраняется и рассылается в комнату событием discussion:new (обновление у всех за 2–5 с). Сообщения только добавляются в конец; для рекрутеров имя автора — ссылка на публичный профиль.");

// ============================================================================
// 10. ЛОКАЛИЗАЦИЯ, ТЕМА, БРЕНДИНГ
// ============================================================================
h1("10. Локализация, тема, дизайн и брендинг");
h2("Где меняется язык (RU/EN)");
bullets([
  "Переключатель в ШАПКЕ (components/Layout.jsx) — выпадающий список с иконкой 🌐 (English / Русский).",
  "Словари переводов: client/src/i18n.js — вложенные ресурсы en и ru (разделы nav, common, roles, login, profile, positionView, cvPage и т.д.).",
  "Логика смены: AuthContext.setLocale() — вызывает i18n.changeLanguage(), сохраняет в localStorage и на сервере (PUT /users/me/settings).",
  "ПОЛНЫЙ перевод: все страницы и компоненты используют t() — кнопки, формы, вкладки, бейджи, модалки, сообщения, роли. Хардкод-строк в интерфейсе не осталось.",
  "Переводится только интерфейс; пользовательский контент (описания проектов, значения атрибутов) не переводится.",
]);
h2("Тема (светлая/тёмная)");
p("Переключатель в шапке (иконка солнца/луны). AuthContext.toggleTheme() ставит атрибут data-bs-theme на <html> (механизм тем Bootstrap 5.3), сохраняет выбор в localStorage и на сервере.");
h2("Дизайн-система");
p("client/src/styles.css — единая дизайн-система поверх Bootstrap: шрифт Inter, CSS-токены (цвета/тени/радиусы/градиенты) для светлой и тёмной темы, стеклянная шапка (backdrop blur), брендовый градиент, карточки с тенями и hover-подъёмом, градиентные кнопки, поля с свечением при фокусе, современные таблицы/вкладки/бейджи/модалки. Анимации: fadeInUp при смене страницы (key по маршруту в Layout), pop у карточек, стаггер-появление сеток; учитывается prefers-reduced-motion. Полная адаптивность (брейкпоинты для планшета/телефона).");
h2("Брендинг сайта");
p("Админ на странице Admin меняет название приложения, заголовок вкладки, логотип и favicon (BrandingSettings.jsx → PUT /api/settings). BrandingContext загружает /api/settings и применяет их: document.title, <link rel=icon>, логотип и название в навбаре. Логотип/favicon можно заменить (загрузка/URL) или удалить; текстовые поля — сбросить к значениям по умолчанию.");

// ============================================================================
// 11. БЕЗОПАСНОСТЬ
// ============================================================================
h1("11. Безопасность");
bullets([
  "helmet — заголовки безопасности; CORS ограничен CLIENT_URL с credentials.",
  "express-rate-limit на /api/auth — защита от перебора паролей.",
  "Сессионная cookie httpOnly + sameSite=lax; Secure в production.",
  "Пароли — bcrypt; токен подтверждения — crypto.randomBytes.",
  "Вход без пароля (dev-login) удалён из интерфейса, а ENABLE_DEV_LOGIN=\"false\" — маршрут вообще не регистрируется и отвечает 404. Иначе он позволял бы получить админ-сессию без пароля.",
  "Загрузка файлов: только авторизованным, не более 5 МБ, белый список MIME (png/jpeg/gif/webp), имя файла генерируется сервером — клиентское имя не используется.",
  "Поля логина и пароля не подставляются автоматически (пустые значения + autocomplete=off/new-password), тестовые учётки в интерфейсе не показываются.",
  "SQL — параметризован (Prisma.sql); имя БД в CREATE DATABASE — по белому списку.",
  "Защита CSV от formula injection; Markdown без raw-HTML (нет XSS); SVG экранируется.",
  "Swagger /api/docs закрыт HTTP Basic Auth (SWAGGER_USER/PASSWORD).",
  "Проверки прав/IDOR: значения пишутся только через профиль (владелец/админ), регистрация всегда роль CANDIDATE.",
  "Удаление резюме: разрешено владельцу-кандидату и администратору (рекрутер получает 403). Кнопка на странице CV показывается по флагу canDelete, который сервер вычисляет тем же правилом, что проверяет при удалении, — интерфейс не может «разрешить» больше, чем API.",
]);

// ============================================================================
// 12. БОНУСНЫЕ ФУНКЦИИ И ДОКИ
// ============================================================================
h1("12. Дополнительные функции и документация");
bullets([
  // "PDF-экспорт резюме с QR-кодом обратно на страницу CV (routes/cvs.js, pdfkit + qrcode).",
  "Email-регистрация с подтверждением (nodemailer; без SMTP ссылка выводится в консоль/ответ).",
  "Ачивки/бейджи с генерацией SVG-панели, скачиваемой с профиля (lib/badges.js).",
  "Тюнинг полей: ограничение длины, regex, диапазон чисел — валидируется на сервере (lib/attributeValue.js).",
  "CSV/Excel-экспорт всех резюме позиции (routes/positions.js).",
  // "Swagger UI: http://localhost:4000/api/docs — логин/пароль в файле CREDENTIALS.md.",
]);
h2("Учётные записи (по умолчанию)");
table(["Роль / сервис", "Логин", "Пароль"], [
  ["Администратор", "admin@cv.local", "admin123"],
  ["Рекрутер", "recruiter@cv.local", "recruiter123"],
  ["Кандидат", "candidate@cv.local", "candidate123"],
  ["Swagger (Basic Auth)", "docs", "docs123"],
], [40, 35, 25]);
p("Значения меняются в server/.env. Полный список — в CREDENTIALS.md.");

// footer with page numbers
const range = doc.bufferedPageRange();
for (let i = 0; i < range.count; i++) {
  doc.switchToPage(i);
  doc.font("R").fontSize(8).fillColor(MUTED)
    .text(`CV Management System — документация разработчика   ·   стр. ${i + 1} из ${range.count}`,
      M, doc.page.height - 35, { width: CW, align: "center" });
}

doc.end();
console.log("PDF written to", OUT);
