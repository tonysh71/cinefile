"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";
import { Poster } from "../log/Poster";
import { WatchlistToggle } from "../WatchlistToggle";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [inWatchlist, setInWatchlist] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const response = await fetch(`/api/movies?q=${encodeURIComponent(query)}`);
      const payload = await response.json();
      if (cancelled) return;
      setLoading(false);
      if (response.ok) {
        setMovies(payload.movies);
        setInWatchlist(payload.inWatchlist ?? []);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/feed">
          ‹
        </Link>
        <span className="title">영화 찾기</span>
      </header>

      <main className="content">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="제목 또는 감독으로 검색"
          aria-label="영화 검색"
        />

        <ul className="list" style={{ marginTop: "var(--space-3)" }}>
          {movies.map((movie) => (
            <li key={movie.id} className="row-with-action">
              <Link className="movie-row" href={`/movies/${movie.id}`}>
                <Poster path={movie.posterPath} alt={movie.title} />
                <span className="movie-row-text">
                  <span className="card-title">{movie.title}</span>
                  <span className="card-meta">
                    {movie.director}
                    {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
                  </span>
                </span>
              </Link>
              <WatchlistToggle movieId={movie.id} initial={inWatchlist.includes(movie.id)} />
            </li>
          ))}
          {!loading && movies.length === 0 && (
            <li className="empty">
              {query.trim().length > 0 ? "검색 결과가 없습니다." : "영화를 검색해 보세요."}
            </li>
          )}
        </ul>

        <p className="source-note">영화 정보 출처: TMDB</p>
      </main>

    </>
  );
}
