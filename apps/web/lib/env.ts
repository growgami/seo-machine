import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().default(""),
    GOOGLE_CLIENT_ID: z.string().default(""),
    GOOGLE_CLIENT_SECRET: z.string().default(""),
    BETTER_AUTH_SECRET: z.string().default("not-used-vercel-handles-auth"),
  },

  client: {
    NEXT_PUBLIC_BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
    NEXT_PUBLIC_AXIOM_TOKEN: z.string().default(""),
    NEXT_PUBLIC_AXIOM_DATASET: z.string().default(""),
    NEXT_PUBLIC_API_CLIENT_URL: z.string().default("http://localhost:3050"),
    NEXT_PUBLIC_API_AUTH_KEY: z.string().default(""),
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().default("dxt7zkpkl"),
  },

  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    NEXT_PUBLIC_BETTER_AUTH_URL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
    NEXT_PUBLIC_AXIOM_TOKEN: process.env.NEXT_PUBLIC_AXIOM_TOKEN,
    NEXT_PUBLIC_AXIOM_DATASET: process.env.NEXT_PUBLIC_AXIOM_DATASET,
    NEXT_PUBLIC_API_CLIENT_URL: process.env.NEXT_PUBLIC_API_CLIENT_URL,
    NEXT_PUBLIC_API_AUTH_KEY: process.env.NEXT_PUBLIC_API_AUTH_KEY,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME:
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  },
});
