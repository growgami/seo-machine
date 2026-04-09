import type { LintContext } from "../../core/types";

import {
  KEYWORD_PREFERENCES,
  keywordPreferencesRule,
} from "../keyword-preferences";
import {
  DEFAULT_BANNED_KEYWORDS,
  noBannedKeywordsRule,
} from "../no-banned-keywords";
import { describe, expect, it } from "bun:test";

function createContext(
  text: string,
  options?: Record<string, unknown>,
): LintContext {
  return {
    fullText: text,
    blockIndex: 0,
    allBlocks: [text],
    options,
  };
}

describe("no-banned-keywords", () => {
  it("detects default banned keyword in text", () => {
    const text = "This is revolutionary technology.";
    const context = createContext(text);
    const issues = noBannedKeywordsRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].ruleId).toBe("no-banned-keywords");
    expect(issues[0].startOffset).toBe(8); // "This is " = 8 chars
    expect(issues[0].endOffset).toBe(21); // "revolutionary" = 13 chars
    expect(issues[0].message).toContain("revolutionary");
  });

  it("matches case-insensitively (REVOLUTIONARY matches)", () => {
    const text = "This is REVOLUTIONARY technology.";
    const context = createContext(text);
    const issues = noBannedKeywordsRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("REVOLUTIONARY");
  });

  it("uses word boundaries (coin does not match inside Bitcoin)", () => {
    const text = "Bitcoin is a cryptocurrency with coins.";
    const context = createContext(text);
    const issues = noBannedKeywordsRule.check(text, context);

    // "Bitcoin", "cryptocurrency", "coins" should not match "coin" as banned
    // Only banned words from DEFAULT_BANNED_KEYWORDS should match
    expect(issues.length).toBe(0);
  });

  it("additionalKeywords config adds to defaults", () => {
    const text = "This is revolutionary and also moonshot.";
    const context = createContext(text, {
      additionalKeywords: ["moonshot"],
    });
    const issues = noBannedKeywordsRule.check(text, context);

    expect(issues.length).toBe(2);
    const ruleIds = issues.map((i) => i.ruleId);
    expect(ruleIds).toEqual(["no-banned-keywords", "no-banned-keywords"]);
    const messages = issues.map((i) => i.message);
    expect(messages.some((m) => m.includes("revolutionary"))).toBe(true);
    expect(messages.some((m) => m.includes("moonshot"))).toBe(true);
  });

  it("keywords config overrides defaults entirely", () => {
    const text = "This is revolutionary but also custom-banned.";
    const context = createContext(text, {
      keywords: ["custom-banned"],
    });
    const issues = noBannedKeywordsRule.check(text, context);

    // Should only find "custom-banned", not "revolutionary"
    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("custom-banned");
  });

  it("detects multiple keywords in text", () => {
    const text = "This revolutionary game-changing disruptive technology.";
    const context = createContext(text);
    const issues = noBannedKeywordsRule.check(text, context);

    expect(issues.length).toBe(3);
  });

  it("has canFormat: false on rule", () => {
    expect(noBannedKeywordsRule.canFormat).toBe(false);
  });

  it("has canFormat: false on all issues", () => {
    const text = "This is revolutionary technology.";
    const context = createContext(text);
    const issues = noBannedKeywordsRule.check(text, context);

    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) {
      expect(issue.canFormat).toBe(false);
    }
  });

  it("exports DEFAULT_BANNED_KEYWORDS array", () => {
    expect(Array.isArray(DEFAULT_BANNED_KEYWORDS)).toBe(true);
    expect(DEFAULT_BANNED_KEYWORDS.length).toBeGreaterThan(0);
    expect(DEFAULT_BANNED_KEYWORDS).toContain("revolutionary");
    expect(DEFAULT_BANNED_KEYWORDS).toContain("game-changing");
  });
});

describe("keyword-preferences", () => {
  it("detects on-chain and suggests onchain", () => {
    const text = "This is on-chain data.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].ruleId).toBe("keyword-preferences");
    expect(issues[0].message).toContain("onchain");
    expect(issues[0].message).toContain("on-chain");
  });

  it("detects off-chain and suggests offchain", () => {
    const text = "Store it off-chain.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("offchain");
    expect(issues[0].message).toContain("off-chain");
  });

  it("matches case-insensitively (On-Chain matches)", () => {
    const text = "On-Chain transactions are fast.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("On-Chain");
  });

  it("preserves case in suggestion (UTILISE suggests USE)", () => {
    const text = "We UTILISE this tool.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("USE");
    expect(issues[0].message).toContain("UTILISE");
  });

  it("preserves title case in suggestion (Utilise suggests Use)", () => {
    const text = "Utilise this method.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(1);
    expect(issues[0].message).toContain("Use");
    expect(issues[0].message).toContain("Utilise");
  });

  it("detects multiple preferences in text", () => {
    const text = "On-chain and off-chain data utilise protocols.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBe(3);
  });

  it("has canFormat: true on rule", () => {
    expect(keywordPreferencesRule.canFormat).toBe(true);
  });

  it("has canFormat: true on all issues", () => {
    const text = "This is on-chain data.";
    const context = createContext(text);
    const issues = keywordPreferencesRule.check(text, context);

    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) {
      expect(issue.canFormat).toBe(true);
    }
  });

  it("has format function that applies preferences", () => {
    expect(keywordPreferencesRule.format).toBeDefined();
  });

  it("format function replaces on-chain with onchain", () => {
    const text = "This is on-chain data.";
    const issue = {
      ruleId: "keyword-preferences",
      ruleName: "Keyword Preferences",
      message: 'Use "onchain" instead of "on-chain"',
      severity: "warning" as const,
      startOffset: 8,
      endOffset: 16,
      canFormat: true,
    };

    const result = keywordPreferencesRule.format?.(text, issue);
    expect(result).toBe("This is onchain data.");
  });

  it("format function preserves case for UTILISE -> USE", () => {
    const text = "We UTILISE this.";
    const issue = {
      ruleId: "keyword-preferences",
      ruleName: "Keyword Preferences",
      message: 'Use "USE" instead of "UTILISE"',
      severity: "warning" as const,
      startOffset: 3,
      endOffset: 10,
      canFormat: true,
    };

    const result = keywordPreferencesRule.format?.(text, issue);
    expect(result).toBe("We USE this.");
  });

  it("format function replaces USDT with USD\u20AE", () => {
    const text = "Pay with USDT tokens.";
    const issue = {
      ruleId: "keyword-preferences",
      ruleName: "Keyword Preferences",
      message: 'Use "USD\u20AE" instead of "USDT"',
      severity: "warning" as const,
      startOffset: 9,
      endOffset: 13,
      canFormat: true,
    };

    const result = keywordPreferencesRule.format?.(text, issue);
    expect(result).toBe("Pay with USD\u20AE tokens.");
  });

  it("exports KEYWORD_PREFERENCES array", () => {
    expect(Array.isArray(KEYWORD_PREFERENCES)).toBe(true);
    expect(KEYWORD_PREFERENCES.length).toBeGreaterThan(0);
  });
});
