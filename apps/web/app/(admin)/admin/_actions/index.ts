"use server";

import { cookies } from "next/headers";

import type { Role } from "@/lib/auth/types";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { user } from "@/db/schema";
import {
  isValidSimpleAuthToken,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";

async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SIMPLE_AUTH_COOKIE)?.value;
  if (!token || !isValidSimpleAuthToken(token)) {
    throw new Error("Unauthorized");
  }
}

export async function listUsers() {
  await requireAdmin();
  return db.query.user.findMany({});
}

export async function deleteUser({ userId }: { userId: string }) {
  await requireAdmin();
  await db.delete(user).where(eq(user.id, userId));
}

export async function setUserRole({
  userId,
  role,
}: {
  userId: string;
  role: Role;
}) {
  await requireAdmin();
  await db.update(user).set({ role }).where(eq(user.id, userId));
}
