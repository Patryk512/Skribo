import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const options = process.argv.slice(2);
const apiOnly = options.includes("--api-only");
function run(...args) {
  console.log("\n>>> node", ...args);
  const child = spawnSync(process.execPath, args, {
    stdio: "inherit",
    env: { ...process.env, SKRIBO_DB: "test" },
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status || 1);
}
if (!apiOnly && !existsSync("tests/browser/node_modules/playwright/cli.js")) {
  console.error("Zainstaluj Playwright w tests/browser zgodnie z tests/QA.md.");
  process.exit(1);
}
run("prisma/setup.mjs", "test");
run("node_modules/eslint/bin/eslint.js");
run("node_modules/next/dist/bin/next", "build");
for (const name of ["validation", "registration", "authentication", "edge-api"])
  run("tests/" + name + ".mjs");
if (!apiOnly) run("tests/browser/flows.mjs", "chromium", ...options);
console.log(
  apiOnly
    ? "PASS API i walidacja. Pominięto przeglądarkę."
    : "PASS komplet wybranych testów",
);
