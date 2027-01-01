import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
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
const origin = "http://127.0.0.1:3117";
const handle = "qa" + randomBytes(8).toString("hex");
const email = handle + "@example.com";
const passwordInput = randomBytes(20).toString("hex");
const credentials = {
  email: email.toUpperCase(),
  handle: handle.toUpperCase(),
  password: passwordInput,
  confirmPassword: passwordInput,
};
const token = randomUUID();
async function send(fields, status, key = randomUUID()) {
  const res = await fetch(origin + "/api/register", {
    method: "POST",
    headers: {
      origin,
      "x-registration-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...credentials, ...fields }),
  });
  assert.equal(res.status, status, await res.text());
}
await db.connect();
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3117"],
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
  await send({ password: "abc" }, 400);
  await send({ email: "abc" }, 400);
  for (const invalid of [
    " " + email,
    email + " ",
    "a b@example.com",
    "jan@",
    "@example.pl",
    "jan@@example.pl",
    "jan@example",
    "jan@example.c",
    "jan@-example.pl",
    "jan@example-.pl",
    "jan@example..pl",
    "jan..test@example.pl",
    ".jan@example.pl",
    "jan.@example.pl",
    "a".repeat(65) + "@example.pl",
    "jan@" + "a".repeat(64) + ".pl",
  ]) {
    await send({ email: invalid }, 400);
  }
  for (const handle of [
    "!",
    "jan;ek",
    "abc😊",
    "ab\u200Bc",
    "ab\u202Ec",
    "ab\u0000c",
    "a..b",
    ".abc",
    "abc_",
    "a".repeat(31),
  ]) {
    await send({ handle }, 400);
  }
  for (const email of [
    "a;bc@example.pl",
    "abc@exam\u200Bple.pl",
    "abc@do_main.pl",
  ])
    await send({ email }, 400);
  for (const password of [
    "123456789012345",
    passwordInput + "\u0000",
    passwordInput + "\t",
    passwordInput + "\n",
    "ę".repeat(129),
  ]) {
    await send({ password, confirmPassword: password }, 400);
  }
  console.log("PASS niedozwolone znaki i walidacja nowych haseł");
  for (const confirmPassword of [
    undefined,
    "",
    passwordInput + " ",
    passwordInput.slice(1),
  ])
    await send({ confirmPassword }, 400);
  console.log("PASS walidacja i potwierdzenie hasła");
  async function submitForm(expected, confirmPassword = passwordInput) {
    const res = await fetch(origin + "/api/register", {
      method: "POST",
      headers: { origin },
      body: new URLSearchParams({
        ...credentials,
        confirmPassword,
        email: "form-" + email,
        handle: handle + "form",
      }),
      redirect: "manual",
    });
    assert.equal(res.status, 303);
    if (expected === "gotowe") {
      const receipt = res.headers.get("set-cookie").split(";")[0];
      const direct = await fetch(origin + "/rejestracja/gotowe", {
        redirect: "manual",
      });
      assert.equal(direct.status, 303);
      const proof = await fetch(origin + "/rejestracja/gotowe", {
        headers: { cookie: receipt },
      });
      assert.equal(proof.status, 200);
      assert.match(await proof.text(), /Konto utworzone/);
    }
    const location = new URL(res.headers.get("location"), origin);
    assert.equal(
      location.pathname + location.search,
      "/rejestracja/" + expected,
    );
  }
  await submitForm("hasla", passwordInput + "x");
  await submitForm("gotowe");
  await submitForm("zajete");
  console.log("PASS formularz HTML, sukces i duplikat bez danych w adresie");
  async function available(name) {
    const res = await fetch(origin + "/api/register/handle", {
      method: "POST",
      headers: { origin },
      body: name,
    });
    assert.equal(res.status, 200);
    return (await res.json()).available;
  }
  async function check(key) {
    const res = await fetch(origin + "/api/register/status", {
      method: "POST",
      headers: { origin, "x-registration-key": key },
    });
    assert.equal(res.status, 200);
    return (await res.json()).created;
  }
  for (const name of [
    "AdMiN",
    "Skr1b0",
    "moderator.12",
    "S.u.p.p.o.r.t",
    "Skribo-Pomoc",
  ]) {
    await send({ handle: name }, 400);
  }
  const formBlocked = await fetch(origin + "/api/register", {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ ...credentials, handle: "admin" }),
    redirect: "manual",
  });
  assert.equal(
    formBlocked.headers.get("location"),
    "/rejestracja/nick-zastrzezony",
  );
  const probe = (name) =>
    fetch(origin + "/api/register/handle", {
      method: "POST",
      headers: { origin },
      body: name,
    });
  const reserved = await probe("ADMIN");
  assert.equal(reserved.status, 400);
  assert.equal((await reserved.json()).available, false);
  assert.equal(await available(handle), true);
  assert.equal(await check(token), false);
  await send({ role: "ADMIN" }, 201, token);
  assert.equal(await check(token), true);
  assert.equal(await check(randomUUID()), false);
  assert.equal(await available(handle.toUpperCase()), false);
  console.log("PASS dostępność nicku i odzyskanie potwierdzenia");
  const burst = await Promise.all(
    Array.from({ length: 28 }, (_, index) => probe("Blog" + index)),
  );
  assert.equal(burst.filter((r) => r.status === 200).length, 27);
  const limit = burst.find((r) => r.status === 429);
  assert.ok(limit);
  const wait = Number(limit.headers.get("retry-after"));
  assert.ok(wait > 0 && wait <= 60);
  console.log("PASS zastrzeżone nicki i limit 30 sprawdzeń na minutę");

  await send({ handle: handle + "x", email }, 409);
  await send({ handle, email: "other-" + email }, 409);
  const { rows } = await db.query(
    `SELECT u.email,p.handle,u.password_hash,r.role_code FROM users u
 LEFT JOIN profiles p ON p.user_id=u.id LEFT JOIN user_roles r ON r.user_id=u.id
 WHERE u.email IN ($1,$2)`,
    [email, "other-" + email],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].role_code, "USER");
  assert.equal(rows[0].handle, handle);
  assert.equal(rows[0].email, email);
  assert.match(rows[0].password_hash, /^scrypt\$/);
  assert.ok(!rows[0].password_hash.includes(credentials.password));
  console.log(
    "PASS konto, profil, rola USER, hash, duplikaty i wycofanie zapisu",
  );
} finally {
  server.kill();
  try {
    await db.query("DELETE FROM users WHERE email IN ($1,$2,$3)", [
      email,
      "other-" + email,
      "form-" + email,
    ]);
  } finally {
    await db.end();
  }
}
