import { Award01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { useModels } from "../../hooks/useModels";

interface RubricItem {
  id: string;
  category: string;
  criterion: string;
  description: string;
  weight: number;
  maxPoints: number;
}

interface RubricScore {
  rubricItemId: string;
  score: number;
  maxScore: number;
  reasoning: string;
}

interface ModelAssessment {
  modelKey: string;
  scores: RubricScore[];
  totalScore: number;
  maxTotalScore: number;
  strengths: string[];
  weaknesses: string[];
  summary: string;
}

interface AssessmentComparison {
  winner: string;
  winnerScore: number;
  winnerMaxScore: number;
  rankings: Array<{
    rank: number;
    modelKey: string;
    score: number;
    maxScore: number;
    gap: number;
  }>;
  winnerSummary: string;
  competitiveAnalysis: string;
}

interface ArticleAssessmentData {
  rubric: RubricItem[];
  reviews?: Record<string, ModelAssessment>;
  assessments?: Record<string, ModelAssessment>;
  comparison: AssessmentComparison;
  generatedAt: number;
}

interface ArticleAssessmentTabResultsProps {
  assessmentData: ArticleAssessmentData;
  onRerunModel?: (modelKey: string) => void;
  isWorkflowRunning?: boolean;
}

const categoryColors: Record<string, string> = {
  brief_fidelity:
    "bg-blue-100/70 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  editorial_compliance:
    "bg-emerald-100/70 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  audience_comprehension:
    "bg-purple-100/70 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  brand_voice:
    "bg-amber-100/70 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  seo_technical:
    "bg-cyan-100/70 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
};

const getRankIcon = (rank: number) => {
  switch (rank) {
    case 1:
      return (
        <HugeiconsIcon icon={Award01Icon} className="size-4 text-yellow-500" />
      );

    default:
      return (
        <span className="size-4 flex items-center justify-center text-xs font-semibold text-muted-foreground">
          {rank}
        </span>
      );
  }
};

const ScoreCard = ({
  assessment,
  rubric,
  onRerunModel,
  isRerunning,
}: {
  assessment: ModelAssessment;
  rubric: RubricItem[];
  onRerunModel?: (modelKey: string) => void;
  isRerunning?: boolean;
}) => {
  // Calculate category scores
  const categoryScores = rubric.reduce(
    (acc, item) => {
      const score = assessment.scores.find((s) => s.rubricItemId === item.id);
      if (!acc[item.category]) {
        acc[item.category] = {
          totalScore: 0,
          maxScore: 0,
          count: 0,
        };
      }

      if (score) {
        // Apply weight when displaying
        acc[item.category].totalScore += score.score * item.weight;
        acc[item.category].maxScore += item.maxPoints * item.weight;
        acc[item.category].count += 1;
      }

      return acc;
    },
    {} as Record<
      string,
      {
        totalScore: number;
        maxScore: number;
        count: number;
      }
    >,
  );

  return (
    <div className="space-y-4">
      {/* Overall Score */}
      <Card className="border-2">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="text-xl">Overall Score</span>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold">
                {assessment.totalScore}/{assessment.maxTotalScore}
              </span>
              {onRerunModel && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRerunModel(assessment.modelKey)}
                  disabled={isRerunning}
                >
                  {isRerunning ? (
                    <>
                      <Spinner className="w-3 h-3 mr-2" />
                      Re-evaluating...
                    </>
                  ) : (
                    <>↻ Re-run Assessment</>
                  )}
                </Button>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Progress
            value={(assessment.totalScore / assessment.maxTotalScore) * 100}
            className="mb-3"
          />
          <p className="text-sm text-muted-foreground">{assessment.summary}</p>
        </CardContent>
      </Card>

      {/* Category Scores */}
      <Card>
        <CardHeader>
          <CardTitle>Category Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {Object.entries(categoryScores).map(([category, data]) => {
              const percentage =
                data.maxScore > 0 ? (data.totalScore / data.maxScore) * 100 : 0;
              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge
                        className={cn(
                          "text-xs",
                          categoryColors[category] ||
                            "bg-gray-100 text-gray-800",
                        )}
                      >
                        {category.replace("_", " ")}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {data.count} items
                      </span>
                    </div>
                    <span className="font-semibold text-sm">
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                  <Progress value={percentage} className="h-2" />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Strengths & Weaknesses */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-green-600 dark:text-green-400">
              Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {assessment.strengths.map((strength, index) => (
                <li key={index} className="text-sm flex items-start gap-2">
                  <span className="text-green-500 mt-0.5">•</span>
                  {strength}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-orange-600 dark:text-orange-400">
              Areas for Improvement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {assessment.weaknesses.map((weakness, index) => (
                <li key={index} className="text-sm flex items-start gap-2">
                  <span className="text-orange-500 mt-0.5">•</span>
                  {weakness}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Scores */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Rubric Scores</CardTitle>
        </CardHeader>
        <CardContent className="gap-7 grid grid-cols-1 md:grid-cols-2">
          {rubric.map((item) => {
            const score = assessment.scores.find(
              (s) => s.rubricItemId === item.id,
            );
            const percentage = score ? (score.score / item.maxPoints) * 100 : 0;

            return (
              <div
                key={item.id}
                className="space-y-3 bg-gray-500/10 p-4 rounded-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge
                      className={cn(
                        "text-xs",
                        categoryColors[item.category] ||
                          "bg-gray-100 text-gray-800",
                      )}
                    >
                      {item.category.replace("_", " ")}
                    </Badge>
                    <span className="font-medium">{item.criterion}</span>
                    <span className="text-xs text-muted-foreground">
                      Weight: {item.weight}
                    </span>
                  </div>
                  <span className="font-semibold">
                    {score?.score || 0}/{item.maxPoints}
                  </span>
                </div>
                <Progress value={percentage} className="h-3" />
                <p className="text-sm text-muted-foreground">
                  {score?.reasoning || "Not evaluated"}
                </p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export function ArticleAssessmentTabResults({
  assessmentData,
  onRerunModel,
  isWorkflowRunning,
}: ArticleAssessmentTabResultsProps) {
  const { modelDisplayNames } = useModels();
  const { rubric, comparison } = assessmentData;
  // Handle both property names for backward compatibility
  const assessments = assessmentData.reviews ?? assessmentData.assessments;

  // Track which model is being re-run
  const [rerunningModel, setRerunningModel] = useState<string | null>(null);

  // Clear rerunning model when workflow stops
  useEffect(() => {
    if (!isWorkflowRunning) {
      setRerunningModel(null);
    }
  }, [isWorkflowRunning]);

  // Handler for model re-run
  const handleRerunModel = useCallback(
    (modelKey: string) => {
      setRerunningModel(modelKey);
      onRerunModel?.(modelKey);
    },
    [onRerunModel],
  );

  // Check if data is in old format (missing maxTotalScore or has normalizedScore)
  const isOldFormat = () => {
    if (!assessments || Object.keys(assessments).length === 0) return false;

    const firstAssessment = Object.values(assessments)[0];
    const hasOldAssessmentFormat =
      firstAssessment &&
      (firstAssessment.maxTotalScore === undefined ||
        // biome-ignore lint/suspicious/noExplicitAny: legacy format check
        (firstAssessment as any).normalizedScore !== undefined);

    // Also check comparison format
    const hasOldComparisonFormat =
      comparison && comparison.winnerMaxScore === undefined;

    return hasOldAssessmentFormat || hasOldComparisonFormat;
  };

  // Show migration notice if old format detected
  if (isOldFormat()) {
    return (
      <Card className="border-orange-200 bg-orange-50/50 dark:border-orange-800 dark:bg-orange-900/10">
        <CardHeader>
          <CardTitle className="text-orange-900 dark:text-orange-100">
            Assessment Format Update
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            This assessment was created with an older version of the system. The
            new assessment system uses weighted point-based scoring for more
            accurate evaluation.
          </p>
          <p className="text-sm text-muted-foreground">
            Please re-run the assessment to view results in the new format with:
          </p>
          <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1 ml-2">
            <li>13-item editorial rubric</li>
            <li>
              Brief fidelity, editorial compliance, audience comprehension
            </li>
            <li>Brand voice and SEO/technical criteria</li>
            <li>Weighted scoring aligned with editorial guidelines</li>
          </ul>
        </CardContent>
      </Card>
    );
  }

  // Guard: if assessments is missing, show no data message
  if (!assessments || Object.keys(assessments).length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No assessment data available.</p>
        </CardContent>
      </Card>
    );
  }

  // Sort available models by ranking (winners first)
  const availableModels = comparison.rankings
    .map((ranking) => ranking.modelKey)
    .filter((modelKey) => assessments[modelKey]); // Only include models that have review data

  if (availableModels.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No assessment data available.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Winner Announcement */}
      <Card className="border-2 border-yellow-200 bg-yellow-50/50 dark:border-yellow-800 dark:bg-yellow-900/10">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <HugeiconsIcon
                icon={Award01Icon}
                className="size-5 text-yellow-500"
              />
              Winner: {modelDisplayNames[comparison.winner]}
            </CardTitle>
            <div>
              <div className="text-3xl font-bold text-yellow-600 dark:text-yellow-400">
                {comparison.winnerScore}/{comparison.winnerMaxScore}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Progress
                  value={
                    (comparison.winnerScore / comparison.winnerMaxScore) * 100
                  }
                  className="h-3"
                />
              </div>
            </div>
            <p className="text-sm">{comparison.winnerSummary}</p>
            <p className="text-sm text-muted-foreground">
              {comparison.competitiveAnalysis}
            </p>
          </div>
        </CardContent>
      </Card>
      {/* Rankings */}
      <Card>
        <CardHeader>
          <CardTitle>Overall Rankings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {comparison.rankings.map((ranking) => (
              <div
                key={ranking.modelKey}
                className="flex items-center justify-between p-3 rounded-lg border"
              >
                <div className="flex items-center gap-3">
                  {getRankIcon(ranking.rank)}
                  <span className="font-medium">
                    {modelDisplayNames[ranking.modelKey]}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {ranking.gap > 0 && (
                    <span className="text-xs text-muted-foreground">
                      -{ranking.gap} pts
                    </span>
                  )}
                  <span className="font-semibold">
                    {ranking.score}/{ranking.maxScore}
                  </span>
                  <div className="w-20">
                    <Progress
                      value={(ranking.score / ranking.maxScore) * 100}
                      className="h-2"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      {/* Detailed Reviews */}
      <Tabs defaultValue={comparison.winner} className="w-full">
        <TabsList
          className="grid w-full bg-gray-500/10 "
          style={{
            gridTemplateColumns: `repeat(${availableModels.length}, 1fr)`,
          }}
        >
          {availableModels.map((modelKey) => {
            const ranking = comparison.rankings.find(
              (r) => r.modelKey === modelKey,
            );
            return (
              <TabsTrigger
                key={modelKey}
                value={modelKey}
                className="relative py-2 px-4"
              >
                <div className="flex items-center gap-2.5">
                  {ranking && getRankIcon(ranking.rank)}
                  {modelDisplayNames[modelKey]}
                </div>
              </TabsTrigger>
            );
          })}
        </TabsList>
        {availableModels.map((modelKey) => {
          const assessment = assessments[modelKey];

          if (!assessment) return null;
          return (
            <TabsContent key={modelKey} value={modelKey}>
              <ScoreCard
                assessment={assessment}
                rubric={rubric}
                onRerunModel={handleRerunModel}
                isRerunning={rerunningModel === modelKey}
              />
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Rubric Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Evaluation Rubric</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="gap-6 grid grid-cols-1 md:grid-cols-2">
            {rubric.map((item) => (
              <div
                key={item.id}
                className="space-y-2 bg-gray-500/10 p-4 rounded-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge
                      className={cn(
                        "text-xs",
                        categoryColors[item.category] ||
                          "bg-gray-100 text-gray-800",
                      )}
                    >
                      {item.category.replace("_", " ")}
                    </Badge>
                    <span className="font-medium">{item.criterion}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>Weight: {item.weight}</span>
                    <Separator orientation="vertical" className="h-4" />
                    <span>Max: {item.maxPoints} pts</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground pl-2">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
