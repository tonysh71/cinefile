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
    // 검색어가 바뀌면 디바운스를 걸고 서버에 묻는다. 그 사이를 "불러오는 중"으로
    // 두려면 비동기 요청을 시작하기 전에 플래그를 세워야 한다. 렌더 중에는 알 수 없는 값이다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

        {!loading && movies.length === 0 ? (
          <p className="empty">
            {query.trim().length > 0 ? "검색 결과가 없습니다." : "영화를 검색해 보세요."}
          </p>
        ) : (
          <ul className="poster-grid">
            {movies.map((movie) => (
              <li key={movie.id}>
                {/* 격자에서는 행 옆에 버튼을 둘 자리가 없어 토글을 포스터 모서리에 얹는다. */}
                <span className="poster-card-stack">
                  <Link className="poster-card" href={`/movies/${movie.id}`}>
                    <Poster path={movie.posterPath} alt={movie.title} />
                    <span className="poster-card-title">{movie.title}</span>
                    <span className="poster-card-meta">
                      {[movie.releaseDate?.slice(0, 4), movie.director].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                  <span className="poster-card-action">
                    <WatchlistToggle movieId={movie.id} initial={inWatchlist.includes(movie.id)} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="source-note">영화 정보 출처: TMDB</p>
      </main>

    </>
  );
}
