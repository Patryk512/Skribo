import type { NextRequest } from "next/server";
import { currentSession, noStore } from "../../../server/auth/session";
export async function GET(req: NextRequest) {
  try {
    const session = await currentSession(req);
    if (req.nextUrl.searchParams.get("view") === "account") {
      if (!session)
        return new Response(null, {
          status: 303,
          headers: { ...noStore, Location: "/logowanie" },
        });
      return new Response(
        `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Skribo</title><style>body{background:#e4f6ff;font:18px Arial;color:#101933}main{max-width:480px;background:white;padding:2rem;margin:10vh auto;border-radius:20px}button{padding:.8rem 1rem;background:#c3004d;border:0;border-radius:10px;color:white;font:inherit}</style><main><h1>Witaj w Skribo!</h1><p>Logowanie zakończone.</p><p><a href="/">Strona główna</a></p><form method="post" action="/api/logout"><button>Wyloguj się</button></form></main></html>`,
        { headers: { ...noStore, "Content-Type": "text/html; charset=utf-8" } },
      );
    }
    return Response.json({ session }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}
