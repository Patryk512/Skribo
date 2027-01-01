import { notFound } from "next/navigation";
import { identityMessages, passwordMessages } from "../validation";
import Registration from "../Registration";
export const instant = false;

const messages: Record<string, string> = {
  ...identityMessages,
  ...passwordMessages,
  haslo: "Wpisz hasło o długości od 15 do 128 znaków.",
  hasla: "Hasła się nie zgadzają.",
  nick: "Wybierz nick o długości 3–30 znaków bez spacji.",
  email: "Wpisz poprawny adres e-mail bez spacji.",
  zajete:
    "Nick lub adres e-mail jest już zajęty. Wybierz inny i spróbuj ponownie.",
  popraw:
    "Sprawdź nick i adres e-mail. Wpisz hasło o długości od 15 do 128 znaków.",
  ponow: "Nie udało się założyć konta. Spróbuj ponownie za chwilę.",
};
export function generateStaticParams() {
  return Object.keys(messages).map((stan) => ({ stan }));
}
export default async function Result({
  params,
}: {
  params: Promise<{ stan: string }>;
}) {
  const { stan } = await params;
  if (!Object.prototype.hasOwnProperty.call(messages, stan)) notFound();
  return (
    <Registration
      initialField={
        stan.startsWith("nick")
          ? "handle"
          : stan.startsWith("email") || stan === "spacje"
            ? "email"
            : stan === "haslo" || Object.hasOwn(passwordMessages, stan)
              ? "password"
              : stan === "hasla"
                ? "confirmPassword"
                : undefined
      }
      initialError={messages[stan]}
    />
  );
}
