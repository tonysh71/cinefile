"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";
import { Poster } from "../../log/Poster";

export function MovieDetail({ id }: { id: string }) {
  const router = useRouter();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch(`/api/movies/${id}`);
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "영화를 불러오지 못했습니다.");
        return;
      }
      setMovie(payload.movie);
      setInWatchlist(payload.inWatchlist);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function toggleWatchlist() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/watchlist", {
      method: inWatchlist ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ movieId: id }),
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "처리에 실패했습니다.");
      return;
    }
    setInWatchlist(!inWatchlist);
  }

  return (
    <>
      <header className="screen-header">
        <button className="back" type="button" onClick={() => router.back()}>
          ‹
        </button>
        <span className="title">영화</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!movie && !error && <p className="empty">불러오는 중…</p>}

        {movie && (
          <>
            <div className="movie-summary">
              <Poster path={movie.posterPath} alt={movie.title} />
              <span>
                <span className="movie-title">{movie.title}</span>
                <span className="movie-sub" style={{ display: "block" }}>
                  {movie.director}
                  {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
                </span>
                <span className="source-note" style={{ display: "block", marginTop: "6px" }}>
                  자료: TMDB
                </span>
              </span>
            </div>

            {movie.overview && (
              <div className="block">
                <div className="field-label">
                  <span className="name">줄거리</span>
                </div>
                <p className="review-text">{movie.overview}</p>
              </div>
            )}

            <div className="block">
              <button
                type="button"
                className={inWatchlist ? "btn-secondary" : "btn-primary"}
                onClick={toggleWatchlist}
                disabled={busy}
              >
                {busy ? "처리 중…" : inWatchlist ? "보고싶어요에서 빼기" : "보고싶어요에 담기"}
              </button>
            </div>

            <Link
              className="btn-secondary"
              href={`/log/new?movieId=${movie.id}`}
              style={{ textAlign: "center", textDecoration: "none", display: "block" }}
            >
              이 영화 관람 기록 남기기
            </Link>
          </>
        )}
      </main>
    </>
  );
}
