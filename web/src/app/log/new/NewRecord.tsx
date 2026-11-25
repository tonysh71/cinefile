"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";
import { RecordForm, today, type RecordFormPayload } from "../RecordForm";
import { Poster } from "../Poster";

/** 영화 상세에서 `?movieId=` 로 넘어오면 검색 단계를 건너뛴다. */
export function NewRecord({ presetMovieId }: { presetMovieId: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [todayValue, setTodayValue] = useState("");

  useEffect(() => {
    setTodayValue(today());
  }, []);

  useEffect(() => {
    if (!presetMovieId) return;
    let cancelled = false;

    (async () => {
      const response = await fetch(`/api/movies/${presetMovieId}`);
      if (!response.ok) return;
      const payload = await response.json();
      if (!cancelled) setMovie(payload.movie);
    })();

    return () => {
      cancelled = true;
    };
  }, [presetMovieId]);

  useEffect(() => {
    if (movie) return;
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
  }, [query, movie]);

  async function save(payload: RecordFormPayload): Promise<string | null> {
    const response = await fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ movieId: movie!.id, ...payload }),
    });

    if (response.status === 401) {
      router.replace("/login");
      return null;
    }
    if (!response.ok) {
      const body = await response.json();
      return body.error ?? "저장에 실패했습니다.";
    }

    router.replace("/diary");
    return null;
  }

  if (!movie) {
    return (
      <>
        <header className="screen-header">
          <Link className="back" href="/diary">
            ‹
          </Link>
          <span className="title">영화 선택</span>
        </header>

        <main className="content">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="제목 또는 감독으로 검색"
            aria-label="영화 검색"
          />
          <ul className="list" style={{ marginTop: "var(--space-3)" }}>
            {movies.map((item) => (
              <li key={item.id}>
                <button className="movie-row" type="button" onClick={() => setMovie(item)}>
                  <Poster path={item.posterPath} alt={item.title} />
                  <span className="movie-row-text">
                    <span className="card-title">{item.title}</span>
                    <span className="card-meta">
                      {item.director}
                      {item.releaseDate ? ` · ${item.releaseDate.slice(0, 4)}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {movies.length === 0 && <li className="empty">검색 결과가 없습니다.</li>}
          </ul>
        </main>
      </>
    );
  }

  return (
    <RecordForm
      movie={movie}
      maxDate={todayValue}
      title="관람 기록 작성"
      submitLabel="저장"
      onBack={() => (presetMovieId ? router.back() : setMovie(null))}
      initial={{
        rating: 4,
        watchedOn: todayValue,
        theater: null,
        screeningFormat: null,
        reviewBody: "",
        containsSpoiler: false,
        visibility: "private",
      }}
      onSubmit={save}
    />
  );
}
