"use client";

import { useQuery } from "@tanstack/react-query";

import { UsersTable } from "@/components/admin/UsersTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/hooks";

import { deleteUser, listUsers, setUserRole } from "./_actions";

export default function AdminPage() {
  const { user } = useAuth();

  const {
    data: users,
    isLoading,
    refetch,
    error,
  } = useQuery({
    queryKey: ["listUsers"],
    queryFn: listUsers,
  });

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{error.message}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground mt-2">
          Manage user roles and accounts
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <UsersTable
              users={users ?? []}
              currentUserId={user?.id ?? ""}
              setUserRole={(id, role) => setUserRole({ userId: id, role })}
              removeUser={(id) => deleteUser({ userId: id })}
              onUserUpdated={() => refetch()}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
