"use client";

import type { User } from "@/lib/auth/types";
import { create } from "zustand";

// Auth is handled by Vercel deployment protection.
// This store provides a default admin user so all pages render without gates.

const DEFAULT_USER: User = {
  id: "default-admin",
  email: "admin@local",
  name: "Admin",
  emailVerified: true,
  image: null,
  role: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
};

interface AuthResult {
  success: boolean;
  error?: string | { message?: string } | null;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;

  // Actions
  initialize: () => Promise<void>;
  setUser: (user: User | null) => void;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signUp: (
    email: string,
    password: string,
    name: string,
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: DEFAULT_USER,
  isLoading: false,
  isInitialized: true,

  initialize: async () => {
    if (get().isInitialized) return;
    set({ user: DEFAULT_USER, isLoading: false, isInitialized: true });
  },

  setUser: (user) => set({ user }),

  signIn: async () => {
    set({ user: DEFAULT_USER });
    return { success: true };
  },

  signInWithGoogle: async () => {
    set({ user: DEFAULT_USER });
    return { success: true };
  },

  signUp: async () => {
    set({ user: DEFAULT_USER });
    return { success: true };
  },

  signOut: async () => {
    // no-op — Vercel handles auth
  },
}));
