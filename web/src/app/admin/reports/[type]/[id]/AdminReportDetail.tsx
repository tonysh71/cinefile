"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MODERATION_STATE_LABELS,
  REPORT_REASON_LABELS,
  type AdminReportTarget,
  type ReportResolution,
} from "@/shared/domain";

/**
 * FR73 — 신고 처리 화면. 숨김 확정 또는 복구를 결정한다.
 *
 * 결정 하나가 그 글에 걸린 미처리 신고를 모두 닫는다. 한 글에 신고가 3건 쌓였을 때
 * 하나는 숨기고 하나는 복구하는 결정은 말이 되지 않기 때문이다.
 */
export function AdminReportDetail({
  targetType,
  targetId,
}: {
  targetType: string;
  targetId: string;
}) {
  const router = useRouter();
  const [target, setTarget] = useState<AdminReportTarget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/admin/reports");
      if (response.status === 404) {
        router.replace("/admin/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "신고를 불러오지 못했습니다.");
        return;
      }
      const found = (payload.targets as AdminReportTarget[]).find(
        (item) => item.targetType === targetType && item.targetId === targetId,
      );
      if (!found) {
        setError("처리할 신고를 찾을 수 없습니다. 이미 처리됐거나 글이 지워졌습니다.");
        return;
      }
      setTarget(found);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router, targetType, targetId]);

  async function decide(resolution: ReportResolution) {
    setBusy(true);
    setError(null);

    const response = await fetch("/api/admin/reports/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, resolution }),
    });
    setBusy(false);

    if (response.status === 404) {
      router.replace("/admin/login");
      return;
    }

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "신고를 처리하지 못했습니다.");
      return;
    }

    setDone(
      resolution === "upheld"
        ? `숨김으로 확정했습니다. 신고 ${payload.closed}건을 닫았습니다.`
        : `복구했습니다. 신고 ${payload.closed}건을 닫았습니다.`,
    );
  }

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/admin/reports">
          ‹
        </Link>
        <span className="title">신고 처리</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!target && !error && !done && <p className="empty">불러오는 중…</p>}

        {done ? (
          <>
            <p className="message message-success">{done}</p>
            <Link className="btn-secondary" href="/admin/reports" style={{ display: "block", textAlign: "center" }}>
              목록으로
            </Link>
          </>
        ) : (
          target && (
            <>
              <div className="card">
                <span className="card-title">
                  {target.targetType === "review" ? "리뷰" : "댓글"} · {target.authorNickname}
                </span>
                <span className="card-meta">
                  현재 상태: {MODERATION_STATE_LABELS[target.state]}
                </span>
                {/* 관리자는 숨겨진 글도 봐야 판단할 수 있다 (0016 의 관리자 조회 정책). */}
                <p className="review-text" style={{ marginTop: "var(--space-3)" }}>
                  {target.body}
                </p>
              </div>

              <p className="section-label">신고 {target.reportCount}건</p>
              <div className="card">
                <span className="card-meta">
                  사유: {target.reasons.map((reason) => REPORT_REASON_LABELS[reason]).join(", ")}
                </span>
                <span className="card-meta" style={{ display: "block" }}>
                  첫 신고: {target.firstReportedAt.slice(0, 10)}
                </span>
              </div>

              <div className="block" style={{ marginTop: "var(--space-5)" }}>
                <button
                  className="btn-danger"
                  type="button"
                  onClick={() => decide("upheld")}
                  disabled={busy}
                >
                  숨김 확정
                </button>
                <button
                  className="btn-secondary"
                  type="button"
                  onClick={() => decide("dismissed")}
                  disabled={busy}
                  style={{ marginTop: "var(--space-3)" }}
                >
                  복구
                </button>
              </div>
            </>
          )
        )}
      </main>
    </>
  );
}
