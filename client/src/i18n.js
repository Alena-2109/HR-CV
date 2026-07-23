import i18n from "i18next";
import { initReactI18next } from "react-i18next";

// UI languages: English + Russian. Only UI strings are translated (not user content).
const en = {
  appName: "CV Management",
  nav: { home: "Home", positions: "Positions", profile: "Profile", library: "Attribute Library", admin: "Admin", login: "Sign in", logout: "Sign out", search: "Search…", theme: "Theme" },
  common: {
    title: "Title", description: "Description", name: "Name", email: "Email", password: "Password",
    save: "Save", cancel: "Cancel", edit: "Edit", delete: "Delete", add: "Add", remove: "Remove", create: "Create", reset: "Reset",
    none: "None", yes: "Yes", no: "No", present: "present", updated: "Updated", likes: "Likes", status: "Status",
    position: "Position", candidate: "Candidate", readOnly: "Read-only", empty: "empty", saved: "Saved", saving: "Saving…",
    type: "Type", category: "Category", min: "Min", max: "Max", access: "Access", public: "Public", restricted: "Restricted",
    cvCount: "CVs", accessible: "Accessible", roles: "Roles", blocked: "Blocked", users: "Users", send: "Send",
    active: "active", hidden: "hidden", noAccess: "no access", exists: "exists", builtIn: "built-in", all: "All categories",
  },
  roles: { CANDIDATE: "Candidate", RECRUITER: "Recruiter", ADMIN: "Administrator" },
  home: {
    cvsLast24h: "CVs in last 24h", totalPositions: "Positions", totalCandidates: "Candidates", totalRecruiters: "Recruiters", totalCvs: "Submitted CVs",
    latestPositions: "Latest Positions", popularPositions: "Most Popular Positions", tagCloud: "Technology Tags",
  },
  login: {
    signIn: "Sign in", tabLogin: "Login", tabRegister: "Register", tabRegisterHr: "Register as HR",
    createAccount: "Create account", createHrAccount: "Create HR account",
    hrHint: "This account will have recruiter (HR) rights.",
    passwordMin: "Password (min 6)",
    mustConfirm: "You must confirm your email before signing in.",
    createdCanSignIn: "Account created — you can sign in now.",
    createdDevConfirm: "Account created. (Dev) Confirm here:",
    createdCheckEmail: "Account created. Check your email to confirm.",
    emailConfirmed: "Email confirmed — you can sign in now.",
  },
  positions: { newPosition: "New Position" },
  positionView: {
    overview: "Overview", discussion: "Discussion", attributesTemplate: "Attributes (template)",
    accessRules: "Access rules", publicAll: "Public — accessible to all.", restrictedNoRules: "Restricted, no rules.",
    maxProjects: "Max projects in CV", projectTags: "Project tags", noCvs: "No CVs yet.",
    signInToParticipate: "Sign in to participate.", exportCsv: "Export CSV", createCv: "Create CV",
  },
  positionEdit: {
    newTitle: "New Position", editTitle: "Edit Position", maxProjectsLabel: "Max projects in CV", shortDesc: "Short description",
    publicLabel: "Public (accessible to all authenticated users)", attributesCvTemplate: "Attributes (CV template)",
    addAttribute: "Add attribute", accessRulesAllPass: "Access rules (all must pass)", addRule: "Add rule",
    projectTagsLabel: "Project tags (select relevant projects into the CV)",
    versionConflict: "Version conflict — someone edited this position. Reload and retry.", addAttributesFirst: "Add attributes first.",
  },
  profile: {
    me: "Me", info: "Info", projects: "Projects", myCvs: "My CVs", infoHint: "Attributes selected from the library.",
    noAttributes: "No attributes yet.", addAttribute: "Add attribute",
    conflict: "This record was changed elsewhere. Reloaded latest.",
  },
  projectsTab: {
    hint: "Your projects (used to generate CVs).", addProject: "Add project", newProject: "New project", editProject: "Edit project",
    projectName: "Project name",
    from: "From", to: "To", descMarkdown: "Description (Markdown)", techTags: "Technology tags",
    confirmDelete: "Delete project?", noProjects: "No projects yet.",
  },
  cvsTab: { hint: "At most one CV per position.", createCv: "Create CV", createCvFor: "Create CV for position", noCvs: "No CVs yet." },
  attributePicker: { title: "Add attribute", lookupPrefix: "Lookup by prefix…", recent: "Recent", noAttributes: "No attributes" },
  attributeLibrary: {
    prefix: "Prefix…", newAttribute: "New attribute", editAttribute: "Edit attribute", nameUnique: "Name — EN (globally unique)",
    nameRu: "Name — RU", options: "Options — EN (comma-separated)", optionsRu: "Options — RU (comma-separated)",
    optionsRuHint: "Same order as EN options.", maxLength: "Max length", regexValidator: "Regex validator", confirmDelete: 'Delete "{{name}}"?',
    categories: "Categories", manageCategories: "Manage categories", categoryNameEn: "Name — EN", categoryNameRu: "Name — RU",
    confirmDeleteCategory: 'Delete category "{{name}}"?',
  },
  imageUpload: { upload: "Upload", uploading: "Uploading…", drop: "Drop image…", dragDrop: "Drag & drop an image, or click", url: "Image URL" },
  tagInput: { placeholder: "Technology tags…" },
  discussion: { noMessages: "No messages yet.", placeholder: "Post a message…" },
  cvPage: {
    saveCv: "Save CV", deleteCv: "Delete CV", confirmDelete: "Delete this CV? This cannot be undone.",
    downloadPdf: "Download PDF", conflict: "This record changed elsewhere. Reloaded latest values.",
    details: "Details", projects: "Projects", noMatchingProjects: "No matching projects.",
    noAttributes: "This position defines no attributes.", invalidValue: "Invalid value",
  },
  admin: { administration: "Administration", users: "Users", roleHint: "Click a role badge to grant/revoke. Click a name to open (and edit) that profile as owner.", confirmDelete: "Delete {{name}}?" },
  branding: {
    siteBranding: "Site branding", appNameLabel: "Application name (navbar)", headerTitleLabel: "Header title (browser tab)",
    logo: "Logo", removeLogo: "Remove logo", favicon: "Favicon", removeFavicon: "Remove favicon", saveBranding: "Save branding",
  },
  search: { results: "Search results", cvs: "CVs", candidate: "Candidate", position: "Position" },
};

