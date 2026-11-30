import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "zen_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.ZEN_JWT_SECRET ||
    "zen-terminal-zero-config-local-hmac-key-2026";
  return new TextEncoder().encode(secret);
}

export interface SessionJwtPayload {
  sub: string;
  email: string;
}

export async function signSessionToken(
  payload: SessionJwtPayload
): Promise<string> {
  return new SignJWT({ email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export async function getAuthenticatedSession(): Promise<SessionJwtPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
