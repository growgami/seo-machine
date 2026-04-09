type DocsRequest = {
  insertText?: { location: { index: number }; text: string };
  insertInlineImage?: {
    location: { index: number };
    uri: string;
    objectSize?: {
      width: { magnitude: number; unit: string };
      height: { magnitude: number; unit: string };
    };
  };
  updateTextStyle?: {
    range: { startIndex: number; endIndex: number };
    textStyle: Record<string, unknown>;
    fields: string;
  };
  updateParagraphStyle?: {
    range: { startIndex: number; endIndex: number };
    paragraphStyle: Record<string, unknown>;
    fields: string;
  };
};

// Regex for markdown images: ![alt text](url)
const IMAGE_PATTERN = /^!\[([^\]]*)\]\(([^)]+)\)$/;

export function markdownToBatchRequests(markdown: string): DocsRequest[] {
  const requests: DocsRequest[] = [];
  const lines = markdown.split("\n");

  // Insert all text first, then apply formatting
  // Google Docs inserts at index 1 (after initial newline)
  let currentIndex = 1;
  const styleRequests: DocsRequest[] = [];

  for (const line of lines) {
    // Check if this line is an inline image
    const imageMatch = line.match(IMAGE_PATTERN);
    if (imageMatch) {
      const [, altText, imageUrl] = imageMatch;

      if (!imageUrl) {
        continue;
      }

      // Insert inline image first, then the newline separator
      // (batchUpdate executes sequentially — image must come before \n insertion
      // to avoid the \n shifting the image position)
      requests.push({
        insertInlineImage: {
          location: { index: currentIndex },
          uri: imageUrl,
          objectSize: {
            width: { magnitude: 468, unit: "PT" }, // ~6.5 inches (full width)
            height: { magnitude: 263, unit: "PT" }, // 16:9 ratio
          },
        },
      });

      // Image takes 1 index position
      currentIndex += 1;

      // Insert newline after the image
      requests.push({
        insertText: {
          location: { index: currentIndex },
          text: "\n",
        },
      });

      currentIndex += 1;

      // Add alt text as a caption below the image
      if (altText) {
        const captionText = altText + "\n";
        requests.push({
          insertText: {
            location: { index: currentIndex },
            text: captionText,
          },
        });
        // Style caption as italic, smaller text
        styleRequests.push({
          updateTextStyle: {
            range: {
              startIndex: currentIndex,
              endIndex: currentIndex + captionText.length,
            },
            textStyle: { italic: true, fontSize: { magnitude: 9, unit: "PT" } },
            fields: "italic,fontSize",
          },
        });
        currentIndex += captionText.length;
      }

      continue;
    }

    const text = stripMarkdown(line) + "\n";
    const startIndex = currentIndex;
    const endIndex = currentIndex + text.length;

    // Insert text
    requests.push({
      insertText: {
        location: { index: currentIndex },
        text,
      },
    });

    // Detect headings
    if (line.startsWith("# ")) {
      styleRequests.push({
        updateParagraphStyle: {
          range: { startIndex, endIndex },
          paragraphStyle: { namedStyleType: "HEADING_1" },
          fields: "namedStyleType",
        },
      });
    } else if (line.startsWith("## ")) {
      styleRequests.push({
        updateParagraphStyle: {
          range: { startIndex, endIndex },
          paragraphStyle: { namedStyleType: "HEADING_2" },
          fields: "namedStyleType",
        },
      });
    } else if (line.startsWith("### ")) {
      styleRequests.push({
        updateParagraphStyle: {
          range: { startIndex, endIndex },
          paragraphStyle: { namedStyleType: "HEADING_3" },
          fields: "namedStyleType",
        },
      });
    }

    // Detect bold spans
    const boldPattern = /\*\*(.*?)\*\*/g;
    let match: RegExpExecArray | null;
    // biome-ignore lint: assignment in expression is intentional
    while ((match = boldPattern.exec(line)) !== null) {
      const boldText = match[1];
      const strippedBefore = stripMarkdown(line.slice(0, match.index));
      const boldStart = startIndex + strippedBefore.length;
      const boldEnd = boldStart + boldText.length;
      styleRequests.push({
        updateTextStyle: {
          range: { startIndex: boldStart, endIndex: boldEnd },
          textStyle: { bold: true },
          fields: "bold",
        },
      });
    }

    currentIndex = endIndex;
  }

  // Style requests go after all inserts
  return [...requests, ...styleRequests];
}

function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/, "") // headings
    .replace(/\*\*(.*?)\*\*/g, "$1") // bold
    .replace(/\*(.*?)\*/g, "$1") // italic
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "") // images (remove entirely from text)
    .replace(/\[(.*?)\]\(.*?\)/g, "$1") // links
    .replace(/`(.*?)`/g, "$1"); // inline code
}
