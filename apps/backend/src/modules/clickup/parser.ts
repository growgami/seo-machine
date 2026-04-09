// Parse a ClickUp task description into a structured KeywordBrief

import type { ClickUpTask, KeywordBrief } from "./types";

/** Extract a field value from description text. Handles "Field:\nvalue" and "Field: value" */
function extractField(text: string, field: string): string {
  // Match "Field:\n" or "Field: " patterns
  const patterns = [
    new RegExp(`${field}:\\s*\\n([\\s\\S]*?)(?=\\n[A-Z][\\w\\s]*:|$)`, "i"),
    new RegExp(`${field}:\\s*(.+)`, "i"),
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]?.trim()) return match[1].trim();
  }
  return "";
}

/** Parse word count from tags (e.g. "1500 words", "2000-3000 words") or description */
function parseWordCount(task: ClickUpTask): { min: number; max: number } {
  // Check tags first
  for (const tag of task.tags) {
    const rangeMatch = tag.name.match(/(\d+)\s*-\s*(\d+)\s*words/i);
    if (rangeMatch) {
      return { min: Number(rangeMatch[1]), max: Number(rangeMatch[2]) };
    }
    const singleMatch = tag.name.match(/(\d+)\s*words/i);
    if (singleMatch) {
      const n = Number(singleMatch[1]);
      return { min: n, max: n };
    }
  }

  // Fallback to description
  const descCount = extractField(task.text_content, "Target word count");
  if (descCount) {
    const rangeMatch = descCount.match(/~?\s*(\d[,\d]*)\s*(?:-\s*(\d[,\d]*))?/);
    if (rangeMatch) {
      const min = Number(rangeMatch[1].replace(/,/g, ""));
      const max = rangeMatch[2] ? Number(rangeMatch[2].replace(/,/g, "")) : min;
      return { min, max };
    }
  }

  return { min: 1500, max: 2000 }; // default
}

/** Extract article number from "[XXX]" prefix in task name */
function extractArticleNumber(name: string): number | null {
  const match = name.match(/\[(?:P-)?(\d+)\]/);
  return match ? Number(match[1]) : null;
}

/** Extract clean title from task name (remove "[XXX]" prefix) */
function extractTitle(name: string): string {
  return name.replace(/^\[(?:P-)?\d+\]\s*/, "").trim();
}

/** Parse internal links from description */
function parseInternalLinks(
  text: string,
): Array<{ url: string; anchor: string }> {
  const section = extractField(text, "Internal links OUT");
  if (!section) return [];

  const links: Array<{ url: string; anchor: string }> = [];
  const urlMatch = section.match(/URL:\s*(.+)/i);
  const anchorMatch = section.match(/Anchor:\s*(.+)/i);

  if (urlMatch?.[1]) {
    links.push({
      url: urlMatch[1].trim(),
      anchor: anchorMatch?.[1]?.trim() ?? "Learn More",
    });
  }

  return links;
}

/** Extract article structure (H1/H2/H3 outline) from description */
function extractArticleStructure(text: string): string {
  const structureField = extractField(text, "Article structure");
  if (!structureField) return "";

  // Find H1/H2/H3 patterns in the structure
  const lines = structureField.split("\n");
  const outlineLines: string[] = [];
  let foundHeading = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[H[1-4]\]/.test(trimmed) || /^\s*\[H[1-4]\]/.test(trimmed)) {
      foundHeading = true;
      outlineLines.push(trimmed);
    } else if (foundHeading && trimmed) {
      outlineLines.push(trimmed);
    }
  }

  return outlineLines.join("\n") || structureField;
}

/** Parse search intent */
function parseSearchIntent(
  text: string,
): "informational" | "transactional" | "navigational" {
  const intent = extractField(text, "Search intent").toLowerCase();
  if (intent.includes("transactional")) return "transactional";
  if (intent.includes("navigational")) return "navigational";
  return "informational";
}

/** Main parser: ClickUp task → KeywordBrief */
export function parseKeywordBrief(task: ClickUpTask): KeywordBrief {
  const desc = task.text_content || "";

  return {
    clickupTaskId: task.id,
    clickupTaskUrl: task.url,

    title: extractTitle(task.name),
    articleNumber: extractArticleNumber(task.name),
    slug:
      extractField(desc, "Slug") ||
      extractTitle(task.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    targetKeyword:
      extractField(desc, "Target keyword") || extractTitle(task.name),

    targetWordCount: parseWordCount(task),
    searchIntent: parseSearchIntent(desc),
    topic: extractField(desc, "Topic"),
    targetAudience: extractField(desc, "Target audience"),
    articleStructure: extractArticleStructure(desc),

    metaTitle: extractField(desc, "Meta title"),
    metaDescription: extractField(desc, "Meta description"),

    brandContext: extractField(
      desc,
      process.env.CLICKUP_BRAND_FIELD ?? "About Brand",
    ),
    writingStyle: extractField(desc, "Writing style"),
    cta: extractField(desc, "CTA"),
    internalLinksOut: parseInternalLinks(desc),
    notes: extractField(desc, "Notes"),

    competingArticles: extractField(desc, "Competing articles"),
  };
}
