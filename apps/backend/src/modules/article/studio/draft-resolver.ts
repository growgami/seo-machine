/**
 * Pure function that merges pipeline-derived content with persisted studio edits.
 * Studio draft fields win when present and non-empty.
 */
export interface DraftResolutionInput {
  pipelineContent: string;
  pipelineTitle: string;
  pipelineSubtitle?: string;
  pipelineMetaDescription?: string;
  studioDraft: {
    content?: string;
    title?: string;
    subtitle?: string;
    metaDescription?: string;
  };
}

export interface ResolvedDraft {
  content: string;
  title: string;
  subtitle: string;
  metaDescription: string;
}

export function resolveStudioDraft(input: DraftResolutionInput): ResolvedDraft {
  const {
    pipelineContent,
    pipelineTitle,
    pipelineSubtitle,
    pipelineMetaDescription,
    studioDraft,
  } = input;
  return {
    content: studioDraft.content || pipelineContent,
    title: studioDraft.title || pipelineTitle,
    subtitle: studioDraft.subtitle || pipelineSubtitle || "",
    metaDescription:
      studioDraft.metaDescription || pipelineMetaDescription || "",
  };
}
