// Shared fact-checking types decoupled from article workflow
// These types are used by both the standalone fact checker and the article workflow Step 6

export type FactStatus =
	| "True"
	| "Mostly True"
	| "Misleading"
	| "False"
	| "Unverifiable";

export interface ExtractedFact {
	id: string;
	statement: string;
	/** Exact verbatim text from the article for UI highlighting */
	sourceSpan?: string;
	searchQuery: string;
	context: string;
	location: string;
}

export interface SearchSource {
	title: string;
	url: string;
	snippet: string;
	publishedDate?: string;
	/** Relevant excerpts from this source that support/refute the claim (DATA-02) */
	quotes?: string[];
}

export interface ReplacementSuggestion {
	replacement: string;
	sourceIndices: number[];
	confidence: number;
	approach: "correct" | "qualify" | "soften";
}

export interface FactVerification {
	fact: ExtractedFact;
	status: FactStatus;
	reasoning: string;
	sources: SearchSource[];
	confidence: number;
	verifiedAt: number;
	recommendations?: ReplacementSuggestion[];
}

export interface FactCheckerSummary {
	totalFacts: number;
	trueCount: number;
	mostlyTrueCount: number;
	misleadingCount: number;
	falseCount: number;
	unverifiableCount: number;
	overallAccuracyScore: number;
}

export interface FactCheckerResults {
	facts: FactVerification[];
	summary: FactCheckerSummary;
	generatedAt: number;
}

/** Callback for reporting progress during fact checking operations */
export type ProgressCallback = (message: string) => void;
