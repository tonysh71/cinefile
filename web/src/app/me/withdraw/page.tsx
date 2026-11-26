"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** FR15 — 회원 탈퇴. 되돌릴 수 없으므로 2단계로 확인받는다. */
export default function WithdrawPage() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function withdraw() {
    setBusy(true);
    setError(null);

    const response = await fetch("/api/me/withdraw", { method: "POST" });
    setBusy(false);

    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "탈퇴 처리에 실패했습니다.");
      setConfirming(false);
      return;
    }
    router.replace("/login");
  }

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/me">
          ‹
        </Link>
        <span className="title">회원 탈퇴</span>
      </header>

      <main className="content">
        <div className="block">
          <div className="field-label">
            <span className="name">탈퇴하면 이렇게 됩니다</span>
          </div>
          <ul className="plain-list">
            <li>다시 로그인할 수 없습니다.</li>
            <li>남긴 관람 기록과 다이어리를 볼 수 없습니다.</li>
            <li>
              공개로 남긴 리뷰와 댓글은 <strong>지워지지 않고</strong> 작성자가 “탈퇴한 사용자”로
              바뀌어 그대로 보입니다.
            </li>
          </ul>
        </div>

        {error && <p className="message message-error">{error}</p>}

        {confirming ? (
          <div className="block">
            <p className="message message-error">정말 탈퇴하시겠습니까? 되돌릴 수 없습니다.</p>
            <div className="confirm-actions" style={{ marginTop: "var(--space-2)" }}>
              <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>
                취소
              </button>
              <button type="button" className="btn-danger" onClick={withdraw} disabled={busy}>
                {busy ? "처리 중…" : "탈퇴"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn-text danger"
            onClick={() => setConfirming(true)}
            style={{ marginTop: "var(--space-4)" }}
          >
            탈퇴하겠습니다
          </button>
        )}
      </main>
    </>
  );
}
