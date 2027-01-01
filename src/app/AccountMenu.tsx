"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import s from "./account.module.css";
export default function AccountMenu() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let seq = 0;
    async function refresh() {
      const n = ++seq;
      try {
        const res = await fetch("/api/session", { cache: "no-store" });
        if (!res.ok) throw Error();
        const { session } = await res.json();
        if (stopped || n !== seq) return;
        setName(session?.displayName ?? "");
        setError("");
        clearTimeout(timer);
        if (session)
          timer = setTimeout(
            refresh,
            Math.min(
              86400000,
              Math.max(1000, Date.parse(session.expiresAt) - Date.now() + 100),
            ),
          );
      } catch {
        if (!stopped && n === seq) setError("Nie udało się sprawdzić sesji.");
      }
    }
    function check() {
      void refresh();
    }
    check();
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    window.addEventListener("storage", check);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("storage", check);
    };
  }, []);
  async function logout() {
    setBusy(true);
    try {
      const res = await fetch("/api/logout", { method: "POST" });
      if (!res.ok) throw Error();
      try {
        localStorage.setItem("skribo.logout", String(Date.now()));
      } catch {}
      window.location.replace("/");
    } catch {
      setError("Nie udało się wylogować. Spróbuj ponownie.");
      setBusy(false);
    }
  }
  return (
    <div className={s.account}>
      {name ? (
        <>
          <strong title={name}>@{name}</strong>
          <button disabled={busy} onClick={logout}>
            Wyloguj się
          </button>
        </>
      ) : (
        <>
          <Link href="/logowanie">Zaloguj się</Link>
          <Link className="primary" href="/rejestracja">
            Załóż blog
          </Link>
          <noscript>
            <a href="/api/session?view=account">Moje konto</a>
          </noscript>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
