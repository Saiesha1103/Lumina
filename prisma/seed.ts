import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { JOURNAL_PROMPTS, VISION_CATEGORIES } from "./seed-data";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  // System categories (userId = null). Postgres treats NULLs as distinct in unique
  // indexes, so upsert manually by slug.
  for (const c of VISION_CATEGORIES) {
    const existing = await db.visionCategory.findFirst({ where: { userId: null, slug: c.slug } });
    if (existing) await db.visionCategory.update({ where: { id: existing.id }, data: c });
    else await db.visionCategory.create({ data: c });
  }

  for (const [i, p] of JOURNAL_PROMPTS.entries()) {
    await db.journalPrompt.upsert({
      where: { text: p.text },
      create: { ...p, sortOrder: i },
      update: { theme: p.theme, sortOrder: i },
    });
  }

  console.log(`Seeded ${VISION_CATEGORIES.length} categories and ${JOURNAL_PROMPTS.length} journal prompts.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
