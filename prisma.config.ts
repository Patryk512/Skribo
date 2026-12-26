import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { defineConfig } from "prisma/config";

const target = process.env.SKRIBO_DB;
if (target !== "local" && target !== "test") {
  throw new Error("Wybierz bazę przez node prisma/setup.mjs test lub local.");
}
const env = parse(readFileSync("infra/postgres/.env"));
const password = env[`SKRIBO_${target.toUpperCase()}_PASSWORD`];
if (!password || !/^[a-f0-9]{48}$/.test(password)) {
  throw new Error("Sprawdź konfigurację infra/postgres/.env.");
}
const db = `skribo_${target}`;
const port = target === "test" ? 5434 : 5433;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: `postgresql://${db}:${password}@127.0.0.1:${port}/${db}` },
});
