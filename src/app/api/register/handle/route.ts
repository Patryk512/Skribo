import { localRequest } from "../../../../server/registration";
import { database } from "../../../../server/database";
import { handleIssue } from "../../../rejestracja/validation";

export async function POST(request: Request) {
  if (!localRequest(request)) return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 999) > 128)
    return new Response(null, { status: 413 });
  const handle = await request.text();
  if (handleIssue(handle)) return new Response(null, { status: 400 });
  try {
    const profile = await database().profile.findUnique({
      where: { handle: handle.toLowerCase() },
      select: { handle: true },
    });
    return Response.json(
      { available: !profile },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
