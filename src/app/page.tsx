"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { blogs, works } from "./content";

type Entry = (typeof works)[number] | (typeof blogs)[number];

function Cover({ image }: { image: string }) {
  if (image === "ticket")
    return (
      <span className="ticket">
        <span>KOLEJ NOCNA</span>
        <strong>02:00</strong>
        <span>BILET JEDNORAZOWY</span>
      </span>
    );
  return (
    <span
      role="img"
      aria-label={
        image === "sea" ? "Portret na plaży" : "Tramwaj na mokrej ulicy Krakowa"
      }
      className={"cover " + image}
    />
  );
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<Entry | string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const searchTerm = query.trim().toLocaleLowerCase("pl");

  function open(entry: Entry | string) {
    setDetail(entry);
    dialog.current?.showModal();
  }
  function matches(entry: Entry) {
    const words = "title" in entry ? [entry.type, entry.title] : [];
    return [...words, entry.author, entry.text]
      .join(" ")
      .toLocaleLowerCase("pl")
      .includes(searchTerm);
  }
  const cards = works.filter(matches);
  const authors = blogs.filter(matches);
  return (
    <>
      <header>
        <nav>
          <Link href="/" className="brand" onNavigate={() => setQuery("")}>
            Skribo
          </Link>
          <label className="search">
            <svg
              aria-hidden="true"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="M15 15l6 6" />
            </svg>
            <input
              aria-label="Szukaj wpisów i blogów"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Szukaj wpisów i blogów"
            />
          </label>
          <button onClick={() => open("Zaloguj się")}>Zaloguj się</button>
          <Link
            className="primary"
            style={{ textDecoration: "none", fontWeight: 700 }}
            href="/rejestracja"
          >
            Załóż blog
          </Link>
        </nav>
      </header>
      <h1>Twórz. Publikuj. Bądź sobą.</h1>
      <main className={searchTerm ? "filtered" : ""}>
        {cards.map((entry) => (
          <article key={entry.title} className={entry.image + "-card panel"}>
            <h2>{entry.type}</h2>
            <button className="work" onClick={() => open(entry)}>
              <Cover image={entry.image} />
              <strong className="title">{entry.title}</strong>
              <span className="by">
                <b aria-hidden="true">{entry.author[0]}</b>
                {entry.author}
              </span>
              {entry.image === "ticket" && (
                <>
                  <span className="excerpt">{entry.text.split("\n")[0]}</span>
                  <span className="more">Czytaj dalej →</span>
                </>
              )}
            </button>
          </article>
        ))}
        {authors.length > 0 && (
          <section className="panel blogs">
            <h2>Nowe blogi</h2>
            {authors.map((blog) => (
              <button key={blog.author} onClick={() => open(blog)}>
                <b aria-hidden="true">{blog.symbol}</b>
                <span>
                  {blog.author}
                  <small>{blog.text}</small>
                </span>
              </button>
            ))}
          </section>
        )}
        {!cards.length && !authors.length && (
          <section className="panel empty" role="status">
            <h2>Brak wyników</h2>
            <button className="more" onClick={() => setQuery("")}>
              Pokaż wszystko
            </button>
          </section>
        )}
      </main>
      <dialog aria-labelledby="heading" ref={dialog}>
        <button
          aria-label="Zamknij"
          className="close"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        {typeof detail === "string" ? (
          <>
            <h2 id="heading">{detail}</h2>
            <p>Logowanie będzie dostępne w kolejnym etapie.</p>
          </>
        ) : (
          detail && (
            <>
              <h2 id="heading">
                {"title" in detail ? detail.title : detail.author}
              </h2>
              {"title" in detail && (
                <>
                  <p>Autor · {detail.author}</p>
                  <Cover image={detail.image} />
                </>
              )}
              <p>{detail.text}</p>
            </>
          )
        )}
      </dialog>
    </>
  );
}
