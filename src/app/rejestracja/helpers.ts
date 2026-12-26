export function strength(password: string) {
  const length = [...password].length;
  const unique = new Set(password.toLowerCase()).size;
  if (!length) return 0;
  if (
    length < 15 ||
    unique < 6 ||
    /password|qwerty|123456|hasło|admin|abcdef/i.test(password) ||
    /^(.{1,12})\1+$/i.test(password)
  )
    return 1;
  return length >= 20 && unique >= 10 ? 3 : 2;
}

export async function lookup(key: string) {
  const response = await fetch("/api/register/status", {
    method: "POST",
    headers: { "x-registration-key": key },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw Error("status");
  return (await response.json()).created === true;
}

const slot = "skribo.pending";
export function remember(key: string) {
  try {
    if (key)
      sessionStorage.setItem(slot, JSON.stringify({ key, at: Date.now() }));
    else sessionStorage.removeItem(slot);
  } catch {
    /* Tryb prywatny może ograniczać zapis. */
  }
}
export function pending(): string {
  try {
    const item = JSON.parse(sessionStorage.getItem(slot) ?? "null");
    if (item && Date.now() - item.at < 15 * 60 * 1000) return item.key;
  } catch {}
  return "";
}
