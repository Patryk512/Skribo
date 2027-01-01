import {
  identityMessages,
  nickCode,
  mailCode,
} from "../rejestracja/validation";

export const messages = {
  dane: "Wpisz nick lub e-mail oraz hasło.",
  blad: "Nieprawidłowy nick, e-mail lub hasło.",
  limit: "Zbyt wiele prób logowania. Spróbuj ponownie za maksymalnie 15 minut.",
  ponow: "Logowanie jest chwilowo niedostępne. Spróbuj ponownie za chwilę.",
  lokalnie:
    "Logowanie działa tylko w lokalnej wersji na komputerze, na którym uruchomiono Skribo.",
  ...identityMessages,
};
export function identifierIssue(value: string) {
  if (!value) return "brak";
  return value.includes("@") ? mailCode(value) : nickCode(value);
}
export function identifierError(value: string) {
  const issue = identifierIssue(value);
  return issue ? messages[issue] : "";
}
