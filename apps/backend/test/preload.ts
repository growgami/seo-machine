/**
 * Test Preload Script
 *
 * This file runs BEFORE any test files are loaded.
 * It sets mock environment variables so that `env.ts` doesn't throw
 * when it evaluates during module loading.
 *
 * These are test-safe dummy values—they don't connect to real services.
 */

// Set NODE_ENV to test mode
process.env.NODE_ENV = "test";

// Database
process.env.REDIS_URL = "redis://localhost:6379";

// AI Providers (fake keys for tests)
process.env.SYNTHETIC_OPENAI_API_KEY = "test-openai-key";
process.env.OPENROUTER_API_KEY = "test-openrouter-key";
process.env.CEREBRAS_API_KEY = "test-cerebras-key";
process.env.EXA_API_KEY = "test-exa-key";
process.env.PARALLEL_API_KEY = "test-parallel-key";
process.env.PERPLEXITY_API_KEY = "test-perplexity-key";

// Logging (disabled in tests)
process.env.AXIOM_TOKEN = "test-axiom-token";
process.env.AXIOM_DATASET = "test-dataset";

// Google AI
process.env.GOOGLE_AI_STUDIO_KEY = "test-google-ai-key";

// Cloudinary
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-cloudinary-key";
process.env.CLOUDINARY_API_SECRET = "test-cloudinary-secret";

// Auth
process.env.API_AUTH_KEY = "test-auth-key-for-testing";

console.log("✅ Test preload: Environment variables mocked");
