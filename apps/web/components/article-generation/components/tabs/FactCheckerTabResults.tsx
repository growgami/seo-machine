import { SplitViewLayout } from "@/components/fact-checker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type FactStatus =
  | "True"
  | "Mostly True"
  | "Misleading"
  | "False"
  | "Unverifiable";

interface ExtractedFact {
  id: string;
  statement: string;
  searchQuery: string;
  context: string;
  location: string;
}

interface SearchSource {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
}

interface FactVerification {
  fact: ExtractedFact;
  status: FactStatus;
  reasoning: string;
  sources: SearchSource[];
  confidence: number;
  verifiedAt: number;
  recommendations?: {
    replacement: string;
    sourceIndices: number[];
    confidence: number;
    approach: "correct" | "qualify" | "soften";
  }[];
}

interface FactCheckerData {
  articleModelKey: string;
  articleTitle: string;
  articleContent?: string;
  facts: FactVerification[];
  summary: {
    totalFacts: number;
    trueCount: number;
    mostlyTrueCount: number;
    misleadingCount: number;
    falseCount: number;
    unverifiableCount: number;
    overallAccuracyScore: number;
  };
  generatedAt: number;
}

interface FactCheckerTabResultsProps {
  factCheckerData: FactCheckerData;
}

const statusColors: Record<string, string> = {
  True: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  "Mostly True":
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  Misleading:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  False: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  Unverifiable:
    "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

const statusIcons: Record<string, string> = {
  True: "✓",
  "Mostly True": "✓",
  Misleading: "⚠",
  False: "✗",
  Unverifiable: "?",
};

export function FactCheckerTabResults({
  factCheckerData,
}: FactCheckerTabResultsProps) {
  const { facts, summary, articleContent } = factCheckerData;

  return (
    <>
      {/* Split-view layout when articleContent available, fallback to inline list otherwise */}
      {articleContent ? (
        <SplitViewLayout
          articleContent={articleContent}
          verifications={facts}
          summary={summary}
        />
      ) : (
        /* Fallback: original inline list for backwards compatibility */
        <Card>
          <CardHeader>
            <CardTitle>Fact-by-Fact Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {facts.map((factVerification, index) => (
                <div
                  key={factVerification.fact.id}
                  className="p-4 rounded-lg border bg-card"
                >
                  {/* Fact Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono text-muted-foreground">
                        #{index + 1}
                      </span>
                      <Badge className={statusColors[factVerification.status]}>
                        {statusIcons[factVerification.status]}{" "}
                        {factVerification.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Confidence:{" "}
                        {(factVerification.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  {/* Statement */}
                  <div className="mb-3">
                    <p className="text-sm font-medium mb-1">Statement:</p>
                    <p className="text-sm">{factVerification.fact.statement}</p>
                  </div>

                  {/* Reasoning */}
                  <div className="mb-3 p-3 rounded bg-muted/50">
                    <p className="text-sm font-medium mb-1">Verification:</p>
                    <p className="text-sm text-muted-foreground">
                      {factVerification.reasoning}
                    </p>
                  </div>

                  {/* Recommendations */}
                  {factVerification.status !== "True" &&
                    factVerification.recommendations &&
                    factVerification.recommendations.length > 0 && (
                      <div className="mb-3">
                        <p className="text-sm font-medium mb-2">
                          Suggested Replacements:
                        </p>
                        <div className="space-y-2">
                          {factVerification.recommendations.map((rec, i) => (
                            <div
                              key={i}
                              className="text-xs p-2 rounded bg-muted/30 border"
                            >
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-medium">#{i + 1}</span>
                                <span className="capitalize text-muted-foreground">
                                  {rec.approach}
                                </span>
                                <span className="text-muted-foreground ml-auto">
                                  {(rec.confidence * 100).toFixed(0)}%
                                </span>
                              </div>
                              <p className="text-sm">{rec.replacement}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Sources */}
                  {factVerification.sources.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2">Sources:</p>
                      <div className="space-y-2">
                        {factVerification.sources.map((source, i) => (
                          <div key={i} className="text-xs">
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              [{i + 1}] {source.title}
                            </a>
                            <p className="text-muted-foreground mt-1 line-clamp-2">
                              {source.snippet}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Location */}
                  <div className="mt-3 text-xs text-muted-foreground">
                    Location: {factVerification.fact.location}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
