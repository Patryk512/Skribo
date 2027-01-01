import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = join(root, "tests", "browser");
function stop(reason) {
  console.error(reason);
  process.exit(1);
}
for (const path of [
  "next.config.ts",
  "prisma/setup.mjs",
  "tests/regression.mjs",
  "tests/browser/flows.mjs",
  "tests/browser/package.json",
  "tests/browser/package-lock.json",
]) {
  if (!existsSync(join(root, path)))
    stop("Brak " + path + ". Rozpakuj ZIP obok głównego package.json Skribo.");
}
const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(dir, "package-lock.json"), "utf8"));
if (
  pkg.name !== "skribo-browser-tests" ||
  lock.name !== pkg.name ||
  lock.lockfileVersion !== 3 ||
  lock.packages?.["node_modules/playwright"]?.version !==
    pkg.dependencies.playwright
)
  stop("Niezgodne pliki konfiguracji tests/browser. Rozpakuj paczkę ponownie.");
function run(cmd, args) {
  const child = spawnSync(cmd, args, { cwd: dir, stdio: "inherit" });
  if (child.error) stop(child.error.message);
  if (child.status !== 0) process.exit(child.status || 1);
}
const dry = process.argv.includes("--check");
console.log("Katalog instalacji", dir);
const args = [
  "ci",
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
  ...(dry ? ["--dry-run", "--offline"] : []),
];
if (process.platform === "win32")
  run("cmd.exe", ["/d", "/c", "npm.cmd", ...args]);
else run("npm", args);
if (dry) console.log("PASS konfiguracja npm (bez instalacji)");
else {
  const cli = join(dir, "node_modules", "playwright", "cli.js");
  if (!existsSync(cli)) stop("Instalacja nie utworzyła " + cli);
  run(process.execPath, [cli, "install", "chromium"]);
  console.log("PASS instalacja Playwright i Chromium");
}
