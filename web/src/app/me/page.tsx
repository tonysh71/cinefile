"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { MySummary } from "@/shared/domain";
import { TabBar } from "../TabBar";

/** 마이페이지 — 흩어진 내 기록으로 들어가는 입구를 한곳에 모은다 (IA: 마이페이지 화면). */
export default function MyPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<MySummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/me");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "내 정보를 불러오지 못했습니다.");
        return;
      }
      setSummary(payload.summary);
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
      <header className="screen-header">
        <span className="title">마이페이지</span>
        <Link className="header-action" href="/me/edit">
          프로필 수정
        </Link>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!summary && !error && <p className="empty">불러오는 중…</p>}

        {summary && (
          <>
            <div className="card">
              <span className="card-title">{summary.nickname}</span>
              {summary.bio ? (
                <p className="review-text" style={{ marginTop: "var(--space-1)" }}>
                  {summary.bio}
                </p>
              ) : (
                <span className="card-meta">소개글이 없습니다.</span>
              )}
            </div>

            <div className="stat-row">
              <Link className="stat-cell" href={`/members/${summary.id}`}>
                <span className="stat-number">{summary.followerCount}</span>
                <span className="card-meta">팔로워</span>
              </Link>
              <Link className="stat-cell" href={`/members/${summary.id}`}>
                <span className="stat-number">{summary.followingCount}</span>
                <span className="card-meta">팔로잉</span>
              </Link>
            </div>

            <ul className="list">
              <li>
                <Link className="nav-row" href="/notifications">
                  <span>
                    <span className="nav-row-title">알림</span>
                    <span className="card-meta" style={{ display: "block" }}>
                      {summary.unreadNotificationCount > 0
                        ? `안 읽은 알림 ${summary.unreadNotificationCount}건`
                        : "새 알림 없음"}
                    </span>
                  </span>
                  <span className="nav-row-chevron">›</span>
                </Link>
              </li>
              <li>
                <Link className="nav-row" href="/diary">
                  <span>
                    <span className="nav-row-title">다이어리</span>
                    <span className="card-meta" style={{ display: "block" }}>
                      {summary.year}년 {summary.watchedThisYear}편 관람
                    </span>
                  </span>
                  <span className="nav-row-chevron">›</span>
                </Link>
              </li>
              <li>
                <Link className="nav-row" href="/watchlist">
                  <span>
                    <span className="nav-row-title">보고싶어요</span>
                    <span className="card-meta" style={{ display: "block" }}>
                      {summary.watchlistCount}편 담아둠
                    </span>
                  </span>
                  <span className="nav-row-chevron">›</span>
                </Link>
              </li>
              <li>
                <Link className="nav-row" href="/stats">
                  <span className="nav-row-title">관람 통계</span>
                  <span className="nav-row-chevron">›</span>
                </Link>
              </li>
              <li>
                <Link className="nav-row" href="/genres">
                  <span className="nav-row-title">선호 장르</span>
                  <span className="nav-row-chevron">›</span>
                </Link>
              </li>
            </ul>

            <div className="block" style={{ marginTop: "var(--space-5)" }}>
              <button className="btn-secondary" type="button" onClick={logout}>
                로그아웃
              </button>
              <Link
                className="btn-text danger"
                href="/me/withdraw"
                style={{ display: "block", textAlign: "center", marginTop: "var(--space-4)" }}
              >
                회원 탈퇴
              </Link>
            </div>
          </>
        )}
      </main>

      <TabBar current="me" />
    </>
  );
}
