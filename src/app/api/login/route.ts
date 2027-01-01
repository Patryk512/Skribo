import type { NextRequest } from "next/server";
import { database } from "../../../server/database";
import { localRequest } from "../../../server/registration";
import { verifyPassword } from "../../../server/password";
import { reserveAttempt } from "../../../server/auth/limit";
import { createSession, noStore } from "../../../server/auth/session";
import { messages, identifierIssue } from "../../logowanie/messages";

let active = 0;
export async function POST(req: NextRequest) {
  const type = req.headers.get("content-type")?.split(";")[0];
  const form = type === "application/x-www-form-urlencoded";
  function fail(status: number, code: keyof typeof messages, wait?: number) {
    const headers = new Headers(noStore);
    if (wait) headers.set("Retry-After", String(wait));
    if (form) {
      headers.set("Location", "/logowanie/" + code);
      return new Response(null, { status: 303, headers });
    }
    return Response.json({ error: messages[code] }, { status, headers });
  }
  if (!localRequest(req)) return fail(403, "lokalnie");
  if (!form && type !== "application/json") return fail(415, "dane");
  const size = Number(req.headers.get("content-length"));
  if (!Number.isInteger(size) || size < 1 || size > 4096)
    return fail(400, "dane");
  const body = form
    ? Object.fromEntries(new URLSearchParams(await req.text()))
    : await req.json().catch(() => null);
  if (typeof body?.identifier !== "string") return fail(400, "dane");
  const issue = identifierIssue(body.identifier);
  if (issue) return fail(400, issue);
  const identifier = body.identifier.normalize("NFC").toLowerCase();
  const password = body.password;
  if (typeof password !== "string" || !password || password.length > 256)
    return fail(400, "dane");
  if (active >= 2) return fail(503, "ponow", 2);
  active++;
  try {
    const user = await database().user.findFirst({
      where: identifier.includes("@")
        ? { email: identifier }
        : { profile: { is: { handle: identifier } } },
      select: { id: true, passwordHash: true },
    });
    const { key, wait } = await reserveAttempt(user?.id, identifier);
    if (wait) return fail(429, "limit", wait);
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!user || !valid) return fail(401, "blad");
    const cookie = await createSession(
      req,
      user.id,
      form ? body.remember === "on" : body.remember === true,
      key,
    );
    const headers = { ...noStore, "Set-Cookie": cookie };
    if (form)
      return new Response(null, {
        status: 303,
        headers: { ...headers, Location: "/api/session?view=account" },
      });
    return Response.json({ authenticated: true }, { headers });
  } catch {
    return fail(503, "ponow");
  } finally {
    active--;
  }
}
