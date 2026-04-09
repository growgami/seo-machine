import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTable } from "micromark-extension-gfm-table";
import { gfmTableFromMarkdown } from "mdast-util-gfm-table";

interface ContentfulNode {
  nodeType: string;
  data: Record<string, unknown>;
  content?: ContentfulNode[];
  value?: string;
  marks?: Array<{ type: string }>;
}

interface ConversionOptions {
  assetIdsByUrl?: Record<string, string>;
}

function textNode(
  value: string,
  marks: Array<{ type: string }> = [],
): ContentfulNode {
  return {
    nodeType: "text",
    value,
    marks,
    data: {},
  };
}

function paragraph(content: ContentfulNode[]): ContentfulNode {
  return {
    nodeType: "paragraph",
    data: {},
    content,
  };
}

function heading(level: number, content: ContentfulNode[]): ContentfulNode {
  return {
    nodeType: `heading-${Math.min(Math.max(level, 1), 6)}`,
    data: {},
    content,
  };
}

function listNode(
  nodeType: "unordered-list" | "ordered-list",
  content: ContentfulNode[],
): ContentfulNode {
  return {
    nodeType,
    data: {},
    content,
  };
}

function listItem(content: ContentfulNode[]): ContentfulNode {
  return {
    nodeType: "list-item",
    data: {},
    content,
  };
}

function hyperlink(url: string, content: ContentfulNode[]): ContentfulNode {
  return {
    nodeType: "hyperlink",
    data: { uri: url },
    content,
  };
}

function embeddedAsset(assetId: string): ContentfulNode {
  return {
    nodeType: "embedded-asset-block",
    data: {
      target: {
        sys: {
          type: "Link",
          linkType: "Asset",
          id: assetId,
        },
      },
    },
    content: [],
  };
}

function blockquote(content: ContentfulNode[]): ContentfulNode {
  return {
    nodeType: "blockquote",
    data: {},
    content,
  };
}

function hr(): ContentfulNode {
  return {
    nodeType: "hr",
    data: {},
    content: [],
  };
}

function codeBlock(value: string): ContentfulNode {
  // Contentful doesn't have a native code block node type,
  // so render as a paragraph with code mark on the text
  return paragraph([textNode(value, [{ type: "code" }])]);
}

function renderTable(node: any, options: ConversionOptions): ContentfulNode[] {
  // Contentful rich text doesn't support tables natively.
  // Convert each row to a paragraph: "| cell | cell | cell |"
  const rows: ContentfulNode[] = [];
  for (const row of node.children || []) {
    const cells: string[] = [];
    for (const cell of row.children || []) {
      const text =
        cell.children
          ?.map((child: any) => {
            if (child.type === "text") return child.value || "";
            if (child.type === "strong")
              return `**${child.children?.map((c: any) => c.value || "").join("")}**`;
            if (child.type === "emphasis")
              return `*${child.children?.map((c: any) => c.value || "").join("")}*`;
            if (child.type === "inlineCode") return `\`${child.value || ""}\``;
            return child.value || "";
          })
          .join("") || "";
      cells.push(text);
    }
    rows.push(paragraph([textNode(`| ${cells.join(" | ")} |`)]));
  }
  return rows;
}

function renderInline(
  node: any,
  options: ConversionOptions,
  marks: Array<{ type: string }> = [],
): ContentfulNode[] {
  switch (node.type) {
    case "text":
      return [textNode(node.value || "", marks)];
    case "strong":
      return node.children.flatMap((child: any) =>
        renderInline(child, options, [...marks, { type: "bold" }]),
      );
    case "emphasis":
      return node.children.flatMap((child: any) =>
        renderInline(child, options, [...marks, { type: "italic" }]),
      );
    case "inlineCode":
      return [textNode(node.value || "", [...marks, { type: "code" }])];
    case "link":
      return [
        hyperlink(
          node.url,
          node.children.flatMap((child: any) =>
            renderInline(child, options, marks),
          ),
        ),
      ];
    case "image": {
      const assetId = options.assetIdsByUrl?.[node.url];
      if (assetId) {
        return [embeddedAsset(assetId)];
      }
      return [hyperlink(node.url, [textNode(node.alt || "Image", marks)])];
    }
    case "break":
      return [textNode("\n", marks)];
    default:
      return node.children
        ? node.children.flatMap((child: any) =>
            renderInline(child, options, marks),
          )
        : [];
  }
}

function renderBlock(node: any, options: ConversionOptions): ContentfulNode[] {
  switch (node.type) {
    case "heading":
      return [
        heading(
          node.depth,
          node.children.flatMap((child: any) => renderInline(child, options)),
        ),
      ];
    case "paragraph": {
      const content = node.children.flatMap((child: any) =>
        renderInline(child, options),
      );
      if (
        content.length === 1 &&
        content[0].nodeType === "embedded-asset-block"
      ) {
        return content;
      }
      return [paragraph(content)];
    }
    case "list":
      return [
        listNode(
          node.ordered ? "ordered-list" : "unordered-list",
          node.children.flatMap((child: any) => renderBlock(child, options)),
        ),
      ];
    case "listItem":
      return [
        listItem(
          node.children.flatMap((child: any) => renderBlock(child, options)),
        ),
      ];
    case "blockquote":
      return [
        blockquote(
          node.children.flatMap((child: any) => renderBlock(child, options)),
        ),
      ];
    case "thematicBreak":
      return [hr()];
    case "code":
      return [codeBlock(node.value || "")];
    case "table":
      return renderTable(node, options);
    case "image": {
      const assetId = options.assetIdsByUrl?.[node.url];
      return assetId
        ? [embeddedAsset(assetId)]
        : [paragraph([hyperlink(node.url, [textNode(node.alt || "Image")])])];
    }
    default:
      return node.children
        ? node.children.flatMap((child: any) => renderBlock(child, options))
        : [];
  }
}

export async function convertMarkdownToRichText(
  markdown: string,
  options: ConversionOptions = {},
): Promise<unknown> {
  const tree = fromMarkdown(markdown, {
    extensions: [gfmTable()],
    mdastExtensions: [gfmTableFromMarkdown()],
  });

  const content = tree.children.flatMap((child: any) =>
    renderBlock(child, options),
  );

  // Contentful requires at least one content node in a document
  if (content.length === 0) {
    content.push(paragraph([textNode("")]));
  }

  return {
    nodeType: "document",
    data: {},
    content,
  };
}
