"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { describeChannel, type ViewingRecordWithMovie } from "@/shared/domain";
import { Stars } from "../log/StarRating";
import { Poster } from "../log/Poster";
import { TabBar } from "../TabBar";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export default function DiaryPage() {
  const router = useRouter();
  const [cursor, setCursor] = useState<{ year: number; month: number } | null>(null);
  const [records, setRecords] = useState<ViewingRecordWithMovie[] | null>(null);
  const [yearCount, setYearCount] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() + 1 });
  }, []);

  useEffect(() => {
    if (!cursor) return;
    let cancelled = false;

    async function load() {
      const month = monthKey(cursor!.year, cursor!.month);
      const response = await fetch(`/api/log?month=${month}`);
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
      setSelectedDay(null);

      const summary = await fetch(`/api/log/summary?year=${cursor!.year}`);
      if (!cancelled && summary.ok) setYearCount((await summary.json()).count);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [cursor, router]);

  const byDay = useMemo(() => {
    const map = new Map<string, ViewingRecordWithMovie[]>();
    for (const record of records ?? []) {
      const list = map.get(record.watchedOn) ?? [];
      list.push(record);
      map.set(record.watchedOn, list);
    }
    return map;
  }, [records]);

  if (!cursor) {
    return (
      <>
        <header className="screen-header">
          <span className="title">다이어리</span>
        </header>
        <main className="content">
          <p className="empty">불러오는 중…</p>
        </main>
      </>
    );
  }

  const firstWeekday = new Date(cursor.year, cursor.month - 1, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  async function logout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.replace("/login");
  }

  function shiftMonth(delta: number) {
    const next = new Date(cursor!.year, cursor!.month - 1 + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() + 1 });
  }

  const shown = selectedDay
    ? (byDay.get(selectedDay) ?? [])
    : (records ?? []).slice().reverse();

  return (
    <>
      <header className="screen-header">
        <button className="back" type="button" onClick={logout}>
          로그아웃
        </button>
        <span className="title">다이어리</span>
        <Link className="header-action" href="/log/new" aria-label="관람 기록 남기기">
          ＋
        </Link>
      </header>

      <main className="content">
        <div className="month-nav">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="이전 달">
            ‹
          </button>
          <span className="month-label">
            {cursor.year}년 {cursor.month}월
          </span>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="다음 달">
            ›
          </button>
        </div>

        <div className="calendar">
          {WEEKDAYS.map((label) => (
            <span className="calendar-weekday" key={label}>
              {label}
            </span>
          ))}
          {cells.map((day, index) => {
            if (day === null) return <span className="calendar-cell empty-cell" key={`b${index}`} />;
            const key = `${monthKey(cursor.year, cursor.month)}-${String(day).padStart(2, "0")}`;
            const dayRecords = byDay.get(key);
            return (
              <button
                type="button"
                key={key}
                className="calendar-cell"
                aria-pressed={selectedDay === key}
                onClick={() => setSelectedDay(selectedDay === key ? null : key)}
              >
                <span className="day-number">{day}</span>
                {dayRecords && <span className="day-mark">★{dayRecords.length > 1 ? dayRecords.length : ""}</span>}
              </button>
            );
          })}
        </div>

        {error && <p className="message message-error">{error}</p>}

        {records === null && !error && <p className="empty">불러오는 중…</p>}

        {records !== null && shown.length === 0 && (
          <p className="empty">
            {selectedDay ? "이 날의 기록이 없습니다." : "이 달의 기록이 없습니다."}
          </p>
        )}

        <ul className="list">
          {shown.map((record) => (
            <li key={record.id}>
              <Link className="movie-row" href={`/log/${record.id}`}>
                <Poster path={record.movie.posterPath} alt={record.movie.title} />
                <span className="movie-row-text">
                <span className="card-title">{record.movie.title}</span>
                <span className="card-meta">
                  {record.watchedOn} · {record.movie.director}
                  {describeChannel(record.channel, record.theater)
                    ? ` · ${describeChannel(record.channel, record.theater)}`
                    : ""}
                  {record.review ? (record.review.visibility === "public" ? " · 공개" : " · 비공개") : ""}
                </span>
                <span className="rating-row" style={{ marginTop: "var(--space-1)" }}>
                  <Stars value={record.rating} />
                  <span className="rating-value">
                    {record.rating.toFixed(1)} <small>/ 5.0</small>
                  </span>
                </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {yearCount !== null && (
          <p className="year-summary">
            {cursor.year}년 <strong>{yearCount}편</strong> 관람
            <Link className="btn-text" href="/stats" style={{ float: "right" }}>
              통계 더보기
            </Link>
          </p>
        )}
      </main>

      <TabBar current="diary" />
    </>
  );
}
