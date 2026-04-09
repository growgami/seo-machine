"use client";

import { create } from "zustand";

import type { FactVerification } from "@/components/fact-checker";
import type { FactCheckResults } from "@/db/schema";

type FactCheckStatus =
  | "idle"
  | "pending"
  | "extracting"
  | "verifying"
  | "complete"
  | "error";

interface FactCheckState {
  runId: string | null;
  status: FactCheckStatus;
  message: string;
  totalFacts: number;
  verifiedFacts: number;
  verifications: FactVerification[];
  results: FactCheckResults | null;
  articleContent: string | null;
  error: string | null;
}

interface FactCheckActions {
  setRunId: (id: string | null) => void;
  setStatus: (status: FactCheckStatus, message?: string) => void;
  setTotalFacts: (n: number) => void;
  addVerification: (verification: FactVerification) => void;
  setResults: (results: FactCheckResults) => void;
  setError: (message: string) => void;
  setArticleContent: (content: string) => void;
  reset: () => void;
  hydrateFromSaved: (results: FactCheckResults, articleContent: string) => void;
}

type FactCheckStore = FactCheckState & FactCheckActions;

const initialState: FactCheckState = {
  runId: null,
  status: "idle",
  message: "",
  totalFacts: 0,
  verifiedFacts: 0,
  verifications: [],
  results: null,
  articleContent: null,
  error: null,
};

export const useFactCheckStore = create<FactCheckStore>()((set) => ({
  ...initialState,

  setRunId: (id) => set({ runId: id }),

  setStatus: (status, message) =>
    set({ status, ...(message !== undefined && { message }) }),

  setTotalFacts: (n) => set({ totalFacts: n }),

  addVerification: (verification) =>
    set((state) => ({
      verifications: [...state.verifications, verification],
      verifiedFacts: state.verifiedFacts + 1,
    })),

  setResults: (results) => set({ results, status: "complete" }),

  setError: (message) => set({ error: message, status: "error" }),

  setArticleContent: (content) => set({ articleContent: content }),

  reset: () => set(initialState),

  hydrateFromSaved: (results, articleContent) =>
    set({
      results,
      articleContent,
      status: "complete",
      totalFacts: results.summary.totalFacts,
      verifiedFacts: results.summary.totalFacts,
      verifications: results.facts as FactVerification[],
    }),
}));
