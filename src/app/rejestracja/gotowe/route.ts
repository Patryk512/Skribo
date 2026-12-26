import type { NextRequest } from "next/server";
import { confirmed } from "../../../server/registration";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("skribo_receipt")?.value;
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (!token || !(await confirmed(token).catch(() => false))) {
    headers.set("Location", "/rejestracja");
    return new Response(null, { status: 303, headers });
  }
  headers.set(
    "Set-Cookie",
    "skribo_receipt=; Path=/rejestracja/gotowe; Max-Age=0; HttpOnly; SameSite=Strict",
  );
  headers.set("Content-Type", "text/html; charset=utf-8");
  return new Response(
    `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Konto utworzone | Skribo</title><style>body{background:#e4f6ff;color:#101933;font:18px/1.5 Arial;margin:0}main{max-width:740px;background:white;border-radius:20px;overflow:hidden;margin:10vh auto;box-shadow:0 12px 40px #10577524}section{padding:32px}h1{margin:0}a{display:inline-block;background:#c3004d;color:white;padding:12px 20px;text-decoration:none;border-radius:12px}img{width:100%;height:220px;object-fit:cover;object-position:center 90%}</style><main><img src="/skribo/kot.webp" alt=""><section role="status"><h1>Konto utworzone!</h1><p>Witaj w Skribo! Twój profil jest gotowy.</p><a href="/">Wróć na stronę główną</a></section></main></html>`,
    { headers },
  );
}
