import type { FactVerification } from "../../fact-checker/model";
import type { ModelKey } from "../4-article-writer/model";
import type { StepDataBase } from "../utils";

// Re-export shared fact-checking types from the core module for backward compatibility
export type {
	ExtractedFact,
	FactStatus,
	FactVerification,
	ReplacementSuggestion,
	SearchSource,
} from "../../fact-checker/model";

export interface FactCheckerPayload {
	articleModelKey: ModelKey;
	articleTitle: string;
	/** Full article text for frontend highlighting overlay */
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

export type FactCheckerData = StepDataBase<FactCheckerPayload>;

export interface EvaluateArticleParams {
	workflowId: string;
	modelKey: ModelKey;
	article: string;
	rubric: any[];
	writingPlanStructure: string;
	title: string;
	keywords: string;
}

export interface RunFactCheckerParams {
	workflowId: string;
}
