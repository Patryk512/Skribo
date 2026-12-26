import { createHash } from "node:crypto";
import { database } from "./database";

export function localRequest(request: Request) {
  const host = request.headers.get("host") ?? "";
  return (
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    request.headers.get("origin") === "http://" + host
  );
}
export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function validToken(token: unknown): token is string {
  return (
    typeof token === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      token,
    )
  );
}
export async function confirmed(token: string) {
  if (!validToken(token)) return false;
  const user = await database().user.findUnique({
    where: { registrationKey: digest(token) },
    select: { createdAt: true },
  });
  return !!user && Date.now() - user.createdAt.getTime() < 15 * 60 * 1000;
}
