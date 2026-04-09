import { createContext, useCallback, useContext, useRef } from "react";

import { create } from "zustand";

/**
 * Zustand store for highlight state shared between ArticlePane and IssuesPanel.
 * Manages which highlight is currently active (clicked) or hovered.
 */
interface HighlightState {
  activeFactId: string | null; // Currently selected (clicked) highlight
  hoveredFactId: string | null; // Currently hovered highlight
  setActiveFactId: (id: string | null) => void;
  setHoveredFactId: (id: string | null) => void;
}

export const useHighlightStore = create<HighlightState>((set) => ({
  activeFactId: null,
  hoveredFactId: null,
  setActiveFactId: (id) => set({ activeFactId: id }),
  setHoveredFactId: (id) => set({ hoveredFactId: id }),
}));

/**
 * Type for the ref setter function returned by useHighlightRefs.
 */
export type HighlightRefSetter = (id: string) => (element: HTMLElement | null) => void;

/**
 * Context for sharing highlight refs between components.
 * Used to pass ref setters from SplitViewLayout down to HighlightMark.
 */
export const HighlightRefsContext = createContext<HighlightRefSetter | null>(null);

/**
 * Hook to access the highlight ref setter from context.
 * Returns the setRef function if available, or a no-op function.
 */
export function useHighlightRefContext() {
  const setRef = useContext(HighlightRefsContext);
  // Return a no-op function if not in context (backwards compatible)
  return setRef ?? ((_id: string) => (_element: HTMLElement | null) => {});
}

/**
 * Custom hook for scroll targeting via ref callbacks.
 * Provides a way to register DOM elements by ID and scroll to them smoothly.
 */
export function useHighlightRefs() {
  const refsMap = useRef<Map<string, HTMLElement>>(new Map());

  const setRef = useCallback((id: string) => {
    return (element: HTMLElement | null) => {
      if (element) {
        refsMap.current.set(id, element);
      } else {
        refsMap.current.delete(id);
      }
    };
  }, []);

  const scrollTo = useCallback((id: string) => {
    const element = refsMap.current.get(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  return { setRef, scrollTo };
}
