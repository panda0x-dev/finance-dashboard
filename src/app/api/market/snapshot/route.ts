import { NextRequest, NextResponse } from "next/server";
import { buildUnifiedMarketSnapshot } from "@/lib/providers/snapshot";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const extraParam = req.nextUrl.searchParams.get("ids") ?? "";
    const extraIds = extraParam
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 32)
      .slice(0, 60);

    const snapshot = await buildUnifiedMarketSnapshot(extraIds);

    return NextResponse.json(snapshot, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load market snapshot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
