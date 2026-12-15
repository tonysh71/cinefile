"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";
import { Poster } from "../../../log/Poster";

/**
 * FR25 — 영화 정보 정정.
 *
 * 포스터는 고치지 않는다. TMDB 가 내려주는 경로라 사람이 손으로 바꿀 만한 값이 아니다.
 * 인기도(정렬 점수)와 TMDB 식별자도 정보가 아니라 건드리지 않는다.
 */
export function AdminMovieEdit({ movieId }: { movieId: string }) {
  const router = useRouter();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [title, setTitle] = useState("");
  const [director, setDirector] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [overview, setOverview] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const check = await fetch("/api/admin/me");
      if (!check.ok) {
        router.replace("/admin/login");
        return;
      }

      const response = await fetch(`/api/movies/${movieId}`);
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "영화를 불러오지 못했습니다.");
        return;
      }

      const found = payload.movie as Movie;
      setMovie(found);
      setTitle(found.title);
      setDirector(found.director);
      setReleaseDate(found.releaseDate ?? "");
      setOverview(found.overview ?? "");
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router, movieId]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const response = await fetch(`/api/admin/movies/${movieId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, director, releaseDate, overview }),
    });
    setBusy(false);

    if (response.status === 404) {
      router.replace("/admin/login");
      return;
    }

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "영화 정보를 고치지 못했습니다.");
      return;
    }

    setMovie(payload.movie);
    setDone(true);
  }

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/admin/movies">
          ‹
        </Link>
        <span className="title">영화 정보 정정</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!movie && !error && <p className="empty">불러오는 중…</p>}

        {movie && (
          <>
            <div className="movie-row" style={{ marginBottom: "var(--space-4)" }}>
              <Poster path={movie.posterPath} alt={movie.title} />
              <span className="movie-row-text">
                <span className="card-meta">정정 전 저장된 값</span>
                <span className="card-title">{movie.title}</span>
                <span className="card-meta">
                  {movie.director}
                  {movie.releaseDate ? ` · ${movie.releaseDate}` : ""}
                </span>
              </span>
            </div>

            {done && (
              <p className="message message-success">
                고쳤습니다. 이 영화는 이제 TMDB 조회로 덮어써지지 않습니다.
              </p>
            )}

            <form className="form" onSubmit={save}>
              <div className="field">
                <label htmlFor="title">제목</label>
                <input
                  id="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="director">감독</label>
                <input
                  id="director"
                  value={director}
                  onChange={(event) => setDirector(event.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="releaseDate">개봉일</label>
                {/* 모를 수 있는 값이라 비워 둘 수 있다. */}
                <input
                  id="releaseDate"
                  type="date"
                  value={releaseDate}
                  onChange={(event) => setReleaseDate(event.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="overview">줄거리</label>
                <textarea
                  id="overview"
                  rows={6}
                  value={overview}
                  onChange={(event) => setOverview(event.target.value)}
                />
              </div>

              <button className="btn-primary" type="submit" disabled={busy}>
                {busy ? "저장 중…" : "정정 저장"}
              </button>
            </form>
          </>
        )}
      </main>
    </>
  );
}
