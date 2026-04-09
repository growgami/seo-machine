export { checkCompliance } from "./compliance";
export type { GuardrailResult, GuardrailIssue } from "./compliance";
export { checkDuplication } from "./dedup";
export { checkPlagiarism } from "./plagiarism";
export { checkAltText, generateAltText } from "./alt-text";
export {
  generateArticleSchema,
  generateFAQSchema,
  extractFAQsFromMarkdown,
} from "./schema-org";

import type { GuardrailIssue, GuardrailResult } from "./compliance";
import { checkCompliance } from "./compliance";
import { checkAltText } from "./alt-text";
import { checkDuplication } from "./dedup";
import { checkPlagiarism } from "./plagiarism";

export function runAllGuardrails(
  content: string,
  existingArticles?: { title: string; content: string }[],
  sources?: { url: string; text: string }[],
): GuardrailResult {
  const allIssues: GuardrailIssue[] = [];

  // Compliance check (always)
  const compliance = checkCompliance(content);
  allIssues.push(...compliance.issues);

  // Alt text check (always)
  const altText = checkAltText(content);
  allIssues.push(...altText.issues);

  // Dedup check (if existing articles provided)
  if (existingArticles) {
    const dedup = checkDuplication(content, existingArticles);
    allIssues.push(...dedup.issues);
  }

  // Plagiarism check (if sources provided)
  if (sources && sources.length > 0) {
    const plagiarism = checkPlagiarism(content, sources);
    allIssues.push(...plagiarism.issues);
  }

  return {
    passed: allIssues.filter((i) => i.severity === "error").length === 0,
    issues: allIssues,
  };
}
