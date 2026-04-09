import "dotenv/config";

import { DEFAULT_BRAND_CONFIG } from "@seo-machine/brand-config";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { account, article, brandConfig, user } from "@/db/schema";
import { auth } from "@/lib/auth";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const TEST_EMAIL = process.env.SEED_TEST_EMAIL ?? "test@example.com";

async function seedBrandConfig() {
  const existing = await db
    .select()
    .from(brandConfig)
    .where(eq(brandConfig.id, "default"))
    .limit(1);

  if (existing.length > 0) {
    console.log("⚠️  Brand config already exists. Skipping.");
    return;
  }

  await db.insert(brandConfig).values({
    id: "default",
    brandName: DEFAULT_BRAND_CONFIG.brandName,
    brandUrl: DEFAULT_BRAND_CONFIG.brandUrl,
    brandDescription: DEFAULT_BRAND_CONFIG.brandDescription,
    brandVoice: DEFAULT_BRAND_CONFIG.brandVoice,
    targetAudience: DEFAULT_BRAND_CONFIG.targetAudience,
    editorialGuidelines: DEFAULT_BRAND_CONFIG.editorialGuidelines,
    mentalModel: DEFAULT_BRAND_CONFIG.mentalModel,
    bannedWords: DEFAULT_BRAND_CONFIG.bannedWords,
    requiredTerminology: DEFAULT_BRAND_CONFIG.requiredTerminology,
    schemaOrgOrg: DEFAULT_BRAND_CONFIG.schemaOrgOrg,
    publisherPathTemplate: DEFAULT_BRAND_CONFIG.publisherPathTemplate,
    defaultAuthor: DEFAULT_BRAND_CONFIG.defaultAuthor,
    defaultTopics: DEFAULT_BRAND_CONFIG.defaultTopics,
    introFormula: DEFAULT_BRAND_CONFIG.introFormula,
    rubricWeights: DEFAULT_BRAND_CONFIG.rubricWeights,
    updatedBy: "seed",
  });

  console.log("✅ Created default brand config row.");
}

async function seedUser(
  email: string,
  name: string,
  role: string,
  password: string,
) {
  const existing = await db
    .select()
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existing.length > 0) {
    console.log(`⚠️  User ${email} already exists. Skipping.`);
    return existing[0].id;
  }

  const ctx = await auth.$context;
  const hashedPassword = await ctx.password.hash(password);
  const userId = crypto.randomUUID();

  await db.insert(user).values({
    id: userId,
    email,
    name,
    emailVerified: true,
    isVerified: true,
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await db.insert(account).values({
    id: crypto.randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: hashedPassword,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log(`✅ Created user: ${email} (${role})`);
  return userId;
}

async function seedArticles(userId: string) {
  const samples = [
    {
      id: crypto.randomUUID(),
      title: "Getting Started with TypeScript",
      slug: "getting-started-with-typescript",
      content: {
        root: {
          type: "root",
          children: [
            {
              type: "paragraph",
              children: [
                {
                  type: "text",
                  text: "TypeScript is a typed superset of JavaScript that compiles to plain JavaScript.",
                  version: 1,
                },
              ],
              version: 1,
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          version: 1,
        },
      },
      userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: crypto.randomUUID(),
      title: "Understanding React Hooks",
      slug: "understanding-react-hooks",
      content: {
        root: {
          type: "root",
          children: [
            {
              type: "paragraph",
              children: [
                {
                  type: "text",
                  text: "React Hooks let you use state and other React features in function components.",
                  version: 1,
                },
              ],
              version: 1,
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          version: 1,
        },
      },
      userId,
      createdAt: new Date(Date.now() - 86400000),
      updatedAt: new Date(Date.now() - 86400000),
    },
    {
      id: crypto.randomUUID(),
      title: "Building REST APIs with Elysia",
      slug: "building-rest-apis-with-elysia",
      content: {
        root: {
          type: "root",
          children: [
            {
              type: "paragraph",
              children: [
                {
                  type: "text",
                  text: "Elysia is a high-performance Bun web framework with end-to-end type safety.",
                  version: 1,
                },
              ],
              version: 1,
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          version: 1,
        },
      },
      userId,
      createdAt: new Date(Date.now() - 172800000),
      updatedAt: new Date(Date.now() - 172800000),
    },
  ];

  for (const sample of samples) {
    const existing = await db
      .select()
      .from(article)
      .where(eq(article.slug, sample.slug))
      .limit(1);

    if (existing.length > 0) {
      console.log(`⚠️  Article "${sample.title}" already exists. Skipping.`);
      continue;
    }

    await db.insert(article).values(sample);
    console.log(`✅ Created article: ${sample.title}`);
  }
}

async function seed() {
  console.log("🌱 Starting seed...");

  try {
    await seedBrandConfig();
    await seedUser(ADMIN_EMAIL, "Admin", "admin", "Pa$$word!");
    const testUserId = await seedUser(
      TEST_EMAIL,
      "Test User",
      "admin",
      "Pa$$word!",
    );
    if (testUserId) {
      await seedArticles(testUserId);
    }
  } catch (error) {
    console.error("❌ Error seeding:", error);
    process.exit(1);
  }

  console.log("🌱 Seed completed!");
  process.exit(0);
}

seed();
