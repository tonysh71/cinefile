"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Movie, MovieRatingStats, PublicReview } from "@/shared/domain";
import { Poster } from "../../log/Poster";
import { WatchlistToggle } from "../../WatchlistToggle";
import { Stars } from "../../log/StarRating";
import { ReviewList } from "./ReviewList";

export function MovieDetail({ id }: { id: string }) {
  const router = useRouter();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [ratingStats, setRatingStats] = useState<MovieRatingStats | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [error, setError] = useState<string | null>(null);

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
      setRatingStats(payload.ratingStats ?? null);
      setReviews(payload.reviews ?? []);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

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

            {ratingStats && (
              <div className="block">
                <div className="field-label">
                  <span className="name">평균 별점</span>
                  <span className="tag">{ratingStats.count}명 평가</span>
                </div>
                {ratingStats.average === null ? (
                  <p className="card-meta" style={{ margin: 0 }}>
                    아직 평가가 없습니다.
                  </p>
                ) : (
                  <div className="rating-row">
                    <Stars value={ratingStats.average} />
                    <span className="rating-value">
                      {ratingStats.average.toFixed(1)} <small>/ 5.0</small>
                    </span>
                  </div>
                )}
              </div>
            )}

            {movie.overview && (
              <div className="block">
                <div className="field-label">
                  <span className="name">줄거리</span>
                </div>
                <p className="review-text">{movie.overview}</p>
              </div>
            )}

            <div className="block">
              <WatchlistToggle movieId={id} initial={inWatchlist} label />
            </div>

            <div className="block">
              <div className="field-label">
                <span className="name">공개 리뷰</span>
              </div>
              <ReviewList reviews={reviews} />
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
