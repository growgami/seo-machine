import type { SERPResult } from "../model";

export interface KeywordProviderResult {
  serpResults: SERPResult[];
  relatedQueries: string[];
}

export interface KeywordProvider {
  name: string;
  search(topic: string, limit?: number): Promise<KeywordProviderResult>;
  isAvailable(): boolean;
}
