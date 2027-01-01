import { randomUUID } from "node:crypto";
import { localRequest, digest, validToken } from "../../../server/registration";
import { database } from "../../../server/database";
import { hashPassword } from "../../../server/password";
import {
  validate,
  mailCode,
  registrationNickCode,
  passwordCode,
} from "../../rejestracja/validation";

let active = 0;
function redirectTo(state: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: "/rejestracja/" + state, "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type")?.split(";")[0];
  const form = type === "application/x-www-form-urlencoded";
  function error(status: number, message: string) {
    if (form)
      return redirectTo(
        status === 409 ? "zajete" : status === 400 ? "popraw" : "ponow",
      );
    return Response.json({ error: message }, { status });
  }
  if (!localRequest(request))
    return error(403, "Rejestracja dostępna tylko lokalnie.");
  const token = form
    ? randomUUID()
    : (request.headers.get("x-registration-key") ?? randomUUID());
  if (!validToken(token)) return error(400, "Spróbuj ponownie.");
  if (!form && type !== "application/json") return error(415, "Wymagany JSON.");
  const length = Number(request.headers.get("content-length"));
  if (!Number.isInteger(length) || length < 1 || length > 4096)
    return error(413, "Nieprawidłowa wielkość danych.");
  const input = form
    ? Object.fromEntries(new URLSearchParams(await request.text()))
    : await request.json().catch(() => null);
  const result = validate(input);
  if (!result.data) {
    if (form && result.field === "password") {
      return redirectTo(passwordCode(input.password ?? "") ?? "haslo");
    }
    if (form && "field" in result && result.field === "confirmPassword")
      return redirectTo("hasla");
    if (form)
      return redirectTo(
        result.field === "handle"
          ? (registrationNickCode(input.handle ?? "") ?? "nick")
          : (mailCode(input.email ?? "") ?? "email"),
      );
    return Response.json(
      { field: result.field, error: result.error },
      { status: 400 },
    );
  }
  if (active >= 2)
    return error(429, "Trwa rejestracja innych osób. Spróbuj za chwilę.");
  active++;
  try {
    const { email, password, handle, displayName } = result.data;
    const passwordHash = await hashPassword(password);
    await database().user.create({
      data: {
        email,
        passwordHash,
        registrationKey: digest(token),
        profile: { create: { handle, displayName } },
        roles: { create: { role: { connect: { code: "USER" } } } },
      },
      select: { id: true },
    });
    if (form) {
      const response = redirectTo("gotowe");
      response.headers.set(
        "Set-Cookie",
        `skribo_receipt=${token}; Path=/rejestracja/gotowe; Max-Age=120; HttpOnly; SameSite=Strict`,
      );
      return response;
    }
    return Response.json({ created: true }, { status: 201 });
  } catch (cause) {
    if (cause instanceof Error && "code" in cause && cause.code === "P2002") {
      if (form) return redirectTo("zajete");
      const data = await database()
        .profile.findUnique({
          where: { handle: result.data.handle },
          select: { handle: true },
        })
        .catch(() => null);
      return Response.json(
        data
          ? {
              field: "handle",
              error: "Ten nick jest już zajęty. Wybierz inny.",
            }
          : { field: "email", error: "Nie można użyć tego adresu e-mail." },
        { status: 409 },
      );
    }
    return error(
      503,
      "Nie udało się utworzyć konta. Spróbuj ponownie za chwilę.",
    );
  } finally {
    active--;
  }
}
