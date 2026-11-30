"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { describeChannel, type ViewingRecordWithMovie } from "@/shared/domain";
import { Stars } from "../log/StarRating";
import { Poster } from "../log/Poster";
import { TabBar } from "../TabBar";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 달력 한 칸에 겹쳐 보여줄 포스터 수. 51px 칸에서 이보다 많이 겹치면 알아볼 수 없다. */
const MAX_DAY_POSTERS = 3;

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
    // Next 16 은 렌더 중 new Date() 를 막는다 — 서버와 브라우저의 "오늘"이 달라
    // prerender 결과가 어긋나기 때문이다. 그래서 오늘 날짜는 마운트된 뒤 effect 에서
    // 한 번 넣는다. 의도한 패턴이라 규칙을 끈다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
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
  // 마지막 주도 7칸을 채운다. 뒤를 비워 두면 그 줄만 격자선이 중간에 끊긴다.
  const leadingBlanks = firstWeekday;
  const trailingBlanks = (7 - ((leadingBlanks + daysInMonth) % 7)) % 7;
  const cells: (number | null)[] = [
    ...Array<null>(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ...Array<null>(trailingBlanks).fill(null),
  ];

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
        <Link className="back" href="/me">
          ‹
        </Link>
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
            // 그날 본 영화의 포스터를 칸에 깐다. 여러 편이면 뒤 포스터가 왼쪽으로
            // 조금씩 삐져나오게 겹친다. 네 편부터는 겹쳐도 알아볼 수 없어 +N 으로 적는다.
            const shownPosters = dayRecords?.slice(0, MAX_DAY_POSTERS) ?? [];
            const hiddenCount = (dayRecords?.length ?? 0) - shownPosters.length;

            return (
              <button
                type="button"
                key={key}
                className={dayRecords ? "calendar-cell has-record" : "calendar-cell"}
                aria-pressed={selectedDay === key}
                aria-label={
                  dayRecords ? `${day}일, ${dayRecords.length}편 관람` : `${day}일`
                }
                onClick={() => setSelectedDay(selectedDay === key ? null : key)}
              >
                {shownPosters.length > 0 && (
                  <span
                    className="day-posters"
                    aria-hidden="true"
                    style={{ "--stack": shownPosters.length } as CSSProperties}
                  >
                    {shownPosters.map((record) => (
                      <Poster
                        key={record.id}
                        className="day-poster"
                        size="w185"
                        path={record.movie.posterPath}
                        alt={record.movie.title}
                      />
                    ))}
                  </span>
                )}
                <span className="day-number">{day}</span>
                {hiddenCount > 0 && <span className="day-more">+{hiddenCount}</span>}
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

      <TabBar current="me" />
    </>
  );
}
