import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";

const password = parse(
  readFileSync("infra/postgres/.env"),
).SKRIBO_TEST_PASSWORD;
const db = new pg.Client({
  host: "127.0.0.1",
  port: 5434,
  user: "skribo_test",
  database: "skribo_test",
  password,
});
const origin = "http://127.0.0.1:3118";

const suffix = randomBytes(6).toString("hex");
const handle = "Nocny.Pociąg" + suffix;
const email = "qa.o'neil+" + suffix + "@example.com";
const secret = " \";'✨ Żółw " + randomBytes(21).toString("hex") + " ";
const hash = (text) => createHash("sha256").update(text).digest("hex");
let userId;
const unknown = "brak" + suffix;
async function post(path, body, cookie = "", source = origin) {
  return fetch(origin + "/api/" + path, {
    method: "POST",
    headers: { origin: source, "content-type": "application/json", cookie },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}
function login(identifier, password = secret, remember = false, cookie = "") {
  return post("login", { identifier, password, remember }, cookie);
}
async function current(cookie = "") {
  const res = await fetch(origin + "/api/session", { headers: { cookie } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  return (await res.json()).session;
}
function sessionCookie(res, remember) {
  assert.equal(res.status, 200);
  const header = res.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Lax/i);
  assert.match(header, /; Secure/i);
  if (remember) assert.match(header, /Max-Age=2592000/);
  else assert.doesNotMatch(header, /Max-Age/i);
  return header.split(";")[0];
}
await db.connect();
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3118"],
  {
    env: { ...process.env, SKRIBO_DB: "test" },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Timeout Next.js")), 30000);
    server.stdout.on("data", (data) => {
      if (data.toString().includes("Ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Next.js zakończył pracę"));
    });
  });
  assert.equal(
    (
      await post("register", {
        handle,
        email,
        password: secret,
        confirmPassword: secret,
      })
    ).status,
    201,
  );
  userId = (await db.query("SELECT id FROM users WHERE email=$1", [email]))
    .rows[0].id;
  for (const [name, expected] of [
    [handle.toUpperCase(), false],
    [handle.normalize("NFD"), false],
    [handle.replace("ą", "a"), true],
  ]) {
    const res = await fetch(origin + "/api/register/handle", {
      method: "POST",
      headers: { origin },
      body: name,
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).available, expected);
  }
  console.log(
    "PASS polskie litery, wielkość liter, normalizacja i odrębny nick bez ogonka",
  );
  assert.equal(await current(), null);
  assert.equal((await post("login", {})).status, 400);
  assert.equal(
    (
      await post(
        "login",
        { identifier: email, password: secret },
        "",
        "https://example.org",
      )
    ).status,
    403,
  );
  for (const identifier of [
    "test@pl",
    "test@@example.com",
    "test@.pl",
    "test@domena..pl",
    " test@example.com",
    "jan nowak",
    "a;b",
    "użytkownik\u200B",
    "a\u202Eb",
    "a\u0000b",
    "abc💬",
    "a;bc@example.com",
    "abc@exam\u200Bple.com",
  ]) {
    assert.equal((await login(identifier)).status, 400);
  }
  const punctuation = await login("a;bc");
  assert.match((await punctuation.json()).error, /Niedozwolony znak w nicku/);
  const html = await fetch(origin + "/api/login", {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ identifier: "test@pl", password: secret }),
    redirect: "manual",
  });
  assert.equal(html.status, 303);
  assert.equal(html.headers.get("location"), "/logowanie/email");
  console.log("PASS walidacja e-maila i nicku w API oraz formularzu HTML");
  const missing = await login(unknown);
  const wrong = await login(handle, "wrong");
  assert.equal(missing.status, 401);
  assert.equal(wrong.status, 401);
  assert.deepEqual(await missing.json(), await wrong.json());
  console.log("PASS błędne dane, brak sesji i obcy origin");

  const first = sessionCookie(
    await login(handle.toUpperCase().normalize("NFD")),
    false,
  );
  const me = await current(first);
  assert.equal(me.displayName, handle);
  assert.deepEqual(Object.keys(me).sort(), ["displayName", "expiresAt"]);
  assert.ok(
    Math.abs(Date.parse(me.expiresAt) - Date.now() - 12 * 3600000) < 60000,
  );
  const raw = first.split("=")[1];
  const rows = await db.query(
    "SELECT token_hash FROM sessions WHERE user_id=$1",
    [userId],
  );
  assert.equal(rows.rows[0].token_hash, hash(raw));
  const second = sessionCookie(
    await login(email.toUpperCase(), secret, true, first),
    true,
  );
  assert.notEqual(first, second);
  assert.equal(await current(first), null);
  assert.ok(
    Math.abs(
      Date.parse((await current(second)).expiresAt) -
        Date.now() -
        30 * 86400000,
    ) < 60000,
  );
  console.log("PASS nick, e-mail, rotacja, hash sesji, 12 godzin i 30 dni");

  const other = sessionCookie(await login(handle), false);
  assert.equal(
    (await post("logout", {}, second, "https://example.org")).status,
    403,
  );
  assert.ok(await current(second));
  const logout = await post("logout", {}, second);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal(await current(second), null);
  assert.ok(await current(other));
  await db.query(
    "UPDATE sessions SET created_at=NOW()-interval '2 days',expires_at=NOW()-interval '1 day' WHERE user_id=$1",
    [userId],
  );
  assert.equal(await current(other), null);
  console.log("PASS unieważnienie, niezależne sesje i wygaśnięcie");

  for (let i = 0; i < 5; i++)
    assert.equal((await login(i % 2 ? email : handle, "wrong")).status, 401);
  const blocked = await login(email);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  await db.query(
    "UPDATE login_limits SET expires_at=NOW()-interval '1 second' WHERE key=$1",
    [hash("account:" + userId)],
  );
  assert.equal((await login(handle)).status, 200);
  console.log("PASS wspólny limit prób i odblokowanie");
} finally {
  server.kill();
  try {
    await db.query("DELETE FROM login_limits WHERE key IN ($1,$2)", [
      hash("account:" + userId),
      hash("unknown:" + unknown),
    ]);
    await db.query("DELETE FROM users WHERE email=$1", [email]);
  } finally {
    await db.end();
  }
}
