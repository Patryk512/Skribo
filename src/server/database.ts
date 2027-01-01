import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../prisma/generated/client";

const cache = globalThis as typeof globalThis & { skriboClient?: PrismaClient };
export function database() {
  if (cache.skriboClient) return cache.skriboClient;
  const target = process.env.SKRIBO_DB ?? "local";
  if (target !== "local" && target !== "test") throw Error("Nieznana baza");
  const env = parse(readFileSync("infra/postgres/.env"));
  const password = env[`SKRIBO_${target.toUpperCase()}_PASSWORD`];
  if (!password || !/^[a-f0-9]{48}$/.test(password))
    throw Error("Brak konfiguracji bazy");
  const name = "skribo_" + target;
  const adapter = new PrismaPg({
    host: "127.0.0.1",
    port: target === "local" ? 5433 : 5434,
    user: name,
    database: name,
    password,
    options: "-c timezone=UTC",
    connectionTimeoutMillis: 4000,
  });
  cache.skriboClient = new PrismaClient({ adapter });
  return cache.skriboClient;
}
