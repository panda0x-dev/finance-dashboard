import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth/jwt";
import { findUserById, toPublicUser } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ user: null, preferences: null });
  }

  const record = await findUserById(session.sub);
  if (!record) {
    return NextResponse.json({ user: null, preferences: null });
  }

  return NextResponse.json({
    user: toPublicUser(record),
    preferences: record.preferences,
  });
}
