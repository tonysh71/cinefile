"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MODERATION_STATE_LABELS,
  REPORT_REASON_LABELS,
  type AdminReportTarget,
} from "@/shared/domain";

/**
 * FR73 — 신고 목록 화면.
 *
 * 한 줄이 "신고 한 건"이 아니라 **신고당한 글 하나**다. 같은 글에 대한 결정은 하나뿐이라
 * 글 단위로 모아 보여준다 (서버에서 모은다).
 */
export default function AdminReportsPage() {
  const router = useRouter();
  const [targets, setTargets] = useState<AdminReportTarget[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/admin/reports");
      // 관리자가 아니면 API 가 404 로만 답한다. 로그인 화면으로 돌린다.
      if (response.status === 404) {
        router.replace("/admin/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "신고 목록을 불러오지 못했습니다.");
        return;
      }
      setTargets(payload.targets);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <>
      <header className="screen-header">
        <span className="title">신고 목록</span>
        {/* 관리자 화면 사이 이동. 탭바를 쓰지 않으므로 헤더에 둔다. */}
        <Link className="header-action" href="/admin/movies">
          영화 정정
        </Link>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {targets === null && !error && <p className="empty">불러오는 중…</p>}

        {targets !== null && targets.length === 0 && (
          <p className="empty">처리할 신고가 없습니다.</p>
        )}

        <ul className="list">
          {targets?.map((target) => (
            <li key={`${target.targetType}:${target.targetId}`}>
              <Link
                className="nav-row"
                href={`/admin/reports/${target.targetType}/${target.targetId}`}
              >
                <span style={{ minWidth: 0 }}>
                  <span className="nav-row-title">
                    {target.targetType === "review" ? "리뷰" : "댓글"} · 신고 {target.reportCount}건
                  </span>
                  <span className="card-meta" style={{ display: "block" }}>
                    {target.authorNickname} · {MODERATION_STATE_LABELS[target.state]}
                  </span>
                  <span className="card-meta" style={{ display: "block" }}>
                    {target.reasons.map((reason) => REPORT_REASON_LABELS[reason]).join(", ")}
                  </span>
                </span>
                <span className="nav-row-chevron">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
