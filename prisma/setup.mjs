import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const target = process.argv[2];
if (!["local", "test"].includes(target) || process.argv.length !== 3) {
  console.error("Użycie: node prisma/setup.mjs test lub node prisma/setup.mjs local");
  process.exit(1);
}

const cli = "node_modules/prisma/build/index.js";
function prisma(...args) {
  execFileSync(process.execPath, [cli, ...args], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, SKRIBO_DB: target },
    stdio: "inherit",
  });
}

try {
  prisma("validate");
  prisma("generate");
  prisma("migrate", "deploy");
  prisma("migrate", "status");
  prisma("migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code");
  console.log(`PASS skribo_${target} — migracje i schemat`);
} catch {
  console.error("Przerwano. Sprawdź komunikat Prisma powyżej.");
  process.exitCode = 1;
}
