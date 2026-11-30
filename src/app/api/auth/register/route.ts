import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";
import {
  createUserAccount,
  toPublicUser,
} from "@/lib/db/store";
import type { UserPreferencesState } from "@/types/market";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      guestPreferences?: Partial<UserPreferencesState>;
    };

    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const record = await createUserAccount({
      email,
      password,
      displayName: body.displayName,
      guestPreferences: body.guestPreferences,
    });

    const token = await signSessionToken({
      sub: record.id,
      email: record.email,
    });

    const res = NextResponse.json({
      user: toPublicUser(record),
      preferences: record.preferences,
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Registration failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
