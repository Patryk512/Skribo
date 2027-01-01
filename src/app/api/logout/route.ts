import type { NextRequest } from "next/server";
import { localRequest } from "../../../server/registration";
import {
  revokeSession,
  sessionCookie,
  noStore,
} from "../../../server/auth/session";
export async function POST(req: NextRequest) {
  if (!localRequest(req))
    return new Response(null, { status: 403, headers: noStore });
  try {
    await revokeSession(req);
    const headers = { ...noStore, "Set-Cookie": sessionCookie("", 0) };
    if (
      req.headers
        .get("content-type")
        ?.startsWith("application/x-www-form-urlencoded")
    )
      return new Response(null, {
        status: 303,
        headers: { ...headers, Location: "/" },
      });
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response("Nie udało się wylogować. Spróbuj ponownie.", {
      status: 503,
      headers: noStore,
    });
  }
}
