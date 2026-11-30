import React from "react";
import { buildUnifiedMarketSnapshot } from "@/lib/providers/snapshot";
import { getAuthenticatedSession } from "@/lib/auth/jwt";
import { findUserById, toPublicUser } from "@/lib/db/store";
import { TerminalProvider } from "@/context/TerminalContext";
import { TerminalShell } from "@/components/TerminalShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthenticatedSession();
  const userRecord = session ? await findUserById(session.sub) : null;

  const extraIds = userRecord
    ? [
        ...userRecord.preferences.cardOrder,
        ...userRecord.preferences.watchlistIds,
        ...userRecord.preferences.commodityIds,
        ...userRecord.preferences.portfolio.map((p) => p.assetId),
      ]
    : [];

  const snapshot = await buildUnifiedMarketSnapshot(extraIds);

  return (
    <TerminalProvider
      initialData={{
        snapshot,
        initialUser: userRecord ? toPublicUser(userRecord) : null,
        initialPreferences: userRecord ? userRecord.preferences : null,
      }}
    >
      <TerminalShell />
    </TerminalProvider>
  );
}
