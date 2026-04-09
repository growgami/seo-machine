export interface GuardrailResult {
  passed: boolean;
  issues: GuardrailIssue[];
}

export interface GuardrailIssue {
  type: "compliance" | "duplicate" | "plagiarism" | "alt-text" | "schema-org";
  severity: "error" | "warning" | "info";
  message: string;
  context?: string;
  suggestion?: string;
}

const FINANCIAL_CLAIM_PATTERNS = [
  /guaranteed\s+returns/i,
  /risk[- ]free/i,
  /no[- ]risk/i,
  /guaranteed\s+profit/i,
  /can['']t\s+lose/i,
  /100%\s+safe/i,
  /always\s+profitable/i,
  /never\s+lose/i,
  /guaranteed\s+income/i,
  /zero[- ]risk/i,
  /fdic[- ]insured/i, // unless actually FDIC insured
  /bank[- ]grade\s+security/i, // unless actually bank-grade
];

const UNQUALIFIED_BANKING_PATTERNS = [
  /\bbank\b(?!ing\s+(app|application|alternative|like))/i,
  /\bbanking\b(?!\s+(app|application|alternative|like|experience))/i,
  /\bsavings\s+account\b/i,
  /\bchecking\s+account\b/i,
  /\bdeposit\s+insurance\b/i,
];

export function checkCompliance(content: string): GuardrailResult {
  const issues: GuardrailIssue[] = [];

  for (const pattern of FINANCIAL_CLAIM_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      issues.push({
        type: "compliance",
        severity: "error",
        message: `Financial claim detected: "${match[0]}"`,
        context: extractContext(content, match.index!, 50),
        suggestion:
          "Remove or qualify this claim. Avoid making unqualified financial performance promises.",
      });
    }
  }

  for (const pattern of UNQUALIFIED_BANKING_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      issues.push({
        type: "compliance",
        severity: "warning",
        message: `Unqualified banking term: "${match[0]}"`,
        context: extractContext(content, match.index!, 50),
        suggestion:
          'Qualify with "neobank", "fintech", or "banking alternative" if applicable.',
      });
    }
  }

  return {
    passed: issues.filter((i) => i.severity === "error").length === 0,
    issues,
  };
}

function extractContext(
  content: string,
  index: number,
  radius: number,
): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(content.length, index + radius);
  return `...${content.slice(start, end)}...`;
}
