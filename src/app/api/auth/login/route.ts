import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";
import {
  findUserByEmail,
  hashPassword,
  toPublicUser,
  updateUserPreferences,
} from "@/lib/db/store";
import type { UserPreferencesState } from "@/types/market";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      guestPreferences?: Partial<UserPreferencesState>;
    };

    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    const record = await findUserByEmail(email);
    if (!record) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const candidateHash = hashPassword(password, record.salt);
    const valid = crypto.timingSafeEqual(
      Buffer.from(candidateHash, "hex"),
      Buffer.from(record.passwordHash, "hex")
    );

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Smooth guest -> member transition: if account has zero portfolio items and guest added positions, merge them
    let preferences = record.preferences;
    if (
      preferences.portfolio.length === 0 &&
      body.guestPreferences?.portfolio &&
      body.guestPreferences.portfolio.length > 0
    ) {
      const merged = await updateUserPreferences(record.id, {
        portfolio: body.guestPreferences.portfolio,
      });
      if (merged) preferences = merged;
    }

    const token = await signSessionToken({
      sub: record.id,
      email: record.email,
    });

    const res = NextResponse.json({
      user: toPublicUser(record),
      preferences,
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Authentication failed." },
      { status: 500 }
    );
  }
}
