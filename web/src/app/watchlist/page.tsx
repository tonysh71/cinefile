"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { WatchlistEntry } from "@/shared/domain";
import { Poster } from "../log/Poster";
import { TabBar } from "../TabBar";

export default function WatchlistPage() {
  const router = useRouter();
  const [entries, setEntries] = useState<WatchlistEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/watchlist");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "보고싶어요를 불러오지 못했습니다.");
        return;
      }
      setEntries(payload.entries);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function remove(movieId: string) {
    const response = await fetch("/api/watchlist", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ movieId }),
    });
    if (response.ok) {
      setEntries((current) => (current ?? []).filter((entry) => entry.movie.id !== movieId));
    }
  }

  const waiting = (entries ?? []).filter((entry) => entry.state === "want_to_watch");
  const watched = (entries ?? []).filter((entry) => entry.state === "watched");

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/diary">
          ‹
        </Link>
        <span className="title">보고싶어요</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {entries === null && !error && <p className="empty">불러오는 중…</p>}

        {entries !== null && entries.length === 0 && (
          <p className="empty">
            아직 담아둔 영화가 없습니다.
            <br />
            영화를 찾아 담아보세요.
          </p>
        )}

        {waiting.length > 0 && (
          <ul className="list">
            {waiting.map((entry) => (
              <li key={entry.id} className="watchlist-item">
                <Link className="movie-row" href={`/movies/${entry.movie.id}`}>
                  <Poster path={entry.movie.posterPath} alt={entry.movie.title} />
                  <span className="movie-row-text">
                    <span className="card-title">{entry.movie.title}</span>
                    <span className="card-meta">
                      {entry.movie.director}
                      {entry.movie.releaseDate ? ` · ${entry.movie.releaseDate.slice(0, 4)}` : ""}
                    </span>
                    <span className="card-meta">{entry.addedOn} 담음</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="btn-text danger"
                  onClick={() => remove(entry.movie.id)}
                >
                  빼기
                </button>
              </li>
            ))}
          </ul>
        )}

        {watched.length > 0 && (
          <>
            <p className="section-label">관람 완료</p>
            <ul className="list">
              {watched.map((entry) => (
                <li key={entry.id}>
                  <Link className="movie-row watched" href={`/movies/${entry.movie.id}`}>
                    <Poster path={entry.movie.posterPath} alt={entry.movie.title} />
                    <span className="movie-row-text">
                      <span className="card-title">{entry.movie.title}</span>
                      <span className="card-meta">관람 완료</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      <TabBar current="diary" />
    </>
  );
}
