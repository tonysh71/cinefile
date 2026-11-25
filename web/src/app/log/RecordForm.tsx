"use client";

import { useEffect, useState } from "react";
import {
  SCREENING_FORMAT_LABELS,
  type Movie,
  type ScreeningFormat,
  type Theater,
  type ViewingChannel,
  type Visibility,
} from "@/shared/domain";
import { StarRating } from "./StarRating";
import { Poster } from "./Poster";

const REVIEW_MAX_LENGTH = 2_000;
const FORMATS = Object.keys(SCREENING_FORMAT_LABELS) as ScreeningFormat[];

export interface RecordFormValues {
  rating: number;
  watchedOn: string;
  theater: Theater | null;
  screeningFormat: ScreeningFormat | null;
  reviewBody: string;
  containsSpoiler: boolean;
  visibility: Visibility;
}

export interface RecordFormPayload {
  rating: number;
  watchedOn: string;
  channel: ViewingChannel;
  review: { body: string; containsSpoiler: boolean; visibility: Visibility } | null;
}

/** 작성(/log/new)과 수정(/log/[id]/edit)이 같은 폼을 쓴다. */
export function RecordForm({
  movie,
  initial,
  maxDate,
  title,
  submitLabel,
  onBack,
  onSubmit,
}: {
  movie: Movie;
  initial: RecordFormValues;
  maxDate: string;
  title: string;
  submitLabel: string;
  onBack: () => void;
  onSubmit: (payload: RecordFormPayload) => Promise<string | null>;
}) {
  const [rating, setRating] = useState(initial.rating);
  const [watchedOn, setWatchedOn] = useState(initial.watchedOn);
  const [theater, setTheater] = useState(initial.theater);
  const [theaterQuery, setTheaterQuery] = useState("");
  const [theaterOptions, setTheaterOptions] = useState<Theater[]>([]);
  const [pickingTheater, setPickingTheater] = useState(false);
  const [format, setFormat] = useState(initial.screeningFormat);
  const [reviewBody, setReviewBody] = useState(initial.reviewBody);
  const [containsSpoiler, setContainsSpoiler] = useState(initial.containsSpoiler);
  const [visibility, setVisibility] = useState(initial.visibility);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const overLimit = reviewBody.length > REVIEW_MAX_LENGTH;

  useEffect(() => {
    if (!pickingTheater) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const response = await fetch(`/api/theaters?q=${encodeURIComponent(theaterQuery)}`);
      const payload = await response.json();
      if (!cancelled && response.ok) setTheaterOptions(payload.theaters);
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [theaterQuery, pickingTheater]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const message = await onSubmit({
      rating,
      watchedOn,
      channel: { kind: "theater", theaterId: theater?.id ?? null, format },
      review:
        reviewBody.trim().length > 0
          ? { body: reviewBody, containsSpoiler, visibility }
          : null,
    });
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "contents" }}>
      <header className="screen-header">
        <button className="back" type="button" onClick={onBack}>
          ‹
        </button>
        <span className="title">{title}</span>
      </header>

      <main className="content">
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
            max={maxDate || undefined}
            onChange={(event) => setWatchedOn(event.target.value)}
            required
          />
        </div>

        <div className="block">
          <div className="field-label">
            <span className="name">극장</span>
            <span className="tag">선택</span>
          </div>

          {theater ? (
            <div className="picked-row">
              <span>
                <span className="picked-name">{theater.name}</span>
                <span className="card-meta" style={{ display: "block" }}>
                  {theater.regionProvince} {theater.regionCity}
                  {theater.tags.length > 0 ? ` · ${theater.tags.join(" · ")}` : ""}
                </span>
              </span>
              <button
                className="btn-text"
                type="button"
                onClick={() => {
                  setTheater(null);
                  setPickingTheater(false);
                }}
              >
                지우기
              </button>
            </div>
          ) : pickingTheater ? (
            <>
              <input
                value={theaterQuery}
                onChange={(event) => setTheaterQuery(event.target.value)}
                placeholder="극장 이름 또는 지역으로 검색"
                aria-label="극장 검색"
              />
              <ul className="list" style={{ marginTop: "var(--space-2)" }}>
                {theaterOptions.map((option) => (
                  <li key={option.id}>
                    <button
                      className="row-button"
                      type="button"
                      onClick={() => {
                        setTheater(option);
                        setPickingTheater(false);
                      }}
                    >
                      <span className="picked-name">{option.name}</span>
                      <span className="card-meta">
                        {option.regionProvince} {option.regionCity}
                        {option.tags.length > 0 ? ` · ${option.tags.join(" · ")}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
                {theaterOptions.length === 0 && <li className="empty">극장을 찾지 못했습니다.</li>}
              </ul>
              <button
                className="btn-text"
                type="button"
                onClick={() => setPickingTheater(false)}
              >
                취소
              </button>
            </>
          ) : (
            <button
              type="button"
              className="select-trigger"
              onClick={() => setPickingTheater(true)}
            >
              <span>극장을 선택하세요</span>
              <span className="chevron">▾</span>
            </button>
          )}
          <p className="source-note" style={{ marginTop: "var(--space-2)" }}>
            자료: 시드 데이터 (전국영화상영관표준데이터 연동 전)
          </p>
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
          {busy ? "저장 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** Next 16은 프리렌더 중 new Date() 읽기를 막으므로 마운트 후에만 호출한다. */
export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
