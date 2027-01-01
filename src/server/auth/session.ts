import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { database } from "../database";
import { digest } from "../registration";

const cookie = "skribo_session";
export const noStore = { "Cache-Control": "private, no-store" };
export function sessionCookie(token: string, lifetime?: number) {
  const age = lifetime === undefined ? "" : "; Max-Age=" + lifetime;
  // Środowisko lokalne działa po HTTP. Poza nim wymagamy HTTPS.
  return (
    cookie +
    "=" +
    token +
    "; Path=/; HttpOnly; SameSite=Lax" +
    age +
    (process.env.NODE_ENV === "production" ? "; Secure" : "")
  );
}
function readHash(req: NextRequest) {
  const token = req.cookies.get(cookie)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : undefined;
}
export async function createSession(
  req: NextRequest,
  userId: string,
  remember: boolean,
  limitKey: string,
) {
  const lifetime = remember ? 30 * 86400 : 12 * 3600;
  const token = randomBytes(32).toString("hex");
  const previous = readHash(req);
  await database().$transaction(async (tx) => {
    if (previous)
      await tx.session.updateMany({
        where: { tokenHash: previous, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await tx.session.create({
      data: {
        userId,
        tokenHash: digest(token),
        expiresAt: new Date(Date.now() + lifetime * 1000),
      },
    });
    await tx.loginLimit.deleteMany({ where: { key: limitKey } });
  });
  return sessionCookie(token, remember ? lifetime : undefined);
}
export async function currentSession(req: NextRequest) {
  const tokenHash = readHash(req);
  if (!tokenHash) return null;
  const session = await database().session.findFirst({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    select: {
      expiresAt: true,
      user: { select: { profile: { select: { displayName: true } } } },
    },
  });
  if (!session?.user.profile) return null;
  return {
    displayName: session.user.profile.displayName,
    expiresAt: session.expiresAt,
  };
}
export async function revokeSession(req: NextRequest) {
  const tokenHash = readHash(req);
  if (tokenHash)
    await database().session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
}
