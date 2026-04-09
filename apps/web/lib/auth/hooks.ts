"use client";

import { useEffect } from "react";

import { useAuthStore } from "@/stores/auth-store";

/**
 * Hook to access auth state and actions.
 * Automatically initializes auth on first use.
 */
export function useAuth() {
  const {
    user,
    isLoading,
    isInitialized,
    initialize,
    signIn,
    signInWithGoogle,
    signUp,
    signOut,
  } = useAuthStore();

  // Initialize auth state on mount
  useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [isInitialized, initialize]);

  return {
    user,
    isLoading,
    signIn,
    signInWithGoogle,
    signUp,
    signOut,
  };
}
