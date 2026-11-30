import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "finance-dashboard",
    version: "2.0.0-beta",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: Date.now(),
  });
}
