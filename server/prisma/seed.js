import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Idempotent seed — safe to run on every startup. Uses upsert/guards so it never duplicates.
export async function seed(prisma) {
  // Categories (predefined list, bilingual EN/RU).
  const categoryNames = [
    { name: "Personal Information", nameRu: "Личная информация" },
    { name: "Certification", nameRu: "Сертификаты" },
    { name: "Domain Knowledge", nameRu: "Предметная область" },
    { name: "Soft Skills", nameRu: "Гибкие навыки" },
    { name: "Technical Skills", nameRu: "Технические навыки" },
  ];
  const categories = {};
  for (const { name, nameRu } of categoryNames) {
    const c = await prisma.category.upsert({ where: { name }, update: { nameRu }, create: { name, nameRu } });
    categories[name] = c.id;
  }

  // Built-in "Me" attributes — always exist, recruiters cannot delete. Bilingual labels.
  const builtins = [
    { name: "First Name", nameRu: "Имя", type: "STRING", category: "Personal Information" },
    { name: "Last Name", nameRu: "Фамилия", type: "STRING", category: "Personal Information" },
    { name: "Location", nameRu: "Местоположение", type: "STRING", category: "Personal Information" },
    { name: "Personal Photo", nameRu: "Фотография", type: "IMAGE", category: "Personal Information" },
  ];
  for (const b of builtins) {
    await prisma.attribute.upsert({
      where: { name: b.name },
      update: { builtin: true, nameRu: b.nameRu },
      create: { name: b.name, nameRu: b.nameRu, type: b.type, categoryId: categories[b.category], builtin: true },
    });
  }

  // Library attributes (bilingual names + SELECT option labels aligned by index).
  const library = [
    { name: "IELTS Score", nameRu: "Балл IELTS", type: "NUMERIC", category: "Certification", minValue: 0, maxValue: 9 },
    { name: "English Level", nameRu: "Уровень английского", type: "SELECT", category: "Soft Skills",
      options: ["A1", "A2", "B1", "B2", "C1", "C2"], optionsRu: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    { name: "GPA", nameRu: "Средний балл (GPA)", type: "NUMERIC", category: "Certification", minValue: 0, maxValue: 4 },
    { name: "Remote Work Availability", nameRu: "Готовность к удалёнке", type: "BOOLEAN", category: "Soft Skills" },
    { name: "Presentation Skills", nameRu: "Навыки презентации", type: "SELECT", category: "Soft Skills",
      options: ["Basic", "Intermediate", "Advanced"], optionsRu: ["Базовый", "Средний", "Продвинутый"] },
    { name: "Summary", nameRu: "О себе", type: "TEXT", category: "Personal Information" },
    { name: "Availability Date", nameRu: "Дата готовности", type: "DATE", category: "Personal Information" },
    { name: "Employment Period", nameRu: "Период работы", type: "PERIOD", category: "Domain Knowledge" },
    { name: "Years of Experience", nameRu: "Лет опыта", type: "NUMERIC", category: "Technical Skills", minValue: 0, maxValue: 50 },
  ];
  for (const a of library) {
    await prisma.attribute.upsert({
      where: { name: a.name },
      update: { nameRu: a.nameRu, optionsRu: a.optionsRu || [] },
      create: {
        name: a.name,
        nameRu: a.nameRu,
        type: a.type,
        categoryId: categories[a.category],
        options: a.options || [],
        optionsRu: a.optionsRu || [],
        minValue: a.minValue ?? null,
        maxValue: a.maxValue ?? null,
      },
    });
  }

  // Site branding (single row). Created once; admin edits it later.
  await prisma.siteSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // Admin with a ready-to-use email + password login.
  const adminEmail = process.env.ADMIN_EMAIL || "admin@cv.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { roles: ["ADMIN"], passwordHash, emailConfirmed: true },
    create: { email: adminEmail, name: "Administrator", roles: ["ADMIN"], passwordHash, emailConfirmed: true },
  });

  // Demo recruiter + candidate (also with passwords so they can log in).
  await prisma.user.upsert({
    where: { email: "recruiter@cv.local" },
    update: { roles: ["RECRUITER"] },
    create: {
      email: "recruiter@cv.local", name: "Rita Recruiter", roles: ["RECRUITER"],
      passwordHash: await bcrypt.hash("recruiter123", 10), emailConfirmed: true,
    },
  });
  await prisma.user.upsert({
    where: { email: "candidate@cv.local" },
    update: {},
    create: {
      email: "candidate@cv.local", name: "Cody Candidate", roles: ["CANDIDATE"],
      passwordHash: await bcrypt.hash("candidate123", 10), emailConfirmed: true,
    },
  });

  // Sample position (guarded so it is created only once).
  const existing = await prisma.position.findFirst({ where: { title: "Business Analyst" } });
  if (!existing) {
    const ielts = await prisma.attribute.findUnique({ where: { name: "IELTS Score" } });
    const english = await prisma.attribute.findUnique({ where: { name: "English Level" } });
    const summary = await prisma.attribute.findUnique({ where: { name: "Summary" } });
    const pos = await prisma.position.create({
      data: {
        title: "Business Analyst",
        titleRu: "Бизнес-аналитик",
        shortDescription: "Analyzes business needs and documents requirements.",
        shortDescriptionRu: "Анализирует потребности бизнеса и документирует требования.",
        isPublic: true,
        maxProjects: 3,
      },
    });
    await prisma.positionAttribute.createMany({
      data: [
        { positionId: pos.id, attributeId: ielts.id, order: 0 },
        { positionId: pos.id, attributeId: english.id, order: 1 },
        { positionId: pos.id, attributeId: summary.id, order: 2 },
      ],
    });
  }

  // Backfill bilingual fields on the sample position (idempotent — sample is created only once).
  await prisma.position.updateMany({
    where: { title: "Business Analyst" },
    data: { titleRu: "Бизнес-аналитик", shortDescriptionRu: "Анализирует потребности бизнеса и документирует требования." },
  });

  return { adminEmail, adminPassword };
}

// Allow running directly: `node prisma/seed.js`.
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("seed.js")) {
  const prisma = new PrismaClient();
  seed(prisma)
    .then((r) => console.log("Seed complete. Admin:", r.adminEmail))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
