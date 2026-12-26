import {
  confirmed,
  localRequest,
  validToken,
} from "../../../../server/registration";
export async function POST(request: Request) {
  const token = request.headers.get("x-registration-key");
  if (!localRequest(request) || !validToken(token))
    return new Response(null, { status: 403 });
  try {
    return Response.json(
      { created: await confirmed(token) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
