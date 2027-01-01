import assert from "node:assert/strict";
import { runSuite } from "./qa-server.mjs";
import { randomUUID } from "node:crypto";
function call(base, path, data, headers = {}) {
  return fetch(base + "/api/" + path, {
    method: "POST",
    redirect: "manual",
    headers: { origin: base, "content-type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
}
async function rowCount(db, email) {
  return (await db.query("SELECT 1 FROM users WHERE email=$1", [email]))
    .rowCount;
}
async function bledneTypy({ base, account, db }) {
  const a = account();
  for (const path of ["login", "register"]) {
    for (const input of [
      null,
      [],
      42,
      true,
      {},
      { identifier: 42, password: false },
      { ...a, identifier: a.handle, password: [a.password] },
    ]) {
      assert.equal((await call(base, path, input)).status, 400);
    }
    assert.equal(
      (await call(base, path, a, { "content-type": "text/plain" })).status,
      415,
    );
  }
  assert.equal(await rowCount(db, a.email), 0);
}
async function graniceRejestracji({ base, account }) {
  for (const [length, chars] of [
    [15, 3],
    [128, 30],
  ]) {
    const a = account();
    const password = "🐈".repeat(length - 1) + "!";
    const handle = chars === 3 ? a.handle.slice(-3) : a.handle.padEnd(30, "ł");
    const res = await call(base, "register", {
      ...a,
      handle,
      password,
      confirmPassword: password,
    });
    assert.equal(res.status, 201);
    const login = await call(base, "login", { identifier: a.email, password });
    assert.equal(login.status, 200);
  }
}
async function dwaRownoczesneZapisy({ base, account, db }) {
  const a = account();
  const results = await Promise.all([
    call(base, "register", a),
    call(base, "register", { ...a, handle: a.handle.toUpperCase() }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await rowCount(db, a.email), 1);
}
async function tenSamNickRozneAdresy({ base, account, db }) {
  const a = account(),
    b = account();
  const results = await Promise.all([
    call(base, "register", a),
    call(base, "register", { ...b, handle: a.handle.toLowerCase() }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    (await rowCount(db, a.email)) + (await rowCount(db, b.email)),
    1,
  );
}
async function ponowieniePotwierdzenia({ base, account, db }) {
  const a = account(),
    key = { "x-registration-key": randomUUID() };
  const check = async () =>
    (await (await call(base, "register/status", {}, key)).json()).created;
  assert.equal(await check(), false);
  assert.equal((await call(base, "register", a, key)).status, 201);
  assert.equal(await check(), true);
  assert.equal((await call(base, "register", a, key)).status, 409);
  assert.equal(await rowCount(db, a.email), 1);
  assert.equal(await check(), true);
  await db.query(
    "UPDATE users SET created_at=NOW()-interval '14 minutes' WHERE email=$1",
    [a.email],
  );
  assert.equal(await check(), true);
  const updated = await db.query(
    "UPDATE users SET created_at=NOW()-interval '16 minutes' WHERE email=$1 RETURNING EXTRACT(EPOCH FROM (NOW()-created_at))::int AS age",
    [a.email],
  );
  assert.equal(updated.rows[0].age, 960);
  assert.equal(await check(), false);
}
async function zmianaKontaIWylogowanie({ base, account }) {
  let cookie = "";
  const session = async () =>
    (await (await fetch(base + "/api/session", { headers: { cookie } })).json())
      .session;
  for (const a of [account(), account()]) {
    assert.equal((await call(base, "register", a)).status, 201);
    const res = await call(
      base,
      "login",
      { identifier: a.handle, password: a.password },
      { cookie },
    );
    assert.equal(res.status, 200);
    if (cookie) assert.equal(await session(), null);
    cookie = res.headers.get("set-cookie").split(";")[0];
    assert.equal((await session()).displayName, a.handle);
  }
  for (let i = 0; i < 2; i++) {
    assert.equal((await call(base, "logout", {}, { cookie })).status, 204);
    assert.equal(await session(), null);
  }
}
async function poprawneLogowanieZerujeLicznik({ base, account }) {
  const a = account();
  assert.equal((await call(base, "register", a)).status, 201);
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 4; i++) {
      const res = await call(base, "login", {
        identifier: i % 2 ? a.email : a.handle,
        password: a.password.trim(),
      });
      assert.equal(res.status, 401);
      assert.equal(res.headers.has("set-cookie"), false);
    }
    assert.equal(
      (await call(base, "login", { identifier: a.email, password: a.password }))
        .status,
      200,
    );
  }
}
await runSuite([
  bledneTypy,
  graniceRejestracji,
  dwaRownoczesneZapisy,
  tenSamNickRozneAdresy,
  ponowieniePotwierdzenia,
  zmianaKontaIWylogowanie,
  poprawneLogowanieZerujeLicznik,
]);
