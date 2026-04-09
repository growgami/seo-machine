import type { ModelKey } from "../4-article-writer/model";
import type { StepDataBase } from "../utils";

export interface RubricItem {
  id: string;
  category: RubricCategory;
  criterion: string;
  description: string;
  weight: number;
  maxPoints: number;
}

export type RubricCategory =
  | "brief_fidelity"
  | "editorial_compliance"
  | "audience_comprehension"
  | "brand_voice"
  | "seo_technical";

export interface RubricScore {
  rubricItemId: string;
  score: number;
  maxScore: number;
  reasoning: string;
}

export interface ModelAssessment {
  modelKey: ModelKey;
  scores: RubricScore[];
  totalScore: number;
  maxTotalScore: number;
  strengths: string[];
  weaknesses: string[];
  summary: string;
}

export interface AssessmentComparison {
  winner: ModelKey;
  winnerScore: number;
  winnerMaxScore: number;
  rankings: Array<{
    rank: number;
    modelKey: ModelKey;
    score: number;
    maxScore: number;
    gap: number;
  }>;
  winnerSummary: string;
  competitiveAnalysis: string;
}

interface ArticleAssessmentPayload {
  rubric: RubricItem[];
  assessments: Record<ModelKey, ModelAssessment>;
  comparison: AssessmentComparison;
  generatedAt: number;
}

export type ArticleAssessmentData = StepDataBase<ArticleAssessmentPayload>;

export interface EvaluateArticleParams {
  workflowId: string;
  modelKey: ModelKey;
  article: string;
  rubric: RubricItem[];
  writingPlanStructure: string;
  title: string;
  keywords: string;
}

export interface RunAssessmentParams {
  workflowId: string;
}
