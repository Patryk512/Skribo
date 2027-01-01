import { reserveHandleCheck } from "../../../../server/handleLimit";
import { localRequest } from "../../../../server/registration";
import { database } from "../../../../server/database";
import { handleIssue } from "../../../rejestracja/validation";

export async function POST(request: Request) {
  if (!localRequest(request)) return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 999) > 128)
    return new Response(null, { status: 413 });
  const wait = reserveHandleCheck();
  if (wait)
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(wait), "Cache-Control": "no-store" },
    });
  const handle = (await request.text()).normalize("NFC");
  const error = handleIssue(handle);
  if (error)
    return Response.json(
      { error, available: false },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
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
