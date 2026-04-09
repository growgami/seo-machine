"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/hooks";

export function LogoutButton() {
  const { signOut, isLoading } = useAuth();

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <Button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      variant="destructive"
      size="sm"
    >
      {isLoading ? "Signing out..." : "Sign Out"}
    </Button>
  );
}
