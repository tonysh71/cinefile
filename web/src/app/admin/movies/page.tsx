"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie } from "@/shared/domain";
import { Poster } from "../../log/Poster";

/**
 * FR25 — 영화 정보 정정 화면의 앞단. 고칠 영화를 찾는다.
 *
 * 검색은 사용자 앱과 같은 /api/movies 를 쓴다. 공개 정보라 관리자용을 따로 둘 이유가 없고,
 * 내부 DB 에 없으면 TMDB 에서 받아 저장하는 동작(FR22·23)도 그대로 필요하다.
 */
export default function AdminMoviesPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);

  // 관리자가 아니면 들어올 수 없다. 목록 API 가 아니라 전용 확인 경로로 본다.
  useEffect(() => {
    fetch("/api/admin/me").then((response) => {
      if (!response.ok) router.replace("/admin/login");
    });
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);

    const timer = setTimeout(async () => {
      const response = await fetch(`/api/movies?q=${encodeURIComponent(query)}`);
      const payload = await response.json();
      if (cancelled) return;
      setMovies(payload.movies ?? []);
      setLoading(false);
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/admin/reports">
          ‹
        </Link>
        <span className="title">영화 정보 정정</span>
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
            {query.trim().length > 0 ? "검색 결과가 없습니다." : "고칠 영화를 찾아보세요."}
          </p>
        ) : (
          <ul className="list" style={{ marginTop: "var(--space-3)" }}>
            {movies.map((movie) => (
              <li key={movie.id}>
                <Link className="movie-row" href={`/admin/movies/${movie.id}`}>
                  <Poster path={movie.posterPath} alt={movie.title} />
                  <span className="movie-row-text">
                    <span className="card-title">{movie.title}</span>
                    <span className="card-meta">
                      {movie.director}
                      {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <p className="source-note">영화 정보 출처: TMDB</p>
      </main>
    </>
  );
}
