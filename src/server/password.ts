import { randomBytes, scrypt } from "node:crypto";

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const N = 131072,
    r = 8,
    p = 1;
  const hash = await new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N, r, p, maxmem: 192 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
  return [
    "scrypt",
    N,
    r,
    p,
    salt.toString("base64"),
    hash.toString("base64"),
  ].join("$");
}
