"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FeedEntry } from "@/shared/domain";
import { Poster } from "../log/Poster";
import { TabBar } from "../TabBar";

export default function FeedPage() {
  const router = useRouter();
  const [entries, setEntries] = useState<FeedEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/feed");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "피드를 불러오지 못했습니다.");
        return;
      }
      setEntries(payload.entries);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <>
      <header className="screen-header">
        <span className="title">홈</span>
        <Link className="header-action" href="/genres">
          선호 장르
        </Link>
      </header>

      <main className="content">
        {/* 요구사항: 규칙 기반 점수식이다. "AI 추천" 같은 표현을 쓰지 않는다. */}
        <p className="caption">회원님의 선호 장르·팔로우·개봉 시기를 반영해 고른 영화입니다.</p>

        {error && <p className="message message-error">{error}</p>}
        {entries === null && !error && <p className="empty">불러오는 중…</p>}

        {entries !== null && entries.length === 0 && (
          <p className="empty">
            아직 추천할 영화가 없습니다.
            <br />
            영화를 검색해 두거나 선호 장르를 골라 보세요.
          </p>
        )}

        <ul className="list">
          {entries?.map((entry) => (
            <li key={entry.movie.id}>
              <Link className="movie-row" href={`/movies/${entry.movie.id}`}>
                <Poster path={entry.movie.posterPath} alt={entry.movie.title} />
                <span className="movie-row-text">
                  <span className="card-title">{entry.movie.title}</span>
                  <span className="card-meta">
                    {entry.movie.director}
                    {entry.movie.releaseDate ? ` · ${entry.movie.releaseDate.slice(0, 4)}` : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <TabBar current="feed" />
    </>
  );
}
