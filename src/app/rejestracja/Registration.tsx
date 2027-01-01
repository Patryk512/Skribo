"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  handleIssue,
  registrationNickCode,
  mailCode,
  immediateIssue,
  emailFormat,
  emailIssue,
  passwordIssues,
} from "./validation";
import { strength, lookup, remember, pending } from "./helpers";
import { useHandle } from "./useHandle";
import s from "./register.module.css";

const empty = { handle: "", email: "", password: "", confirmPassword: "" };
type Field = keyof typeof empty;

export default function Registration({
  initialError = "",
  initialField,
}: {
  initialError?: string;
  initialField?: Field;
}) {
  const [issues, setIssues] = useState(
    initialField ? { ...empty, [initialField]: initialError } : empty,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialField ? "" : initialError);
  const [success, setSuccess] = useState("");

  const [score, setScore] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const key = useRef("");
  const revision = useRef(0);
  const nick = useHandle();
  const handleError =
    issues.handle ||
    (nick.status === "taken" ? "Ten nick jest już zajęty. Wybierz inny." : "");

  useEffect(() => {
    const old = pending();
    if (!old) return;
    const version = revision.current;
    let cancelled = false;
    lookup(old)
      .then((created) => {
        if (!cancelled && version === revision.current && created) {
          remember("");
          setSuccess("Konto utworzone!");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function refresh(event: FormEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    if (!input.form) return;
    const name = input.name as Field;
    const blurred = event.type === "blur";
    if (!blurred) {
      revision.current++;
      setError("");
      if (key.current) {
        key.current = "";
        setUncertain(false);
      }
    }
    if (name === "handle" || name === "email") {
      if (name === "handle") nick.update(input.value);
      const issue =
        name === "handle" ? handleIssue(input.value) : emailIssue(input.value);
      const reason =
        name === "handle"
          ? registrationNickCode(input.value)
          : mailCode(input.value);
      setIssues({
        ...issues,
        [name]: blurred || issues[name] || immediateIssue(reason) ? issue : "",
      });
      return;
    }
    const data = new FormData(input.form);
    const password = String(data.get("password") ?? "");
    const repeat = data.get("confirmPassword");
    setScore(strength(password));
    const errors = passwordIssues(password, repeat);
    setIssues({
      ...issues,
      password:
        issues.password || repeat || (blurred && name === "password")
          ? errors.password
          : "",
      confirmPassword:
        repeat ||
        issues.confirmPassword ||
        (blurred && name === "confirmPassword")
          ? errors.confirmPassword
          : "",
    });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy) return;
    revision.current++;
    const body = Object.fromEntries(new FormData(form));
    const errors = {
      handle: handleIssue(String(body.handle)),
      email: emailIssue(String(body.email)),
      ...passwordIssues(body.password, body.confirmPassword),
    };
    setIssues(errors);
    setError("");
    const invalid = (Object.keys(errors) as Field[]).find((k) => errors[k]);
    if (invalid) {
      (form.elements.namedItem(invalid) as HTMLInputElement).focus();
      return;
    }
    if (!crypto.randomUUID) {
      setError("Na tej stronie rejestracja jest niedostępna.");
      return;
    }
    const previous = key.current;
    const token = previous || crypto.randomUUID();
    key.current = token;
    remember(token);
    setBusy(true);
    function done() {
      remember("");
      setSuccess("Witaj, " + body.handle + "!");
    }
    try {
      if (previous && (await lookup(token))) {
        done();
        return;
      }
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-registration-key": token,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status >= 500) throw Error();
      const reply = await response.json();
      if (response.status === 201 && reply.created) {
        done();
        return;
      }
      if (response.status === 409 && previous && (await lookup(token))) {
        done();
        return;
      }
      key.current = "";
      remember("");
      setUncertain(false);
      if (reply.field && Object.hasOwn(empty, reply.field)) {
        setIssues({ ...empty, [reply.field]: reply.error });
        (form.elements.namedItem(reply.field) as HTMLInputElement)?.focus();
      } else setError(reply.error || "Spróbuj ponownie.");
    } catch {
      if (await lookup(token).catch(() => false)) {
        done();
        return;
      }
      setUncertain(true);
      setError(
        "Nie udało się potwierdzić rejestracji. Spróbuj ponownie. Najpierw sprawdzimy, czy konto już powstało.",
      );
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
          <Link href="/">← Strona główna</Link>
        </nav>
      </header>
      <main className={s.wrap}>
        <div className={s.card}>
          <div
            className={s.art}
            role="img"
            aria-label="Twórz. Publikuj. Bądź sobą. Kot śpi przy otwartym notesie z widokiem na Kraków."
          />
          {success ? (
            <section className={s.panel} role="status">
              <h1>{success}</h1>
              <p>
                Twoje konto w Skribo jest gotowe. Zaloguj się nickiem lub
                adresem e-mail.
              </p>
              <Link className="primary" href="/logowanie">
                Zaloguj się
              </Link>
            </section>
          ) : (
            <form
              method="post"
              action="/api/register"
              className={s.panel}
              onSubmit={submit}
              noValidate
              data-registration=""
              ref={(form) => {
                if (form) form.dataset.registration = "active";
              }}
            >
              <h1>Załóż konto</h1>
              {(["handle", "email"] as const).map((name) => {
                const isNick = name === "handle";
                const message = isNick ? handleError : issues.email;
                const hint = isNick
                  ? nick.status === "free"
                    ? "Nick jest dostępny."
                    : nick.status === "checking"
                      ? "Sprawdzamy dostępność…"
                      : nick.status === "limited"
                        ? "Sprawdzimy nick ponownie za chwilę. Możesz już założyć konto."
                        : "3–30 znaków, bez spacji."
                  : "";
                return (
                  <div key={name}>
                    <label htmlFor={name}>{isNick ? "Nick" : "E-mail"}</label>
                    <input
                      id={name}
                      name={name}
                      type="text"
                      inputMode={isNick ? "text" : "email"}
                      autoCapitalize="none"
                      spellCheck={false}
                      autoComplete={isNick ? "username" : "email"}
                      required
                      data-email-pattern={
                        isNick ? undefined : emailFormat.source
                      }
                      placeholder={
                        isNick ? "np. nocny.pociąg" : "nazwa@domena.pl"
                      }
                      readOnly={busy}
                      onInput={refresh}
                      onBlur={(event) => {
                        if (
                          event.relatedTarget instanceof HTMLButtonElement &&
                          event.relatedTarget.type === "submit"
                        )
                          return;
                        refresh(event);
                      }}
                      aria-invalid={Boolean(message)}
                      aria-describedby={name + "-feedback"}
                    />
                    <small
                      id={name + "-feedback"}
                      data-feedback={name}
                      data-error={Boolean(message)}
                      data-free={!message && isNick && nick.status === "free"}
                      aria-live="polite"
                    >
                      {message || hint}
                    </small>
                  </div>
                );
              })}
              {(["password", "confirmPassword"] as const).map((name) => {
                const confirm = name === "confirmPassword";
                const message = issues[name];
                const feedbackId = confirm ? "mismatch" : "password-error";
                return (
                  <div className={s.pass} key={name}>
                    <label htmlFor={name}>
                      {confirm ? "Potwierdź hasło" : "Hasło"}
                    </label>
                    <div>
                      <input
                        type="password"
                        autoComplete="new-password"
                        spellCheck={false}
                        autoCapitalize="none"
                        required
                        readOnly={busy}
                        id={name}
                        name={name}
                        minLength={confirm ? undefined : 15}
                        aria-invalid={Boolean(message)}
                        aria-describedby={feedbackId + " " + name + "-caps"}
                        onInput={refresh}
                        onBlur={(event) => {
                          if (
                            event.relatedTarget instanceof HTMLButtonElement &&
                            event.relatedTarget.type === "submit"
                          )
                            return;
                          refresh(event);
                        }}
                      />
                      <button
                        type="button"
                        aria-controls={name}
                        aria-pressed="false"
                        data-toggle-password=""
                        aria-label={
                          confirm ? "Pokaż powtórzone hasło" : "Pokaż hasło"
                        }
                      >
                        <span>Pokaż</span>
                        <span>Ukryj</span>
                      </button>
                    </div>
                    <small
                      id={feedbackId}
                      aria-live="polite"
                      data-feedback={name}
                      data-error={Boolean(message)}
                    >
                      {message || (confirm ? "" : "Od 15 do 128 znaków.")}
                    </small>
                    {!confirm && score > 0 && (
                      <aside className={s.strength} data-score={score}>
                        <span aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                        Siła hasła: {["", "słabe", "średnie", "mocne"][score]}
                      </aside>
                    )}
                    <small
                      className={s.caps}
                      role="status"
                      id={name + "-caps"}
                      data-caps={name}
                      aria-live="polite"
                    />
                  </div>
                );
              })}
              {error && <p role="alert">{error}</p>}
              <button type="submit" className="primary" disabled={busy}>
                {busy
                  ? "Chwileczkę…"
                  : uncertain
                    ? "Sprawdź i ponów"
                    : "Załóż konto"}
              </button>
              <small>
                Masz już konto? <Link href="/logowanie">Zaloguj się</Link>
              </small>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
