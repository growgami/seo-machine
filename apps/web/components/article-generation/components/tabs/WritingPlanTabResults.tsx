import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Markdown } from "@/components/ui/markdown";

interface WritingPlanData {
  data: {
    structure: string;
  };
  reasoning?: Array<{
    type: string;
    text: string;
  }>;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    durationMs: number;
  };
}

interface WritingPlanResultsProps {
  data: WritingPlanData;
}

export function WritingPlanTabResults({ data }: WritingPlanResultsProps) {
  const { structure } = data.data;
  const { usage, reasoning } = data;

  return (
    <div className="space-y-4">
      {/* Article Structure */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Article Structure
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-muted/50 rounded-lg p-4 border border-border">
            <pre className="whitespace-pre-wrap text-sm leading-relaxed">
              {structure}
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* Usage Statistics */}
      {usage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Usage Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Input Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.inputTokens ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Output Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.outputTokens ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">
                  Total Tokens
                </p>
                <p className="text-lg font-semibold">
                  {usage.totalTokens ?? "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 border border-border">
                <p className="text-xs text-muted-foreground mb-1">Duration</p>
                <p className="text-lg font-semibold">
                  {(usage.durationMs / 1000).toFixed(2)}s
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reasoning Chain */}
      {reasoning && reasoning.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Reasoning Chain
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {reasoning.map((step, index) => (
                <div
                  key={index}
                  className="flex gap-3 p-3 rounded-lg bg-muted/30 border border-border"
                >
                  <div className="flex-1">
                    <Markdown className="max-w-5xl">{step.text}</Markdown>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
