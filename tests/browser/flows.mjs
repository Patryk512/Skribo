import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { runSuite } from "../qa-server.mjs";
const engines = { chromium, firefox, webkit };
const engine = engines[process.argv[2] || "chromium"];
const browser = await engine.launch({
  headless: !process.argv.includes("--show"),
  executablePath: process.env.QA_BROWSER_PATH || undefined,
});
const submit = "button[type=submit]";
async function open(page, path) {
  await page.goto(path, { waitUntil: "networkidle" });
  if (path === "/rejestracja")
    await page.locator('[data-registration="active"]').waitFor();
}
async function fill(page, a) {
  for (const [name, value] of Object.entries(a))
    await page.fill("#" + name, value);
}
async function create(base, a) {
  const res = await fetch(base + "/api/register", {
    method: "POST",
    headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify(a),
  });
  assert.equal(res.status, 201);
}
async function login(page, a) {
  await open(page, "/logowanie");
  await fill(page, { identifier: a.email, password: a.password });
  await page.press("#password", "Enter");
  await page.getByText("@" + a.handle, { exact: true }).waitFor();
}
async function dwaKlikniecia({ page, a, db }) {
  await open(page, "/rejestracja");
  let count = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/register") count++;
  });
  await fill(page, a);
  await page.locator(submit).dblclick();
  await page.getByText(/Twoje konto w Skribo jest gotowe/).waitFor();
  assert.equal(count, 1);
  assert.equal(
    (await db.query("SELECT 1 FROM users WHERE email=$1", [a.email])).rowCount,
    1,
  );
}
async function haslaIPodglad({ page, a }) {
  await open(page, "/rejestracja");
  await fill(page, { ...a, confirmPassword: a.password.trim() });
  await page.getByText("Hasła się nie zgadzają.").waitFor();
  await page.click('[aria-controls="confirmPassword"]');
  assert.equal(await page.getAttribute("#confirmPassword", "type"), "text");
  assert.equal(await page.getAttribute("#password", "type"), "password");
  await page.click('[aria-controls="confirmPassword"]');
  await page.fill("#confirmPassword", a.password);
  await page.getByText("Hasła się nie zgadzają.").waitFor({ state: "hidden" });
  await page.fill("#password", a.password + "X");
  await page.getByText("Hasła się nie zgadzają.").waitFor();
  await page.click(submit);
  assert.ok(await page.locator("#confirmPassword:focus").count());
}
async function utrataOdpowiedzi({ page, a }) {
  await open(page, "/rejestracja");
  await page.route(
    "**/api/register",
    async (route) => {
      const res = await route.fetch();
      assert.equal(res.status(), 201);
      await route.abort();
    },
    { times: 1 },
  );
  await fill(page, a);
  await page.click(submit);
  await page.getByText(/Twoje konto w Skribo jest gotowe/).waitFor();
}
async function brakSieciIPonowienie({ page, a }) {
  await open(page, "/rejestracja");
  await page.route("**/api/register", (route) => route.abort(), { times: 1 });
  await fill(page, a);
  await page.click(submit);
  await page.getByText("Sprawdź i ponów").waitFor();
  for (const [name, value] of Object.entries(a))
    assert.ok((await page.inputValue("#" + name)) === value);
  await page.click(submit);
  await page.getByText(/Twoje konto w Skribo jest gotowe/).waitFor();
}
async function dwieKarty({ page, a, base, context }) {
  await create(base, a);
  await open(page, "/");
  const other = await context.newPage();
  await login(other, a);
  await page
    .getByText("@" + a.handle, { exact: true })
    .waitFor({ timeout: 4000 });
  await other.getByText("Wyloguj się").click();
  await page.getByText("Zaloguj się", { exact: true }).waitFor();
}
async function cofaniePoWylogowaniu({ page, a, base }) {
  await create(base, a);
  await open(page, "/");
  await login(page, a);
  await page.reload();
  await page.getByText("Wyloguj się").click();
  await page.waitForURL(base + "/");
  await page.getByText("Zaloguj się", { exact: true }).waitFor();
  await page.goBack();
  await page.reload();
  await page.getByText("Zaloguj się", { exact: true }).waitFor();
  assert.equal(
    (await (await page.request.get("/api/session")).json()).session,
    null,
  );
}
async function awariaLogowania({ page, a, base }) {
  await create(base, a);
  await open(page, "/logowanie");
  await page.route("**/api/login", (route) => route.abort(), { times: 1 });
  await fill(page, { identifier: a.handle, password: a.password });
  await page.click(submit);
  await page.getByText(/Logowanie jest chwilowo niedostępne/).waitFor();
  assert.ok((await page.inputValue("#password")) === a.password);
  await page.click(submit);
  await page.getByText("@" + a.handle, { exact: true }).waitFor();
}
async function brakCookies({ page, a, base }) {
  await create(base, a);
  await open(page, "/logowanie");
  await page.route("**/api/login", async (route) => {
    const res = await route.fetch();
    const headers = res.headers();
    delete headers["set-cookie"];
    await page.context().clearCookies();
    await route.fulfill({
      status: res.status(),
      body: await res.body(),
      headers,
    });
  });
  await fill(page, { identifier: a.handle, password: a.password });
  await page.click(submit);
  await page.getByText(/ustawienia plików cookie/).waitFor();
  assert.equal(page.url(), base + "/logowanie");
}
async function bezJS({ page, a, base }) {
  await page.goto("/rejestracja");
  await fill(page, { ...a, handle: "Ad.min" });
  await page.click(submit);
  await page.getByText(/Ten nick jest zastrzeżony/).waitFor();
  await fill(page, a);
  await page.click(submit);
  await page.getByText("Konto utworzone!").waitFor();
  await open(page, "/logowanie");
  await fill(page, { identifier: a.handle, password: a.password });
  await page.click(submit);
  await page.getByText("Logowanie zakończone.").waitFor();
  await page.getByText("Wyloguj się").click();
  await page.waitForURL(base + "/");
}
async function rozmiary({ page }) {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 760 });
    for (const path of ["/logowanie", "/rejestracja"]) {
      await open(page, path);
      await page.click(submit);
      await page.getByText("Wpisz hasło.", { exact: true }).waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path + " " + width,
      );
      assert.ok(await page.locator("input[aria-invalid=true]:focus").count());
    }
  }
}
async function schowek({ page, context, base }) {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: base,
  });
  await open(page, "/rejestracja");
  await page.evaluate(() => navigator.clipboard.writeText("a\u200bbc"));
  await page.focus("#handle");
  await page.keyboard.press("Control+v");
  await page.getByText(/niewidoczny znak/).waitFor();
}
async function opoznionaOdpowiedz({ page }) {
  await open(page, "/rejestracja");
  let release, hit;
  const held = new Promise((resolve) => (release = resolve));
  const seen = new Promise((resolve) => (hit = resolve));
  await page.route("**/api/register/handle", async (route) => {
    if (route.request().postData() === "zajety") {
      hit();
      await held;
      await route.fulfill({ json: { available: false } }).catch(() => {});
    } else await route.fulfill({ json: { available: true } });
  });
  try {
    await page.fill("#handle", "zajety");
    await Promise.race([
      seen,
      new Promise((_, fail) => {
        const timer = setTimeout(() => fail(Error("Brak zapytania")), 4000);
        timer.unref();
      }),
    ]);
    await page.fill("#handle", "dostepny");
    await page.getByText("Nick jest dostępny.").waitFor();
  } finally {
    release();
  }
  await page.waitForLoadState("networkidle");
  assert.equal(await page.inputValue("#handle"), "dostepny");
  assert.equal(
    await page.locator("#handle-feedback").textContent(),
    "Nick jest dostępny.",
  );
}
const cases = [
  dwieKarty,
  dwaKlikniecia,
  haslaIPodglad,
  utrataOdpowiedzi,
  brakSieciIPonowienie,
  cofaniePoWylogowaniu,
  awariaLogowania,
  brakCookies,
  bezJS,
  opoznionaOdpowiedz,
  rozmiary,
];
if (engine === chromium && process.argv.includes("--clipboard"))
  cases.push(schowek);
function wrap(test) {
  const fn = async (env) => {
    const context = await browser.newContext({
      baseURL: env.base,
      javaScriptEnabled: test !== bezJS,
    });
    context.setDefaultTimeout(9000);
    const errors = [];
    context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.name)));
    context.on("request", (req) => {
      if (
        /[?&](password|confirmPassword|email|identifier|handle)=/i.test(
          req.url(),
        )
      )
        errors.push("Dane formularza w URL");
    });
    try {
      await test({
        ...env,
        context,
        page: await context.newPage(),
        a: env.account(),
      });
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  };
  return Object.defineProperty(fn, "name", { value: test.name });
}
try {
  await runSuite(cases.map(wrap), browser);
} finally {
  await browser.close();
}
