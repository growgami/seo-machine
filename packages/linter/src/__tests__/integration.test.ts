import type { RuleRegistry } from "../core/registry";

import { lint, lintText } from "../core/engine";
import { format } from "../core/format";
import { createRuleRegistry } from "../core/registry";
import { builtInRules } from "../rules";
import { beforeEach, describe, expect, it } from "bun:test";

describe("linter integration", () => {
  let registry: RuleRegistry;

  beforeEach(() => {
    registry = createRuleRegistry();
    for (const rule of builtInRules) {
      registry.register(rule);
    }
  });

  describe("full lint-format-lint workflow", () => {
    it("format makes text pass lint for fixable issues", () => {
      const input = "hello  world\u2014test  here  ";

      // Step 1: Lint - should find issues
      const initialContext = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };
      const initialIssues = lintText(input, initialContext, { registry });
      expect(initialIssues.length).toBeGreaterThan(0);

      // Step 2: Format - apply all fixes
      const formatResult = format(input, { registry });

      // Step 3: Lint again - no fixable issues should remain
      const finalContext = {
        fullText: formatResult.text,
        blockIndex: 0,
        allBlocks: [formatResult.text],
      };
      const finalIssues = lintText(formatResult.text, finalContext, {
        registry,
      });

      // Filter to fixable issues only
      const fixableIssues = finalIssues.filter((issue) => issue.canFormat);
      expect(fixableIssues).toEqual([]);

      // Verify expected output
      expect(formatResult.text).toBe("hello world - test here");
    });

    it("format applies fixes across multiple iterations", () => {
      const input = "a  b  c  d"; // 3 double-space issues

      const result = format(input, { registry });

      expect(result.text).toBe("a b c d");
      expect(result.iterations).toBe(3);
      expect(result.appliedFixes.length).toBe(3);

      // All fixes were for no-double-spaces
      expect(
        result.appliedFixes.every((f) => f.ruleId === "no-double-spaces"),
      ).toBe(true);
    });
  });

  describe("mixed fixable/unfixable", () => {
    it("fixes fixable issues but leaves unfixable issues flagged", () => {
      const input = "hello  revolutionary world";

      // Initial lint shows both issues
      const initialContext = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };
      const initialIssues = lintText(input, initialContext, { registry });

      const doubleSpaceIssue = initialIssues.find(
        (i) => i.ruleId === "no-double-spaces",
      );
      const bannedKeywordIssue = initialIssues.find(
        (i) => i.ruleId === "no-banned-keywords",
      );

      expect(doubleSpaceIssue).toBeDefined();
      expect(bannedKeywordIssue).toBeDefined();

      // Format fixes only fixable issues
      const result = format(input, { registry });
      expect(result.text).toBe("hello revolutionary world");
      expect(result.appliedFixes.length).toBe(1);
      expect(result.appliedFixes[0].ruleId).toBe("no-double-spaces");

      // Final lint still flags banned keyword
      const finalContext = {
        fullText: result.text,
        blockIndex: 0,
        allBlocks: [result.text],
      };
      const finalIssues = lintText(result.text, finalContext, { registry });

      const remainingBannedKeyword = finalIssues.find(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(remainingBannedKeyword).toBeDefined();
      expect(remainingBannedKeyword?.message).toContain("revolutionary");
    });

    it("keyword-preferences issues are flagged and fixed", () => {
      const input = "We must utilize this on-chain data";

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };
      const issues = lintText(input, context, { registry });

      // Both keyword-preferences issues should be flagged
      const keywordIssues = issues.filter(
        (i) => i.ruleId === "keyword-preferences",
      );
      expect(keywordIssues.length).toBe(2); // "utilize" and "on-chain"

      // Format should fix both keyword preferences
      const result = format(input, { registry });
      expect(result.text).toBe("We must use this onchain data");
      expect(result.appliedFixes.length).toBe(2);
      expect(
        result.appliedFixes.every((f) => f.ruleId === "keyword-preferences"),
      ).toBe(true);
    });
  });

  describe("markdown code blocks", () => {
    it("does NOT touch content inside fenced code blocks", () => {
      const input = `Regular  text here

\`\`\`javascript
const x = "hello  world";  // double-space in code
\`\`\`

More  text after`;

      const result = format(input, { registry });

      // Double-space in code block should NOT be fixed
      expect(result.text).toContain(
        'const x = "hello  world";  // double-space in code',
      );

      // Double-spaces outside code block should be fixed
      expect(result.text).toContain("Regular text here");
      expect(result.text).toContain("More text after");
    });

    it("does NOT touch inline code", () => {
      const input = "Use `console.log('hello  world')` for  debugging";

      const result = format(input, { registry });

      // Inline code double-space preserved
      expect(result.text).toContain("`console.log('hello  world')`");
      // Regular text double-space fixed
      expect(result.text).toContain("for debugging");
    });

    it("does NOT touch URLs in markdown links", () => {
      const input =
        "Check [this link](https://example.com/path?a=1&b=2) and  more";

      const result = format(input, { registry });

      // URL preserved
      expect(result.text).toContain("(https://example.com/path?a=1&b=2)");
      // Double-space outside fixed
      expect(result.text).toContain("and more");
    });
  });

  describe("configurable banned keywords", () => {
    it("flags additional keywords passed in config", () => {
      const input = "We use proprietary blockchain technology";

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      // Without additional keywords
      const issuesDefault = lintText(input, context, { registry });
      const defaultBanned = issuesDefault.filter(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(defaultBanned.length).toBe(0); // "proprietary" is not in default list

      // With additional keywords in config
      const issuesWithConfig = lintText(input, context, {
        registry,
        config: {
          ruleOptions: {
            "no-banned-keywords": {
              additionalKeywords: ["proprietary"],
            },
          },
        },
      });

      const configBanned = issuesWithConfig.filter(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(configBanned.length).toBe(1);
      expect(configBanned[0].message).toContain("proprietary");
    });

    it("allows overriding entire keywords list", () => {
      const input = "revolutionary blockchain-powered";

      const context = {
        fullText: input,
        blockIndex: 0,
        allBlocks: [input],
      };

      // Default list includes both
      const issuesDefault = lintText(input, context, { registry });
      const defaultBanned = issuesDefault.filter(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(defaultBanned.length).toBe(2);

      // Override with custom list that only has one
      const issuesWithOverride = lintText(input, context, {
        registry,
        config: {
          ruleOptions: {
            "no-banned-keywords": {
              keywords: ["revolutionary"], // Only this, not blockchain-powered
            },
          },
        },
      });

      const overrideBanned = issuesWithOverride.filter(
        (i) => i.ruleId === "no-banned-keywords",
      );
      expect(overrideBanned.length).toBe(1);
      expect(overrideBanned[0].message).toContain("revolutionary");
    });
  });

  describe("lint function (multi-block)", () => {
    it("lints multiple blocks", () => {
      const blocks = ["hello  world", "goodbye  there"];

      const result = lint(blocks, { registry });

      // Should find issues in both blocks
      expect(result.issues.length).toBe(2);
      expect(result.issues[0].ruleId).toBe("no-double-spaces");
      expect(result.issues[1].ruleId).toBe("no-double-spaces");
    });

    it("handles empty blocks array", () => {
      const result = lint([], { registry });

      expect(result.issues).toEqual([]);
    });
  });

  describe("edge cases", () => {
    it("handles very long text", () => {
      const longText = "hello  world ".repeat(1000);

      // Should not timeout or crash
      const result = format(longText, { registry });

      // Should have fixed issues (but may hit iteration limit)
      expect(result.appliedFixes.length).toBeGreaterThan(0);
    });

    it("handles text with emoji", () => {
      const input = "hello  world 🎉  test";

      const result = format(input, { registry });

      // Should fix double-spaces but preserve emoji
      expect(result.text).toBe("hello world 🎉 test");
      expect(result.text).toContain("🎉");
    });

    it("handles multiline text with various issues", () => {
      const input = `First  line
Second line\u2014with em-dash
Third line with trailing   `;

      const result = format(input, { registry });

      // All issues fixed
      expect(result.text).toContain("First line");
      expect(result.text).toContain("Second line - with em-dash");
      expect(result.text).toContain("Third line with trailing");
      expect(result.text.endsWith("trailing")).toBe(true);
    });
  });
});
