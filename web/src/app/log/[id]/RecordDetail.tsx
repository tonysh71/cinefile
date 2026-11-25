"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { describeChannel, type ViewingRecordWithMovie } from "@/shared/domain";
import { Stars } from "../StarRating";
import { Poster } from "../Poster";

export function RecordDetail({ id }: { id: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<ViewingRecordWithMovie | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [spoilerShown, setSpoilerShown] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch(`/api/log/${id}`);
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "기록을 불러오지 못했습니다.");
        return;
      }
      setRecord(payload.record);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  async function remove() {
    setBusy(true);
    const response = await fetch(`/api/log/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "삭제하지 못했습니다.");
      setConfirming(false);
      return;
    }
    router.replace("/diary");
  }

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/diary">
          ‹
        </Link>
        <span className="title">관람 기록</span>
        {record && (
          <Link className="header-action" href={`/log/${id}/edit`}>
            수정
          </Link>
        )}
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!record && !error && <p className="empty">불러오는 중…</p>}

        {record && (
          <>
            <div className="movie-summary">
              <Poster path={record.movie.posterPath} alt={record.movie.title} />
              <span>
                <span className="movie-title">{record.movie.title}</span>
                <span className="movie-sub" style={{ display: "block" }}>
                  {record.movie.director}
                  {record.movie.releaseDate ? ` · ${record.movie.releaseDate.slice(0, 4)}` : ""}
                </span>
              </span>
            </div>

            <div className="block">
              <div className="field-label">
                <span className="name">별점</span>
              </div>
              <div className="rating-row">
                <Stars value={record.rating} />
                <span className="rating-value">
                  {record.rating.toFixed(1)} <small>/ 5.0</small>
                </span>
              </div>
            </div>

            <div className="block">
              <div className="field-label">
                <span className="name">관람 정보</span>
              </div>
              <p className="card-meta" style={{ margin: 0 }}>
                {record.watchedOn} 관람
                {describeChannel(record.channel, record.theater)
                  ? ` · ${describeChannel(record.channel, record.theater)}`
                  : ""}
              </p>
            </div>

            <div className="block">
              <div className="field-label">
                <span className="name">리뷰</span>
                {record.review && (
                  <span className="tag">
                    {record.review.visibility === "public" ? "공개" : "비공개"}
                  </span>
                )}
              </div>
              {record.review ? (
                record.review.containsSpoiler && !spoilerShown ? (
                  <button
                    type="button"
                    className="spoiler-cover"
                    onClick={() => setSpoilerShown(true)}
                  >
                    스포일러가 포함된 리뷰입니다. 탭하면 보입니다.
                  </button>
                ) : (
                  <p className="review-text">{record.review.body}</p>
                )
              ) : (
                <p className="card-meta" style={{ margin: 0 }}>
                  남긴 리뷰가 없습니다.
                </p>
              )}
            </div>

            {confirming ? (
              <div className="block">
                <p className="message message-error">
                  이 기록을 삭제하면 리뷰도 함께 지워집니다. 되돌릴 수 없습니다.
                </p>
                <div className="confirm-actions" style={{ marginTop: "var(--space-2)" }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setConfirming(false)}
                  >
                    취소
                  </button>
                  <button type="button" className="btn-danger" onClick={remove} disabled={busy}>
                    {busy ? "삭제 중…" : "삭제"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn-text danger"
                onClick={() => setConfirming(true)}
              >
                기록 삭제
              </button>
            )}
          </>
        )}
      </main>
    </>
  );
}
