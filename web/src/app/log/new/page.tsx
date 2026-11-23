"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  SCREENING_FORMAT_LABELS,
  type Movie,
  type ScreeningFormat,
  type Visibility,
} from "@/shared/domain";
import { StarRating } from "./StarRating";

const REVIEW_MAX_LENGTH = 2_000;
const FORMATS = Object.keys(SCREENING_FORMAT_LABELS) as ScreeningFormat[];

// Next 16은 프리렌더 중 new Date() 읽기를 막으므로 마운트 후에만 호출한다.
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export default function NewRecordPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [movie, setMovie] = useState<Movie | null>(null);

  const [rating, setRating] = useState(4);
  const [todayValue, setTodayValue] = useState("");
  const [watchedOn, setWatchedOn] = useState("");
  const [format, setFormat] = useState<ScreeningFormat | null>(null);
  const [reviewBody, setReviewBody] = useState("");
  const [containsSpoiler, setContainsSpoiler] = useState(false);
  const [visibility, setVisibility] = useState<Visibility>("private");

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const value = today();
    setTodayValue(value);
    setWatchedOn(value);
  }, []);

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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!movie) return;
    setError(null);
    setBusy(true);

    const response = await fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movieId: movie.id,
        rating,
        watchedOn,
        screeningFormat: format,
        review:
          reviewBody.trim().length > 0
            ? { body: reviewBody, containsSpoiler, visibility }
            : null,
      }),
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
                <button className="row-button" type="button" onClick={() => setMovie(item)}>
                  <span className="card-title">{item.title}</span>
                  <span className="card-meta">
                    {item.director}
                    {item.releaseDate ? ` · ${item.releaseDate.slice(0, 4)}` : ""}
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

  const overLimit = reviewBody.length > REVIEW_MAX_LENGTH;

  return (
    <form onSubmit={submit} style={{ display: "contents" }}>
      <header className="screen-header">
        <button className="back" type="button" onClick={() => setMovie(null)}>
          ‹
        </button>
        <span className="title">관람 기록 작성</span>
      </header>

      <main className="content">
        <div className="movie-summary">
          <span className="poster-thumb">포스터</span>
          <span>
            <span className="movie-title">{movie.title}</span>
            <span className="movie-sub" style={{ display: "block" }}>
              {movie.director}
              {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
            </span>
            <span className="source-note" style={{ display: "block", marginTop: "6px" }}>
              자료: 시드 데이터
            </span>
          </span>
        </div>

        <div className="block">
          <div className="field-label">
            <span className="name">별점</span>
            <span className="tag">필수 · 0.5 단위 · 0.5~5.0</span>
          </div>
          <StarRating value={rating} onChange={setRating} />
        </div>

        <div className="block">
          <div className="field-label">
            <label className="name" htmlFor="watchedOn">
              관람일
            </label>
            <span className="tag">필수</span>
          </div>
          <input
            id="watchedOn"
            type="date"
            value={watchedOn}
            max={todayValue || undefined}
            onChange={(event) => setWatchedOn(event.target.value)}
            required
          />
        </div>

        <div className="block">
          <div className="field-label">
            <span className="name">상영 포맷</span>
            <span className="tag">선택</span>
          </div>
          <div className="chip-row">
            {FORMATS.map((value) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed={format === value}
                onClick={() => setFormat(format === value ? null : value)}
              >
                {SCREENING_FORMAT_LABELS[value]}
              </button>
            ))}
          </div>
        </div>

        <div className="block">
          <div className="field-label">
            <label className="name" htmlFor="review">
              리뷰
            </label>
            <span className="tag">선택 · 최대 2,000자</span>
          </div>
          <textarea
            id="review"
            value={reviewBody}
            onChange={(event) => setReviewBody(event.target.value)}
            placeholder="관람 후기를 남겨보세요"
          />
          <p className={overLimit ? "char-count over" : "char-count"}>
            {reviewBody.length.toLocaleString("ko-KR")} / 2,000
          </p>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={containsSpoiler}
              onChange={(event) => setContainsSpoiler(event.target.checked)}
            />
            스포일러 포함 (다른 사용자가 탭하기 전까지 가려짐)
          </label>
        </div>

        <div className="block">
          <div className="field-label">
            <span className="name">공개 범위</span>
          </div>
          <div className="toggle-row" role="group" aria-label="공개 범위">
            <button
              type="button"
              className="toggle-option"
              aria-pressed={visibility === "public"}
              onClick={() => setVisibility("public")}
            >
              공개
            </button>
            <button
              type="button"
              className="toggle-option"
              aria-pressed={visibility === "private"}
              onClick={() => setVisibility("private")}
            >
              비공개
            </button>
          </div>
          <p className="hint">공개 범위는 리뷰를 남겼을 때만 적용됩니다.</p>
        </div>

        {error && <p className="message message-error">{error}</p>}
      </main>

      <div className="footer">
        <button className="btn-primary" type="submit" disabled={busy || overLimit}>
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}
