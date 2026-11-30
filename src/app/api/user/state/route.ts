import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth/jwt";
import { updateUserPreferences } from "@/lib/db/store";
import type { UserPreferencesState } from "@/types/market";

export async function PUT(req: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const patch = (await req.json()) as Partial<UserPreferencesState>;
    const updated = await updateUserPreferences(session.sub, patch);
    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ preferences: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid preferences payload" },
      { status: 400 }
    );
  }
}
