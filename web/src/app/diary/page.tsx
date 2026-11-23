"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SCREENING_FORMAT_LABELS, type ViewingRecordWithMovie } from "@/shared/domain";

export default function DiaryPage() {
  const router = useRouter();
  const [records, setRecords] = useState<ViewingRecordWithMovie[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/log");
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
      setRecords(payload.records);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function logout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.replace("/login");
  }

  return (
    <>
      <header className="header">
        <h1>다이어리</h1>
        <button className="btn-text" type="button" onClick={logout}>
          로그아웃
        </button>
      </header>

      <main className="main">
        <Link className="btn-primary" href="/log/new" style={{ textAlign: "center", textDecoration: "none" }}>
          관람 기록 남기기
        </Link>

        {error && <p className="message message-error">{error}</p>}

        {records === null && !error && <p className="empty">불러오는 중…</p>}

        {records !== null && records.length === 0 && (
          <p className="empty">아직 남긴 기록이 없습니다.</p>
        )}

        {records !== null && records.length > 0 && (
          <ul className="list">
            {records.map((record) => (
              <li className="card" key={record.id}>
                <span className="card-title">{record.movie.title}</span>
                <span className="card-meta">
                  {record.movie.director} · {record.watchedOn} 관람
                  {record.screeningFormat
                    ? ` · ${SCREENING_FORMAT_LABELS[record.screeningFormat]}`
                    : ""}
                </span>
                <span className="rating-row" style={{ marginTop: "var(--space-1)" }}>
                  <span className="stars" aria-label={`별점 ${record.rating}점`}>
                    {[1, 2, 3, 4, 5].map((position) => (
                      <span className="star" key={position}>
                        ★
                        <span
                          className="fill"
                          style={{
                            width: `${Math.max(0, Math.min(1, record.rating - (position - 1))) * 100}%`,
                          }}
                          aria-hidden="true"
                        >
                          ★
                        </span>
                      </span>
                    ))}
                  </span>
                  <span className="rating-value">
                    {record.rating.toFixed(1)} <small>/ 5.0</small>
                  </span>
                </span>
                {record.review && (
                  <p className="card-meta" style={{ margin: "var(--space-2) 0 0" }}>
                    {record.review.containsSpoiler ? "스포일러 포함 리뷰" : record.review.body}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>

      <nav className="tabbar">
        <Link href="/diary" aria-current="page">
          다이어리
        </Link>
        <Link href="/log/new">기록</Link>
      </nav>
    </>
  );
}
