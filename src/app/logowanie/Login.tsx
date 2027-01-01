"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { messages, identifierError, identifierIssue } from "./messages";
import {
  identityMessages,
  immediateIssue,
  invalidLocalCharacter,
} from "../rejestracja/validation";
import s from "./login.module.css";

export default function Login({ initial = "" }: { initial?: string }) {
  const [busy, setBusy] = useState(false);
  const fieldError = Object.values(identityMessages).includes(initial);
  const [error, setError] = useState(fieldError ? "" : initial);
  const [idError, setIdError] = useState(fieldError ? initial : "");
  const [passwordMissing, setPasswordMissing] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const identifier = String(data.get("identifier") ?? "");
    const password = String(data.get("password") ?? "");
    const problem = identifierError(identifier);
    setIdError(problem);
    setPasswordMissing(!password);
    setError("");
    if (problem || !password) {
      (
        form.elements.namedItem(
          problem ? "identifier" : "password",
        ) as HTMLInputElement
      ).focus();
      return;
    }
    if (
      !["localhost", "127.0.0.1"].includes(location.hostname) ||
      location.protocol !== "http:"
    ) {
      setError(messages.lokalnie);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          remember: data.has("remember"),
        }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok || !result.authenticated) {
        setError(result.error || messages.ponow);
        return;
      }
      const check = await fetch("/api/session", { cache: "no-store" });
      if (!(await check.json()).session) {
        setError(
          "Nie udało się zapisać sesji. Sprawdź ustawienia plików cookie.",
        );
        return;
      }
      try {
        // Pozostałe karty pobiorą bieżącą sesję. Nie zapisujemy tu danych konta.
        localStorage.setItem("skribo.login", String(Date.now()));
      } catch {
        // Blokada pamięci przeglądarki nie powinna zatrzymać logowania.
      }
      window.location.replace("/");
    } catch {
      setError(messages.ponow);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <script async src="/skribo/password-toggle.js?v=4" />
      <header className={s.top}>
        <nav>
          <Link className="brand" href="/">
            Skribo
          </Link>
          <Link href="/">← Wróć do strony głównej</Link>
        </nav>
      </header>
      <main className={s.wrap}>
        <div className={s.card}>
          <div
            className={s.art}
            role="img"
            aria-label="Twórz. Publikuj. Bądź sobą. Kot śpi przy oknie z widokiem na wieczorny Kraków."
          />
          <form
            method="post"
            action="/api/login"
            className={s.panel}
            onSubmit={submit}
            noValidate
          >
            <h1>Witaj ponownie!</h1>
            <div>
              <label htmlFor="identifier">E-mail lub nick</label>
              <div className={s.row}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <circle cx="12" cy="7" r="4" />
                  <path d="M4 21v-2a6 6 0 016-6h4a6 6 0 016 6v2" />
                </svg>
                <input
                  id="identifier"
                  name="identifier"
                  autoComplete="username"
                  required
                  spellCheck={false}
                  autoCapitalize="none"
                  aria-invalid={Boolean(idError)}
                  aria-describedby="id-error"
                  readOnly={busy}
                  onBlur={(event) => {
                    // Wyświetlenie błędu podczas kliknięcia może przesunąć przycisk.
                    if (
                      event.relatedTarget instanceof HTMLButtonElement &&
                      event.relatedTarget.type === "submit"
                    )
                      return;
                    setIdError(identifierError(event.currentTarget.value));
                  }}
                  onInput={(event) => {
                    const value = event.currentTarget.value;
                    const reason = identifierIssue(value);
                    // Przed @ np. plus lub apostrof może być początkiem adresu.
                    if (
                      reason === "nick-znak" &&
                      !invalidLocalCharacter.test(value)
                    )
                      setIdError("");
                    else if (idError || immediateIssue(reason))
                      setIdError(reason ? identityMessages[reason] : "");
                    setError("");
                  }}
                />
              </div>
              <small id="id-error" role="alert">
                {idError}
              </small>
            </div>
            <div className={s.pass}>
              <label htmlFor="password">Hasło</label>
              <small
                className={s.caps}
                role="status"
                id="caps"
                data-caps="password"
              />
              <div className={s.row}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <rect x="4" y="10" width="16" height="12" rx="3" />
                  <path d="M7 10V7a5 5 0 0110 0v3" />
                </svg>
                <input
                  type="password"
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  readOnly={busy}
                  aria-invalid={passwordMissing}
                  aria-describedby="pass-error caps"
                  onInput={() => {
                    setPasswordMissing(false);
                    setError("");
                  }}
                />
                <button
                  className={s.toggle}
                  type="button"
                  aria-controls="password"
                  aria-label="Pokaż hasło"
                  aria-pressed="false"
                  data-toggle-password=""
                >
                  <span>Pokaż</span>
                  <span>Ukryj</span>
                </button>
              </div>
              <small role="alert" id="pass-error">
                {passwordMissing ? "Wpisz hasło." : ""}
              </small>
            </div>
            <label className={s.remember}>
              <input name="remember" type="checkbox" disabled={busy} />{" "}
              Zapamiętaj mnie na 30 dni
            </label>
            {error && (
              <p role="alert">
                {error}
                {error === messages.lokalnie && (
                  <>
                    {" "}
                    <a href="http://localhost:3000/logowanie">
                      Otwórz logowanie na localhost
                    </a>
                  </>
                )}
              </p>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "Logowanie…" : "Zaloguj się"}
            </button>
            <p className={s.join}>
              Nie masz konta? <Link href="/rejestracja">Załóż konto</Link>
            </p>
          </form>
        </div>
      </main>
    </>
  );
}
