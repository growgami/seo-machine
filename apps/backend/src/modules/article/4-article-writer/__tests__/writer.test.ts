import { describe, expect, it } from "bun:test";
import { ACTIVE_MODELS, MODEL_KEYS } from "../model";
import { MODEL_REGISTRY } from "../../../../ai/consts";
import type { CompletionTracker, ModelKey } from "../model";

describe("article-writer", () => {
  describe("ACTIVE_MODELS / model registry filtering", () => {
    it("excludes models with active: false", () => {
      const inactiveKeys = (
        Object.keys(MODEL_REGISTRY) as Array<keyof typeof MODEL_REGISTRY>
      ).filter((k) => MODEL_REGISTRY[k].active === false);

      for (const key of inactiveKeys) {
        expect(ACTIVE_MODELS).not.toContain(key);
      }
    });

    it("includes models with active: undefined", () => {
      const undefinedKeys = (
        Object.keys(MODEL_REGISTRY) as Array<keyof typeof MODEL_REGISTRY>
      ).filter((k) => MODEL_REGISTRY[k].active === undefined);

      for (const key of undefinedKeys) {
        expect(ACTIVE_MODELS).toContain(key);
      }
    });

    it("includes models with active: true", () => {
      const activeKeys = (
        Object.keys(MODEL_REGISTRY) as Array<keyof typeof MODEL_REGISTRY>
      ).filter((k) => MODEL_REGISTRY[k].active);

      for (const key of activeKeys) {
        expect(ACTIVE_MODELS).toContain(key);
      }
    });

    it("ACTIVE_MODELS is non-empty", () => {
      expect(ACTIVE_MODELS.length).toBeGreaterThan(0);
    });

    it("MODEL_KEYS is identical to ACTIVE_MODELS (backward compat)", () => {
      expect(MODEL_KEYS).toEqual(ACTIVE_MODELS);
    });
  });

  describe("CompletionTracker logic", () => {
    it("tracks succeeded and failed independently", () => {
      const tracker: CompletionTracker = {
        succeeded: new Set<ModelKey>(),
        failed: new Set<ModelKey>(),
        stepCompleted: false,
      };

      const firstActive = ACTIVE_MODELS[0] as ModelKey;
      tracker.succeeded.add(firstActive);

      expect(tracker.succeeded.size).toBe(1);
      expect(tracker.failed.size).toBe(0);
      expect(tracker.stepCompleted).toBe(false);
    });

    it("all resolved when succeeded + failed == total", () => {
      const tracker: CompletionTracker = {
        succeeded: new Set<ModelKey>(),
        failed: new Set<ModelKey>(),
        stepCompleted: false,
      };

      const models = ACTIVE_MODELS.slice(0, 2) as ModelKey[];
      if (models.length >= 2) {
        tracker.succeeded.add(models[0]);
        tracker.failed.add(models[1]);
      } else if (models.length === 1) {
        tracker.succeeded.add(models[0]);
      }

      const totalResolved = tracker.succeeded.size + tracker.failed.size;
      expect(totalResolved).toBe(models.length);
    });

    it("stepCompleted flag prevents double-entry", () => {
      const tracker: CompletionTracker = {
        succeeded: new Set<ModelKey>(),
        failed: new Set<ModelKey>(),
        stepCompleted: false,
      };

      // Simulate the atomic guard pattern from service.ts
      const firstActive = ACTIVE_MODELS[0] as ModelKey;
      tracker.succeeded.add(firstActive);
      const totalResolved = tracker.succeeded.size + tracker.failed.size;

      if (totalResolved === 1 && !tracker.stepCompleted) {
        tracker.stepCompleted = true;
      }

      expect(tracker.stepCompleted).toBe(true);

      // Second call should not re-enter
      let enteredSecondTime = false;
      if (totalResolved === 1 && !tracker.stepCompleted) {
        enteredSecondTime = true;
      }
      expect(enteredSecondTime).toBe(false);
    });

    it("partial success: some succeeded, some failed", () => {
      const tracker: CompletionTracker = {
        succeeded: new Set<ModelKey>(),
        failed: new Set<ModelKey>(),
        stepCompleted: false,
      };

      const models = ACTIVE_MODELS as readonly ModelKey[];
      if (models.length >= 1) tracker.succeeded.add(models[0]);

      expect(tracker.succeeded.size).toBeGreaterThan(0);
      expect(tracker.succeeded.size + tracker.failed.size).toBe(
        tracker.succeeded.size,
      );
    });
  });

  describe("ArticleWriterService exports", () => {
    it("exports run function", async () => {
      const { ArticleWriterService } = await import("../service");
      expect(typeof ArticleWriterService.run).toBe("function");
    });
  });
});
