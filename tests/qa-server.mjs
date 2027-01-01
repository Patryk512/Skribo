import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";
import assert from "node:assert/strict";

export async function runSuite(tests, browser) {
  const port = 3119,
    base = "http://127.0.0.1:" + port;
  const password = parse(
    readFileSync("infra/postgres/.env"),
  ).SKRIBO_TEST_PASSWORD;
  if (!password) throw Error("Brak konfiguracji TEST");
  const db = new pg.Client({
    host: "127.0.0.1",
    port: 5434,
    user: "skribo_test",
    database: "skribo_test",
    password,
    connectionTimeoutMillis: 5000,
  });
  await db.connect();
  const emails = [];
  function account() {
    const id = randomBytes(8).toString("hex");
    const email = "qa+" + id + "@example.com",
      password = " A!ć" + randomBytes(16).toString("hex") + " ✨ ";
    emails.push(email);
    return { handle: "Qa." + id, email, password, confirmPassword: password };
  }
  let server;
  try {
    assert.equal(
      (await db.query("SELECT current_database() AS name")).rows[0].name,
      "skribo_test",
    );
    server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        String(port),
      ],
      {
        env: { ...process.env, SKRIBO_DB: "test" },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    await new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error("Timeout Next.js")), 30000);
      const finish = (err) => {
        clearTimeout(timer);
        if (err) fail(err);
        else ok();
      };
      server.on("error", finish);
      server.once("exit", () =>
        finish(Error("Next.js zakończył pracę. Sprawdź build i port 3119.")),
      );
      server.stdout.on("data", (chunk) => {
        if (chunk.toString().includes("Ready")) finish();
      });
    });
    const failures = [];
    for (const test of tests) {
      try {
        if (server.exitCode !== null) throw Error("Serwer zatrzymany");
        await test({ base, account, db, browser });
        console.log("PASS", test.name);
      } catch (e) {
        failures.push(test.name);
        console.error("FAIL", test.name, e.message);
      }
    }
    console.log("Wynik:", tests.length - failures.length, "/", tests.length);
    if (failures.length) throw Error("FAIL: " + failures.join(", "));
  } finally {
    if (server && server.exitCode === null && server.pid) {
      const stopped = new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await stopped;
    }
    try {
      await db.query("DELETE FROM users WHERE email = ANY($1::text[])", [
        emails,
      ]);
      assert.equal(
        (
          await db.query("SELECT 1 FROM users WHERE email = ANY($1::text[])", [
            emails,
          ])
        ).rowCount,
        0,
      );
      console.log("PASS sprzątanie kont TEST");
    } finally {
      await db.end();
    }
  }
}
