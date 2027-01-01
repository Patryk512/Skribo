import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const settings = { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 };
const prefix = "scrypt$131072$8$1$";
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, settings, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return prefix + salt.toString("base64") + "$" + key.toString("base64");
}

export async function verifyPassword(password: string, encoded?: string) {
  // Wykonaj taki sam kosztowny krok także dla nieznanego użytkownika.
  const parts = encoded?.startsWith(prefix)
    ? encoded.slice(prefix.length).split("$")
    : [];
  const salt = Buffer.from(parts[0] ?? "", "base64");
  const expected = Buffer.from(parts[1] ?? "", "base64");
  const valid =
    parts.length === 2 && salt.length === 16 && expected.length === 64;
  const actual = await derive(password, valid ? salt : Buffer.alloc(16));
  return valid && timingSafeEqual(actual, expected);
}
