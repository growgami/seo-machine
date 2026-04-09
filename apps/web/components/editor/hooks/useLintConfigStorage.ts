"use client";

import type { LintConfig } from "../linting/types";
import { useCallback, useState } from "react";

const STORAGE_KEY = "seo-machine-lint-config";

const DEFAULT_CONFIG: LintConfig = {
  enabledRules: {},
  ruleOptions: {},
};

/**
 * Hook to persist lint configuration to localStorage
 * @param initialConfig - Optional initial config to merge with stored config
 * @returns [config, setConfig] - The current config and a setter function
 */
export function useLintConfigStorage(
  initialConfig?: Partial<LintConfig>,
): [LintConfig, (config: LintConfig) => void] {
  const [config, setConfigState] = useState<LintConfig>(() => {
    // On the server, return default config
    if (typeof window === "undefined") {
      return { ...DEFAULT_CONFIG, ...initialConfig };
    }

    // Try to load from localStorage on initial render
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsedConfig = JSON.parse(stored) as LintConfig;
        // Merge with any initial config (initial config takes precedence)
        return {
          enabledRules: {
            ...parsedConfig.enabledRules,
            ...initialConfig?.enabledRules,
          },
          ruleOptions: {
            ...parsedConfig.ruleOptions,
            ...initialConfig?.ruleOptions,
          },
        };
      }
    } catch (error) {
      console.warn("Failed to load lint config from localStorage:", error);
    }

    return { ...DEFAULT_CONFIG, ...initialConfig };
  });

  // Save to localStorage whenever config changes
  const setConfig = useCallback((newConfig: LintConfig) => {
    setConfigState(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (error) {
      console.warn("Failed to save lint config to localStorage:", error);
    }
  }, []);

  return [config, setConfig];
}

/**
 * Get the storage key used for persistence (useful for testing/debugging)
 */
export function getLintConfigStorageKey(): string {
  return STORAGE_KEY;
}

/**
 * Clear the stored lint config from localStorage
 */
export function clearLintConfigStorage(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn("Failed to clear lint config from localStorage:", error);
    }
  }
}
