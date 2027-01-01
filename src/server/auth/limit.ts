import { database } from "../database";
import { digest } from "../registration";

// Jedno źródło czasu dla okna prób, jego wygaśnięcia i nagłówka Retry-After.
export async function reserveAttempt(
  userId: string | undefined,
  identifier: string,
) {
  const key = digest(userId ? "account:" + userId : "unknown:" + identifier);
  const db = database();
  await db.$executeRaw`DELETE FROM login_limits WHERE expires_at <= NOW()`;
  const [entry] = await db.$queryRaw<{ attempts: number; remaining: number }[]>`
   INSERT INTO login_limits ("key", attempts, expires_at)
   VALUES (${key}, 1, NOW() + INTERVAL '15 minutes')
   ON CONFLICT ("key") DO UPDATE SET
     attempts = CASE WHEN login_limits.expires_at <= NOW() THEN 1 ELSE LEAST(login_limits.attempts+1, 6) END,
     expires_at = CASE WHEN login_limits.expires_at <= NOW() THEN EXCLUDED.expires_at ELSE login_limits.expires_at END
   RETURNING attempts, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW())))::int AS remaining`;
  return { key, wait: entry.attempts > 5 ? Math.max(1, entry.remaining) : 0 };
}
