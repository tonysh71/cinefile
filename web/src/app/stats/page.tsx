"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { StatShare, ViewingStats } from "@/shared/domain";
import { TabBar } from "../TabBar";

function percent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

/** 막대는 색을 쓰지 않고 길이로만 비율을 보여준다 (design.md). */
function ShareList({ items, empty }: { items: StatShare[]; empty: string }) {
  if (items.length === 0) return <p className="empty">{empty}</p>;

  const max = Math.max(...items.map((item) => item.ratio));

  return (
    <ul className="share-list">
      {items.map((item) => (
        <li key={item.label}>
          <span className="share-head">
            <span className="share-label">{item.label}</span>
            <span className="share-value">
              {item.count}편 <small>{percent(item.ratio)}</small>
            </span>
          </span>
          <span className="share-bar">
            <span
              className="share-fill"
              style={{ width: max > 0 ? `${(item.ratio / max) * 100}%` : "0%" }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function StatsPage() {
  const router = useRouter();
  const [year, setYear] = useState<number | null>(null);
  const [stats, setStats] = useState<ViewingStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Next 16 은 렌더 중 new Date() 를 막는다 — 서버와 브라우저의 "오늘"이 달라
    // prerender 결과가 어긋나기 때문이다. 그래서 오늘 날짜는 마운트된 뒤 effect 에서
    // 한 번 넣는다. 의도한 패턴이라 규칙을 끈다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setYear(new Date().getFullYear());
  }, []);

  useEffect(() => {
    if (year === null) return;
    let cancelled = false;

    async function load() {
      setStats(null);
      const response = await fetch(`/api/stats?year=${year}`);
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "통계를 불러오지 못했습니다.");
        return;
      }
      setStats(payload.stats);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [year, router]);

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/me">
          ‹
        </Link>
        <span className="title">관람 통계</span>
      </header>

      <main className="content">
        {year !== null && (
          <div className="month-nav">
            <button type="button" onClick={() => setYear(year - 1)} aria-label="이전 해">
              ‹
            </button>
            <span className="month-label">{year}년</span>
            <button type="button" onClick={() => setYear(year + 1)} aria-label="다음 해">
              ›
            </button>
          </div>
        )}

        {error && <p className="message message-error">{error}</p>}
        {!stats && !error && <p className="empty">불러오는 중…</p>}

        {stats && (
          <>
            <p className="stat-total">
              <strong>{stats.total}편</strong> 관람
            </p>

            {stats.total === 0 ? (
              <p className="empty">이 해에 남긴 기록이 없습니다.</p>
            ) : (
              <>
                <div className="block">
                  <div className="field-label">
                    <span className="name">자주 간 극장</span>
                    <span className="tag">상위 5곳</span>
                  </div>
                  <ShareList items={stats.topTheaters} empty="극장을 적은 기록이 없습니다." />
                </div>

                <div className="block">
                  <div className="field-label">
                    <span className="name">상영 포맷</span>
                  </div>
                  <ShareList items={stats.formats} empty="집계할 기록이 없습니다." />
                </div>

                <div className="block">
                  <div className="field-label">
                    <span className="name">장르</span>
                    <span className="tag">한 영화에 장르가 여럿일 수 있음</span>
                  </div>
                  <ShareList items={stats.genres} empty="장르 정보가 있는 영화가 없습니다." />
                </div>
              </>
            )}
          </>
        )}
      </main>

      <TabBar current="me" />
    </>
  );
}
