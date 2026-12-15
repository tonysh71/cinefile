"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  REPORT_REASONS,
  REPORT_REASON_LABELS,
  type ReportReason,
  type ReportTargetType,
} from "@/shared/domain";

/**
 * FR71 — 신고하기. IA 의 "신고하기 화면"이고, 별도 화면이 아니라 바텀시트로 띄운다
 * (ui/ia.md 에서 공통(모달/바텀시트)으로 둔 화면이다).
 *
 * 리뷰 카드와 댓글 양쪽에서 같은 모양으로 쓴다.
 */
export function ReportButton({
  targetType,
  targetId,
}: {
  targetType: ReportTargetType;
  targetId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn-text danger" onClick={() => setOpen(true)}>
        신고
      </button>
      {open && (
        <ReportSheet
          targetType={targetType}
          targetId={targetId}
          onClose={(changed) => {
            setOpen(false);
            // 임시 숨김(FR72)이 걸렸으면 목록에서 사라져야 한다.
            if (changed) router.refresh();
          }}
        />
      )}
    </>
  );
}

function ReportSheet({
  targetType,
  targetId,
  onClose,
}: {
  targetType: ReportTargetType;
  targetId: string;
  onClose: (changed: boolean) => void;
}) {
  const router = useRouter();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** 임시 숨김이 걸렸는지. 닫을 때 화면을 다시 읽을지 정한다. */
  const [changed, setChanged] = useState(false);

  // 바텀시트가 떠 있는 동안 Esc 로 닫는다.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose(changed);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, changed]);

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError(null);

    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, reason }),
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "신고를 접수하지 못했습니다.");
      return;
    }

    if (payload.duplicated) {
      setDone("이미 신고한 글입니다.");
      return;
    }

    setChanged(payload.hidden === true);
    setDone(
      payload.hidden
        ? "신고를 접수했습니다. 신고가 쌓여 관리자 검토 전까지 숨김 처리되었습니다."
        : "신고를 접수했습니다. 관리자가 확인합니다.",
    );
  }

  return (
    <div className="sheet-layer">
      {/* 바깥을 눌러도 닫힌다. 화면 낭독기에는 닫기 버튼 하나로만 알린다. */}
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="닫기"
        onClick={() => onClose(changed)}
      />

      <div className="sheet" role="dialog" aria-modal="true" aria-label="신고하기">
        <span className="sheet-handle" aria-hidden="true" />
        <p className="sheet-title">신고하기</p>

        {done ? (
          <>
            <p className="review-text">{done}</p>
            <button className="btn-secondary" type="button" onClick={() => onClose(changed)}>
              닫기
            </button>
          </>
        ) : (
          <>
            <p className="card-meta">신고 사유를 골라 주세요.</p>

            <ul className="sheet-options">
              {REPORT_REASONS.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={reason === item}
                    onClick={() => setReason(item)}
                  >
                    {REPORT_REASON_LABELS[item]}
                  </button>
                </li>
              ))}
            </ul>

            {error && <p className="message message-error">{error}</p>}

            <button
              className="btn-danger-outline"
              type="button"
              onClick={submit}
              disabled={busy || reason === null}
            >
              {busy ? "접수 중…" : "신고하기"}
            </button>
            <button className="btn-text" type="button" onClick={() => onClose(changed)}>
              취소
            </button>
          </>
        )}
      </div>
    </div>
  );
}
