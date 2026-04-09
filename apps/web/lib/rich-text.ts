/**
 * Browser-based HTML ↔ Markdown conversions.
 * Covers the subset used by Google Docs paste and fact-check report export.
 * No external dependencies — avoids Turbopack CJS compat issues.
 */

// ── HTML → Markdown (for paste) ─────────────────────────────────────────────

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node as HTMLElement;
  const children = Array.from(el.childNodes).map(nodeToMarkdown).join("");

  switch (el.tagName) {
    case "H1":
      return `# ${children.trim()}\n\n`;
    case "H2":
      return `## ${children.trim()}\n\n`;
    case "H3":
      return `### ${children.trim()}\n\n`;
    case "H4":
      return `#### ${children.trim()}\n\n`;
    case "H5":
      return `##### ${children.trim()}\n\n`;
    case "H6":
      return `###### ${children.trim()}\n\n`;
    case "STRONG":
    case "B":
      return `**${children}**`;
    case "EM":
    case "I":
      return `*${children}*`;
    case "U":
      return children; // Markdown has no underline — pass through
    case "S":
    case "STRIKE":
    case "DEL":
      return `~~${children}~~`;
    case "P":
      return `${children.trim()}\n\n`;
    case "BR":
      return "\n";
    case "UL":
    case "OL":
      return `${children}\n`;
    case "LI": {
      const parent = el.parentElement;
      if (parent?.tagName === "OL") {
        const idx = Array.from(parent.children).indexOf(el) + 1;
        return `${idx}. ${children.trim()}\n`;
      }
      return `- ${children.trim()}\n`;
    }
    case "A": {
      const href = el.getAttribute("href");
      return href ? `[${children}](${href})` : children;
    }
    case "BLOCKQUOTE":
      return `${children
        .trim()
        .split("\n")
        .map((l) => `> ${l}`)
        .join("\n")}\n\n`;
    case "CODE":
      return `\`${children}\``;
    case "PRE":
      return `\`\`\`\n${el.textContent ?? ""}\n\`\`\`\n\n`;
    case "HR":
      return "---\n\n";
    case "IMG": {
      const alt = el.getAttribute("alt") ?? "";
      const src = el.getAttribute("src") ?? "";
      return `![${alt}](${src})`;
    }
    case "TABLE":
    case "THEAD":
    case "TBODY":
    case "TR":
    case "TD":
    case "TH":
      // Flatten tables to plain text
      return children;
    case "DIV":
    case "SECTION":
    case "ARTICLE":
    case "MAIN":
    case "SPAN":
      return children;
    default:
      return children;
  }
}

/** Convert an HTML string to Markdown using the browser's DOMParser. */
export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return nodeToMarkdown(doc.body)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ── Markdown → HTML (for rich-text clipboard copy) ──────────────────────────

/** Convert a Markdown string to basic HTML suitable for clipboard paste. */
export function markdownToHtml(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let inList: "ul" | "ol" | null = null;
  let paragraphBuffer: string[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      out.push(`<p>${paragraphBuffer.join("<br>")}</p>`);
      paragraphBuffer = [];
    }
  };

  const closeList = () => {
    if (inList) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };

  const inlineFormat = (text: string): string => {
    return text
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/~~(.+?)~~/g, "<del>$1</del>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  };

  for (const line of lines) {
    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      closeList();
      const level = headingMatch[1].length;
      out.push(`<h${level}>${inlineFormat(headingMatch[2])}</h${level}>`);
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      flushParagraph();
      closeList();
      out.push("<hr>");
      continue;
    }

    // Unordered list item
    const ulMatch = line.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (inList !== "ul") {
        closeList();
        out.push("<ul>");
        inList = "ul";
      }
      out.push(`<li>${inlineFormat(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list item
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (inList !== "ol") {
        closeList();
        out.push("<ol>");
        inList = "ol";
      }
      out.push(`<li>${inlineFormat(olMatch[1])}</li>`);
      continue;
    }

    // Empty line — end of paragraph / list
    if (line.trim() === "") {
      flushParagraph();
      closeList();
      continue;
    }

    // Regular text — accumulate into paragraph
    closeList();
    paragraphBuffer.push(inlineFormat(line));
  }

  flushParagraph();
  closeList();

  return out.join("");
}
