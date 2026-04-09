import type { GuardrailIssue, GuardrailResult } from "./compliance";

export function checkAltText(markdown: string): GuardrailResult {
  const issues: GuardrailIssue[] = [];

  // Find all markdown images
  const imagePattern = /!\[(.*?)\]\((.*?)\)/g;
  let match: RegExpExecArray | null;

  // biome-ignore lint: assignment in expression is intentional
  while ((match = imagePattern.exec(markdown)) !== null) {
    const altText = match[1];
    const imageUrl = match[2];

    if (!altText || altText.trim().length === 0) {
      issues.push({
        type: "alt-text",
        severity: "warning",
        message: `Image missing alt text: ${imageUrl}`,
        suggestion: "Add descriptive alt text for accessibility and SEO.",
      });
    } else if (altText.length < 10) {
      issues.push({
        type: "alt-text",
        severity: "info",
        message: `Short alt text "${altText}" for image: ${imageUrl}`,
        suggestion: "Consider a more descriptive alt text (15-125 characters).",
      });
    }
  }

  return { passed: true, issues }; // Alt text issues are never blocking
}

export function generateAltText(
  imageDescription: string,
  articleTitle: string,
): string {
  // Simple heuristic alt text from description
  const clean = imageDescription
    .replace(/^(an?\s+|the\s+)/i, "")
    .replace(/\.$/, "");
  return `${clean} — ${articleTitle}`.slice(0, 125);
}
