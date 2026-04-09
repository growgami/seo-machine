import { NextResponse } from "next/server";

import {
  getSimpleAuthToken,
  getSimpleAuthUser,
  isValidSimpleAuth,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";
import { ensureSimpleAuthUserExists } from "@/lib/auth/simple-auth-user";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  if (
    !body?.email ||
    !body.password ||
    !isValidSimpleAuth(body.email, body.password)
  ) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 },
    );
  }

  try {
    await ensureSimpleAuthUserExists();
  } catch (error) {
    console.error("Failed to ensure simple auth user on login:", error);
    return NextResponse.json(
      { error: "Unable to initialize account. Please try again." },
      { status: 500 },
    );
  }

  const response = NextResponse.json({ user: getSimpleAuthUser() });
  response.cookies.set({
    name: SIMPLE_AUTH_COOKIE,
    value: getSimpleAuthToken(),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
