"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ViewingRecordWithMovie } from "@/shared/domain";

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
                </span>
                <span className="rating-value">
                  {record.rating.toFixed(1)}
                  <span className="card-meta"> / 5.0</span>
                </span>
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
