export function validate(input: unknown) {
  const { handle, email, password, confirmPassword } = (input ?? {}) as Record<
    string,
    unknown
  >;
  const name = typeof handle === "string" ? handle : "";
  const mail = typeof email === "string" ? email : "";
  const handleError = handleIssue(name);
  if (handleError) return { field: "handle", error: handleError } as const;
  const emailError = emailIssue(mail);
  if (emailError) return { field: "email", error: emailError } as const;
  const errors = passwordIssues(password, confirmPassword);
  if (errors.password || typeof password !== "string")
    return { field: "password", error: errors.password } as const;
  if (errors.confirmPassword)
    return { field: "confirmPassword", error: errors.confirmPassword } as const;
  return {
    data: {
      handle: name.toLowerCase(),
      displayName: name,
      email: mail.toLowerCase(),
      password,
    },
  } as const;
}

export function passwordIssues(password: unknown, repeat: unknown) {
  const value = typeof password === "string" ? password : "";
  const length = [...value].length;
  const errors = { password: "", confirmPassword: "" };
  if (!value.trim()) errors.password = "Wpisz hasło.";
  else if (length < 15)
    errors.password = "Hasło musi mieć co najmniej 15 znaków.";
  else if (length > 128)
    errors.password = "Hasło może mieć najwyżej 128 znaków.";
  if (!repeat) errors.confirmPassword = "Powtórz hasło.";
  else if (value !== repeat) errors.confirmPassword = "Hasła się nie zgadzają.";
  return errors;
}

export function handleIssue(name: string) {
  if (!name) return "Wpisz nick.";
  if (name.length < 3 || name.length > 30)
    return "Nick musi mieć od 3 do 30 znaków.";
  if (/\s/.test(name)) return "Usuń spacje z nicku.";
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,28}[a-zA-Z0-9]$/.test(name) ||
    name.includes("..")
  )
    return "Użyj liter A–Z lub cyfr. Między nimi możesz wstawić kropkę, myślnik lub podkreślenie. Unikaj dwóch kropek obok siebie.";
  return "";
}
// Wspólny wzorzec dla API, aplikacji i wersji HTML bez Reacta.
export const emailFormat =
  /^(?=.{1,254}$)(?=[^@]{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function emailIssue(value: string) {
  if (!value) return "Wpisz adres e-mail.";
  if (/\s/.test(value)) return "Usuń spacje z adresu e-mail.";
  if (!emailFormat.test(value))
    return "Wpisz adres w formacie nazwa@domena.pl.";
  return "";
}
