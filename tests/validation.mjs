import { createHandleLimit } from "../src/server/handleLimit.ts";
import assert from "node:assert/strict";
import {
  nickCode,
  registrationNickCode,
  mailCode,
  passwordCode,
  passwordIssues,
  invalidLocalCharacter,
} from "../src/app/rejestracja/validation.ts";

for (const name of ["abc", "Łódź", "nocny.pociąg", "Ola-1_2", "Ż".repeat(30)])
  assert.equal(nickCode(name), null);
for (const [name, code] of [
  ["a;", "nick-znak"],
  [';:"pipi""', "nick-znak"],
  ["a💬b", "nick-znak"],
  ["ab\u200Bc", "nick-ukryty"],
  ["ab\u202Ec", "nick-ukryty"],
  ["nocny pociąg", "nick-spacja"],
  ["ab..cd", "nick-kropki"],
  ["-abc", "nick-krawedz"],
  ["a".repeat(31), "nick"],
  ["ab", "nick"],
])
  assert.equal(nickCode(name), code);
console.log("PASS nick i ukryte znaki");
assert.equal(invalidLocalCharacter.test("o'neil+blog"), false);
for (const email of ["o'neil+blog@example.com", "qa_1@blog.test.pl"])
  assert.equal(mailCode(email), null);
for (const email of [
  "a;bc@example.com",
  "a@b",
  "a@@b.pl",
  "a@b_.pl",
  "a@b..pl",
  "a\u200B@b.pl",
  " a@b.pl",
  "a@b.pl ",
])
  assert.ok(mailCode(email));
console.log("PASS format adresu i alias e-mail");
for (const n of [15, 128]) assert.equal(passwordCode("😊".repeat(n)), null);
assert.equal(passwordCode("😊".repeat(129)), "dlugie");
assert.equal(passwordCode("😊".repeat(14)), "krotkie");
assert.equal(passwordCode("123456789012345"), "popularne");
assert.equal(passwordCode("bezpieczna fraza\t"), "sterujace");
const sample = " łąka! ;'<>🌿 nocą ";
assert.equal(passwordCode(sample), null);
assert.ok(passwordIssues(sample, sample.trim()).confirmPassword);
console.log("PASS długość hasła w Unicode, symbole, spacje i potwierdzenie");

for (const name of [
  "admin",
  "AdMiN",
  "ad.min",
  "admin_123",
  "ądmiń",
  "adm1n",
  "admIn-team",
  "Skribo",
  "Skr1b0",
  "skri-bo.pl",
  "moderator",
  "support",
  "pomoc",
  "obsługa",
  "skrib0_admin",
  "4dm1n",
  "Jan.Admin",
  "ADMINISTRATOR",
]) {
  assert.equal(registrationNickCode(name), "nick-zastrzezony", name);
  assert.equal(nickCode(name), null, name);
}
for (const name of [
  "Adam",
  "nocny.pociąg",
  "pomocna.dłoń",
  "modelka",
  "Teatr",
  "Łódź",
  "blog_2026",
])
  assert.equal(registrationNickCode(name), null, name);
const reserve = createHandleLimit();
for (let i = 0; i < 30; i++) assert.equal(reserve(i * 1000), 0);
assert.equal(reserve(30000), 30);
assert.equal(reserve(59999), 1);
assert.equal(reserve(60000), 0);
assert.equal(reserve(60000), 1);
console.log("PASS zastrzeżone nicki, logowanie i odnawianie limitu");
