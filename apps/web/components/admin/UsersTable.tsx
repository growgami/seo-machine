"use client";

import type { User } from "@/db/schema";
import type { Role } from "@/lib/auth/types";
import {
  Delete02Icon,
  MoreHorizontalIcon,
  UserAdd01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface UsersTableProps {
  users: User[];
  currentUserId: string;
  setUserRole: (userId: string, role: Role) => void;
  removeUser: (userId: string) => void;
  onUserUpdated: () => void;
}

export function UsersTable({
  users,
  currentUserId,
  setUserRole,
  removeUser,
  onUserUpdated,
}: UsersTableProps) {
  const [deleteUser, setDeleteUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleDeleteUser = async () => {
    setIsLoading(true);
    try {
      await removeUser(deleteUser?.id ?? "");
      toast.success("User deleted successfully");
      onUserUpdated();
    } catch {
      toast.error("Failed to delete user");
    } finally {
      setIsLoading(false);
      setDeleteUser(null);
    }
  };

  const handleSetUserRole = async (userId: string, role: Role) => {
    setIsLoading(true);
    try {
      await setUserRole(userId, role);
      toast.success("User role updated successfully");
      onUserUpdated();
    } catch {
      toast.error("Failed to update user role");
    } finally {
      setIsLoading(false);
    }
  };

  const getRoleBadgeVariant = (role: Role) => {
    switch (role) {
      case "admin":
        return "default";
      case "member":
        return "secondary";
      default:
        return "outline";
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">{user.name}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <Badge variant={getRoleBadgeVariant(user.role as Role)}>
                  {user.role}
                </Badge>
              </TableCell>
              <TableCell>{formatDate(user.createdAt)}</TableCell>
              <TableCell>
                {user.id !== currentUserId && (
                  <DropdownMenu>
                    <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted">
                      <HugeiconsIcon
                        icon={MoreHorizontalIcon}
                        className="h-4 w-4"
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {user.role !== "admin" && (
                        <DropdownMenuItem
                          onClick={() => handleSetUserRole(user.id, "admin")}
                          disabled={isLoading}
                        >
                          <HugeiconsIcon
                            icon={UserAdd01Icon}
                            className="mr-2 h-4 w-4"
                          />
                          Promote to Admin
                        </DropdownMenuItem>
                      )}
                      {user.role !== "member" && (
                        <DropdownMenuItem
                          onClick={() => handleSetUserRole(user.id, "member")}
                          disabled={isLoading}
                        >
                          <HugeiconsIcon
                            icon={UserIcon}
                            className="mr-2 h-4 w-4"
                          />
                          Set as Member
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleteUser(user)}
                        disabled={isLoading}
                      >
                        <HugeiconsIcon
                          icon={Delete02Icon}
                          className="mr-2 h-4 w-4"
                        />
                        Delete User
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <AlertDialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deleteUser?.name}? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={isLoading}
            >
              {isLoading ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
