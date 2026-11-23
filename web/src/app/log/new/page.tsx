"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";

// FR31 — 별점은 0.5점 단위로 0.5~5.0점
const RATING_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

// 로컬 시간대 기준 YYYY-MM-DD.
// Next 16은 프리렌더 중 new Date() 읽기를 막으므로 마운트 후에만 호출한다.
function today(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export default function NewRecordPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [selected, setSelected] = useState<Movie | null>(null);
  const [rating, setRating] = useState(4);
  const [todayValue, setTodayValue] = useState("");
  const [watchedOn, setWatchedOn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const value = today();
    setTodayValue(value);
    setWatchedOn(value);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const response = await fetch(`/api/movies?q=${encodeURIComponent(query)}`);
      const payload = await response.json();
      if (!cancelled && response.ok) setMovies(payload.movies);
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setBusy(true);

    const response = await fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ movieId: selected.id, rating, watchedOn }),
    });
    const payload = await response.json();
    setBusy(false);

    if (response.status === 401) {
      router.replace("/login");
      return;
    }
    if (!response.ok) {
      setError(payload.error ?? "저장에 실패했습니다.");
      return;
    }

    router.replace("/diary");
  }

  return (
    <>
      <header className="header">
        <h1>관람 기록 남기기</h1>
        <Link className="btn-text" href="/diary">
          취소
        </Link>
      </header>

      <main className="main">
        <form className="main" style={{ padding: 0 }} onSubmit={submit}>
          <div className="field">
            <label htmlFor="query">영화</label>
            {selected ? (
              <div className="card">
                <span className="card-title">{selected.title}</span>
                <span className="card-meta">
                  {selected.director}
                  {selected.releaseDate ? ` · ${selected.releaseDate.slice(0, 4)}` : ""}
                </span>
                <button className="btn-text" type="button" onClick={() => setSelected(null)}>
                  다시 선택
                </button>
              </div>
            ) : (
              <>
                <input
                  id="query"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="제목 또는 감독으로 검색"
                />
                <ul className="list">
                  {movies.map((movie) => (
                    <li key={movie.id}>
                      <button
                        className="row-button"
                        type="button"
                        onClick={() => setSelected(movie)}
                      >
                        <span className="card-title">{movie.title}</span>
                        <span className="card-meta">
                          {movie.director}
                          {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                  {movies.length === 0 && <li className="empty">검색 결과가 없습니다.</li>}
                </ul>
              </>
            )}
          </div>

          <div className="field">
            <label htmlFor="rating">별점</label>
            <select
              id="rating"
              value={rating}
              onChange={(event) => setRating(Number(event.target.value))}
            >
              {RATING_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value.toFixed(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="watchedOn">관람일</label>
            <input
              id="watchedOn"
              type="date"
              value={watchedOn}
              max={todayValue || undefined}
              onChange={(event) => setWatchedOn(event.target.value)}
              required
            />
          </div>

          {error && <p className="message message-error">{error}</p>}

          <button className="btn-primary" type="submit" disabled={busy || !selected}>
            {busy ? "저장 중…" : "저장"}
          </button>

          <p className="source-note">영화 정보 출처: 시드 데이터 (TMDB 연동 전)</p>
        </form>
      </main>
    </>
  );
}