const ru = {
  appName: "Управление резюме",
  nav: { home: "Главная", positions: "Позиции", profile: "Профиль", library: "Библиотека атрибутов", admin: "Админ", login: "Войти", logout: "Выйти", search: "Поиск…", theme: "Тема" },
  common: {
    title: "Название", description: "Описание", name: "Имя", email: "Email", password: "Пароль",
    save: "Сохранить", cancel: "Отмена", edit: "Изменить", delete: "Удалить", add: "Добавить", remove: "Убрать", create: "Создать", reset: "Сбросить",
    none: "Нет", yes: "Да", no: "Нет", present: "по наст. время", updated: "Обновлено", likes: "Лайки", status: "Статус",
    position: "Позиция", candidate: "Кандидат", readOnly: "Только чтение", empty: "пусто", saved: "Сохранено", saving: "Сохранение…",
    type: "Тип", category: "Категория", min: "Мин", max: "Макс", access: "Доступ", public: "Публичная", restricted: "Ограниченная",
    cvCount: "Резюме", accessible: "Доступна", roles: "Роли", blocked: "Заблокирован", users: "Пользователи", send: "Отправить",
    active: "активно", hidden: "скрыто", noAccess: "нет доступа", exists: "уже есть", builtIn: "встроенный", all: "Все категории",
  },
  roles: { CANDIDATE: "Кандидат", RECRUITER: "Рекрутер", ADMIN: "Администратор" },
  home: {
    cvsLast24h: "Резюме за 24ч", totalPositions: "Позиции", totalCandidates: "Кандидаты", totalRecruiters: "Рекрутеры", totalCvs: "Отправлено резюме",
    latestPositions: "Последние позиции", popularPositions: "Популярные позиции", tagCloud: "Технологические теги",
  },
  login: {
    signIn: "Вход", tabLogin: "Вход", tabRegister: "Регистрация", tabRegisterHr: "Регистрация HR",
    createAccount: "Создать аккаунт", createHrAccount: "Создать аккаунт HR",
    hrHint: "У этого аккаунта будут права рекрутёра (HR).",
    passwordMin: "Пароль (мин. 6)",
    mustConfirm: "Перед входом нужно подтвердить email.",
    createdCanSignIn: "Аккаунт создан — можно входить.",
    createdDevConfirm: "Аккаунт создан. (Dev) Подтвердите здесь:",
    createdCheckEmail: "Аккаунт создан. Проверьте почту для подтверждения.",
    emailConfirmed: "Email подтверждён — можно входить.",
  },
  positions: { newPosition: "Новая позиция" },
  positionView: {
    overview: "Обзор", discussion: "Обсуждение", attributesTemplate: "Атрибуты (шаблон)",
    accessRules: "Правила доступа", publicAll: "Публичная — доступна всем.", restrictedNoRules: "Ограниченная, без правил.",
    maxProjects: "Макс. проектов в CV", projectTags: "Теги проектов", noCvs: "Резюме пока нет.",
    signInToParticipate: "Войдите, чтобы участвовать.", exportCsv: "Экспорт CSV", createCv: "Создать резюме",
  },
  positionEdit: {
    newTitle: "Новая позиция", editTitle: "Редактирование позиции", maxProjectsLabel: "Макс. проектов в CV", shortDesc: "Краткое описание",
    publicLabel: "Публичная (доступна всем авторизованным)", attributesCvTemplate: "Атрибуты (шаблон CV)",
    addAttribute: "Добавить атрибут", accessRulesAllPass: "Правила доступа (должны выполняться все)", addRule: "Добавить правило",
    projectTagsLabel: "Теги проектов (для отбора проектов в резюме)",
    versionConflict: "Конфликт версий — позицию изменили. Обновите и повторите.", addAttributesFirst: "Сначала добавьте атрибуты.",
  },
  profile: {
    me: "Обо мне", info: "Инфо", projects: "Проекты", myCvs: "Мои резюме", infoHint: "Атрибуты, выбранные из библиотеки.",
    noAttributes: "Атрибутов пока нет.", addAttribute: "Добавить атрибут",
    conflict: "Запись изменена в другом месте. Загружена последняя версия.",
  },
  projectsTab: {
    hint: "Ваши проекты (используются для генерации резюме).", addProject: "Добавить проект", newProject: "Новый проект", editProject: "Редактировать проект",
    projectName: "Название проекта",
    from: "С", to: "По", descMarkdown: "Описание (Markdown)", techTags: "Технологические теги",
    confirmDelete: "Удалить проект?", noProjects: "Проектов пока нет.",
  },
  cvsTab: { hint: "Не более одного резюме на позицию.", createCv: "Создать резюме", createCvFor: "Создать резюме для позиции", noCvs: "Резюме пока нет." },
  attributePicker: { title: "Добавить атрибут", lookupPrefix: "Поиск по префиксу…", recent: "Недавние", noAttributes: "Нет атрибутов" },
  attributeLibrary: {
    prefix: "Префикс…", newAttribute: "Новый атрибут", editAttribute: "Редактировать атрибут", nameUnique: "Имя — EN (глобально уникальное)",
    nameRu: "Имя — RU", options: "Варианты — EN (через запятую)", optionsRu: "Варианты — RU (через запятую)",
    optionsRuHint: "В том же порядке, что и EN.", maxLength: "Макс. длина", regexValidator: "Regex-валидатор", confirmDelete: 'Удалить «{{name}}»?',
    categories: "Категории", manageCategories: "Управление категориями", categoryNameEn: "Название — EN", categoryNameRu: "Название — RU",
    confirmDeleteCategory: 'Удалить категорию «{{name}}»?',
  },
  imageUpload: { upload: "Загрузить", uploading: "Загрузка…", drop: "Отпустите изображение…", dragDrop: "Перетащите изображение или нажмите", url: "URL изображения" },
  tagInput: { placeholder: "Технологические теги…" },
  discussion: { noMessages: "Сообщений пока нет.", placeholder: "Написать сообщение…" },
  cvPage: {
    saveCv: "Сохранить резюме", deleteCv: "Удалить резюме", confirmDelete: "Удалить это резюме? Действие необратимо.",
    downloadPdf: "Скачать PDF", conflict: "Запись изменена в другом месте. Загружены актуальные значения.",
    details: "Данные", projects: "Проекты", noMatchingProjects: "Подходящих проектов нет.",
    noAttributes: "У позиции нет атрибутов.", invalidValue: "Недопустимое значение",
  },
  admin: { administration: "Администрирование", users: "Пользователи", roleHint: "Нажмите на бейдж роли, чтобы выдать/снять. Нажмите на имя, чтобы открыть (и редактировать) профиль как владелец.", confirmDelete: "Удалить {{name}}?" },
  branding: {
    siteBranding: "Брендинг сайта", appNameLabel: "Название приложения (в шапке)", headerTitleLabel: "Заголовок вкладки браузера",
    logo: "Логотип", removeLogo: "Удалить логотип", favicon: "Favicon", removeFavicon: "Удалить favicon", saveBranding: "Сохранить брендинг",
  },
  search: { results: "Результаты поиска", cvs: "Резюме", candidate: "Кандидат", position: "Позиция" },
};

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ru: { translation: ru } },
  lng: localStorage.getItem("locale") || "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
