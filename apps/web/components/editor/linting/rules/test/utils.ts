import type { LintRuleContext } from "../../types";

interface MockContextOptions {
  paragraphIndex?: number;
  allNodes?: LintRuleContext["allNodes"];
  isIntroductionSection?: boolean;
  introductionParagraphIndex?: number;
  isLastIntroductionParagraph?: boolean;
  /** If true, creates a mock node with bold text for testing no-bold-text rules */
  hasBoldText?: boolean;
  /** Rule-specific options to pass to the context */
  options?: Record<string, unknown>;
}

// Mock TextNode with bold format
const createMockTextNode = (text: string, isBold: boolean) => ({
  getTextContent: () => text,
  hasFormat: (format: string) => format === "bold" && isBold,
});

// Mock context factory for testing
export const createMockContext = (
  text: string,
  options: MockContextOptions = {},
): LintRuleContext => {
  const hasBoldText = options.hasBoldText ?? false;
  const children = hasBoldText ? [createMockTextNode(text, true)] : [];

  return {
    fullText: text,
    paragraphIndex: options.paragraphIndex ?? 0,
    node: {
      getKey: () => "test-node-key",
      getChildren: () => children,
    } as unknown as LintRuleContext["node"],
    allNodes: options.allNodes ?? [],
    isIntroductionSection: options.isIntroductionSection ?? false,
    introductionParagraphIndex: options.introductionParagraphIndex ?? -1,
    isLastIntroductionParagraph: options.isLastIntroductionParagraph ?? false,
    options: options.options,
  };
};
