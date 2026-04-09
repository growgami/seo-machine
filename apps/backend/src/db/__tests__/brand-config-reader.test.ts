import { describe, expect, it } from "bun:test";

import {
  DEFAULT_BRAND_CONFIG,
  formatBannedWordsList,
  formatRequiredTerminologyList,
} from "@seo-machine/brand-config";

import {
  getBrandConfig,
  getBrandConfigCacheAge,
  invalidateBrandConfig,
} from "../brand-config-reader";

describe("brand-config-reader", () => {
  describe("getBrandConfig fallback", () => {
    it("returns the default brand when DATABASE_URL is unset", async () => {
      // Drop DATABASE_URL so getDb() throws and we hit the fallback path.
      const previous = process.env.DATABASE_URL;
      delete process.env.DATABASE_URL;
      invalidateBrandConfig();

      const brand = await getBrandConfig();
      expect(brand.brandName).toBe(DEFAULT_BRAND_CONFIG.brandName);
      expect(brand.brandUrl).toBe(DEFAULT_BRAND_CONFIG.brandUrl);
      expect(brand.editorialGuidelines.length).toBeGreaterThan(0);

      // restore
      if (previous !== undefined) process.env.DATABASE_URL = previous;
      invalidateBrandConfig();
    });

    it("caches across calls", async () => {
      delete process.env.DATABASE_URL;
      invalidateBrandConfig();
      await getBrandConfig();
      const ageBefore = getBrandConfigCacheAge();
      expect(ageBefore).toBeGreaterThanOrEqual(0);

      await getBrandConfig();
      const ageAfter = getBrandConfigCacheAge();
      expect(ageAfter).toBeGreaterThanOrEqual(ageBefore);
      invalidateBrandConfig();
    });

    it("invalidate clears the cache", async () => {
      delete process.env.DATABASE_URL;
      invalidateBrandConfig();
      await getBrandConfig();
      expect(getBrandConfigCacheAge()).toBeGreaterThanOrEqual(0);
      invalidateBrandConfig();
      expect(getBrandConfigCacheAge()).toBe(-1);
    });
  });
});

describe("brand-config helpers", () => {
  it("formatBannedWordsList quotes each word", () => {
    expect(formatBannedWordsList(["A", "B"])).toBe('"A", "B"');
  });

  it("formatBannedWordsList handles empty", () => {
    expect(formatBannedWordsList([])).toBe("(none specified)");
  });

  it("formatRequiredTerminologyList includes notes", () => {
    expect(
      formatRequiredTerminologyList([
        { term: "onchain", note: "one word" },
        { term: "USD₮" },
      ]),
    ).toBe("onchain (one word), USD₮");
  });
});
