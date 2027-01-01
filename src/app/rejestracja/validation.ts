export function validate(input: unknown) {
  const { handle, email, password, confirmPassword } = (input ?? {}) as Record<
    string,
    unknown
  >;
  const name = typeof handle === "string" ? handle.normalize("NFC") : "";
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

  const errors = { password: "", confirmPassword: "" };
  const reason = passwordCode(value);
  if (reason) errors.password = passwordMessages[reason];
  if (!repeat) errors.confirmPassword = "Powtórz hasło.";
  else if (value !== repeat) errors.confirmPassword = "Hasła się nie zgadzają.";
  return errors;
}

export const identityMessages = {
  brak: "Wpisz adres e-mail lub nick.",
  nick: "Nick musi mieć od 3 do 30 znaków.",
  "nick-zastrzezony":
    "Ten nick jest zastrzeżony dla zespołu Skribo. Wybierz inny.",
  "nick-spacja": "Usuń spacje z nicku.",
  "nick-znak":
    "Niedozwolony znak w nicku. Użyj liter polskich lub angielskich, cyfr, kropki, myślnika lub podkreślenia.",
  "nick-krawedz": "Zacznij i zakończ nick literą lub cyfrą.",
  "nick-kropki": "Usuń jedną z dwóch sąsiadujących kropek.",
  "nick-ukryty": "Nick zawiera niewidoczny znak. Wpisz go ponownie.",
  "email-ukryty": "Adres zawiera niewidoczny znak. Wpisz go ponownie.",
  spacje: "Usuń spacje z adresu e-mail.",
  "email-znak":
    "Niedozwolony znak w adresie e-mail. Sprawdź część przed @ i nazwę domeny.",
  "email-malpa": "Adres e-mail musi zawierać dokładnie jeden znak @.",
  "email-dlugosc":
    "Adres e-mail może mieć najwyżej 254 znaki, w tym 64 przed @.",
  email: "Wpisz adres w formacie nazwa@domena.pl.",
};

const invisible = /[\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}]/u;
export function nickCode(value: string) {
  const name = value.normalize("NFC");
  if (invisible.test(name)) return "nick-ukryty";
  if (/\s/.test(name)) return "nick-spacja";
  if (/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ0-9._-]/.test(name)) return "nick-znak";
  if (name.length < 3 || name.length > 30) return "nick";
  if (/^[._-]|[._-]$/.test(name)) return "nick-krawedz";
  if (name.includes("..")) return "nick-kropki";
  return null;
}
// Wyłącznie dla nowych kont. Nie zmieniamy nazwy zapisywanej w profilu.
const protectedNames = [
  "skribo",
  "admin",
  "administrator",
  "administracja",
  "moderator",
  "moderacja",
  "moderatorka",
  "support",
  "helpdesk",
  "obsluga",
  "pomoc",
  "redakcja",
  "webmaster",
  "root",
  "system",
  "security",
  "bezpieczenstwo",
  "moderators",
  "admins",
];
const officialRoles = [
  "team",
  "zespol",
  "ekipa",
  "staff",
  "official",
  "oficjalny",
  "oficjalne",
  "oficjalna",
  "pl",
  "polska",
  "kontakt",
  "help",
  "mod",
  "owner",
  "wlasciciel",
];
const lookalikes: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  ł: "i",
  l: "i",
};
function skeleton(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[0134578łl]/g, (c) => lookalikes[c]);
}
const protectedKeys = new Set(protectedNames.map(skeleton));
const officialKeys = new Set(officialRoles.map(skeleton));
const brand = skeleton("skribo");
function reserved(name: string) {
  const tokens = name.toLowerCase().split(/[._-]+/);
  const joined = tokens.join("");

  if (tokens.some((t) => protectedKeys.has(skeleton(t)))) return true;
  // Cyfry mogą być zarówno zamiennikami liter, jak i numerem konta.
  for (const word of [
    joined,
    joined.replace(/^\d+|\d+$/g, ""),
    joined.replace(/\d/g, ""),
  ]) {
    const k = skeleton(word);
    if (protectedKeys.has(k)) return true;
    if (k.includes(brand)) return true;
    if (
      /(admin|moderator|support|moderacja|administracja|helpdesk)$/.test(k) ||
      /^(admin|moderator|support|moderacja|administracja|helpdesk)/.test(k)
    )
      return true;
    for (const role of protectedKeys) {
      if (k.endsWith(role) && officialKeys.has(k.slice(0, -role.length)))
        return true;
    }
  }
  return false;
}
export function registrationNickCode(name: string) {
  return nickCode(name) ?? (reserved(name) ? "nick-zastrzezony" : null);
}

export function handleIssue(name: string) {
  if (!name) return "Wpisz nick.";
  const code = registrationNickCode(name);
  return code ? identityMessages[code] : "";
}
// Wspólny wzorzec dla API, aplikacji i wersji HTML bez Reacta.
export const emailFormat =
  /^(?=.{1,254}$)(?=[^@]{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export const invalidLocalCharacter = /[^a-z0-9.!#$%&'*+/=?^_`{|}~-]/i;
export function mailCode(value: string) {
  if (invisible.test(value)) return "email-ukryty";
  if (/\s/.test(value)) return "spacje";
  if (value.length > 254) return "email-dlugosc";
  const parts = value.split("@");
  if (parts.length !== 2) return "email-malpa";
  const [local, domain] = parts;
  if (local.length > 64) return "email-dlugosc";
  if (invalidLocalCharacter.test(local) || /[^a-z0-9.-]/i.test(domain))
    return "email-znak";
  return emailFormat.test(value) ? null : "email";
}
export function emailIssue(value: string) {
  if (!value) return "Wpisz adres e-mail.";
  const code = mailCode(value);
  return code ? identityMessages[code] : "";
}

// Mała lokalna lista całych haseł. Nie blokujemy słów wewnątrz dłuższych fraz.
const commonPasswords = new Set([
  "123456789012345",
  "1234567890123456",
  "12345678901234567890",
  "123456789123456789",
  "passwordpassword",
  "password123456789",
  "qwertyuiopasdfgh",
  "qwertyuiop123456",
  "qwerty123456789",
  "111111111111111",
  "000000000000000",
  "aaaaaaaaaaaaaaa",
]);

export const passwordMessages = {
  puste: "Wpisz hasło.",
  sterujace:
    "Usuń z hasła znaki sterujące, np. tabulator lub znak nowego wiersza.",
  krotkie: "Hasło musi mieć co najmniej 15 znaków.",
  dlugie: "Hasło może mieć najwyżej 128 znaków.",
  popularne: "To hasło jest zbyt popularne. Wybierz inną, dłuższą frazę.",
};
export function passwordCode(value: string) {
  if (!value.trim()) return "puste";
  if (/[\p{Cc}\p{Cs}\u2028\u2029]/u.test(value)) return "sterujace";
  const length = [...value].length;
  if (length < 15) return "krotkie";
  if (length > 128) return "dlugie";
  return commonPasswords.has(value.toLowerCase()) ? "popularne" : null;
}
export function immediateIssue(code: string | null) {
  return (
    code?.endsWith("-ukryty") ||
    code?.endsWith("-znak") ||
    code === "spacje" ||
    code === "nick-zastrzezony" ||
    code === "nick-spacja"
  );
}
