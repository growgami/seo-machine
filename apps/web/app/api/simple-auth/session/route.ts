import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  getSimpleAuthUser,
  isValidSimpleAuthToken,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";
import { ensureSimpleAuthUserExists } from "@/lib/auth/simple-auth-user";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SIMPLE_AUTH_COOKIE)?.value;

  if (!isValidSimpleAuthToken(token)) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  try {
    await ensureSimpleAuthUserExists();
  } catch (error) {
    console.error("Failed to ensure simple auth user:", error);
    return NextResponse.json({ user: null }, { status: 500 });
  }

  return NextResponse.json({ user: getSimpleAuthUser() });
}
