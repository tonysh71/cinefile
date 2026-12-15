"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReviewComment } from "@/shared/domain";
import { Policy } from "@/server/shared/policy";
import { ReportButton } from "./ReportButton";

/** 작성 시각은 ISO 문자열의 앞 10자(YYYY-MM-DD)만 쓴다. 렌더 중에 현재 시각을 읽지 않기 위해서다. */
function day(isoDate: string): string {
  return isoDate.slice(0, 10);
}

/** FR42·43 — 댓글 입력칸. 새로 쓸 때와 수정할 때 같은 모양을 쓴다. */
function CommentForm({
  initialBody,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  initialBody: string;
  submitLabel: string;
  busy: boolean;
  onSubmit: (body: string) => void;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState(initialBody);

  const trimmed = body.trim();
  const over = body.length > Policy.commentMaxLength;
  const canSubmit = trimmed.length > 0 && !over && !busy;

  return (
    <form
      className="comment-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) onSubmit(trimmed);
      }}
    >
      <textarea
        className="comment-input"
        value={body}
        placeholder="댓글을 남겨 보세요."
        onChange={(event) => setBody(event.target.value)}
        aria-label="댓글 내용"
      />
      {/* FR42 — 500자 제한. 넘으면 글자수에 표시되고 버튼이 잠긴다. */}
      <p className={over ? "char-count over" : "char-count"}>
        {body.length}/{Policy.commentMaxLength}
      </p>
      <div className="comment-form-actions">
        {onCancel && (
          <button type="button" className="btn-text" onClick={onCancel} disabled={busy}>
            취소
          </button>
        )}
        <button type="submit" className="btn-text" disabled={!canSubmit}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

/** 댓글 한 건. 본인 것이면 수정·삭제를 붙인다 (FR43). */
function CommentItem({
  comment,
  onUpdated,
  onRemoved,
}: {
  comment: ReviewComment;
  onUpdated: (next: ReviewComment) => void;
  onRemoved: (id: string) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(body: string) {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/comments/${comment.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "댓글을 수정하지 못했습니다.");
      return;
    }

    setEditing(false);
    onUpdated(payload.comment);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/comments/${comment.id}`, { method: "DELETE" });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "댓글을 삭제하지 못했습니다.");
      return;
    }

    onRemoved(comment.id);
  }

  return (
    <li className={comment.mine ? "comment-item mine" : "comment-item"}>
      <span className="comment-head">
        <span className="comment-author">{comment.authorNickname}</span>
        <span className="comment-meta">
          {day(comment.createdAt)}
          {comment.editedAt && " · 수정됨"}
          {/* 내 댓글은 색이 아니라 테두리와 라벨로 구분한다 (design.md) */}
          {comment.mine && <span className="comment-mine-tag">내 댓글</span>}
        </span>
      </span>

      {editing ? (
        <CommentForm
          initialBody={comment.body}
          submitLabel="수정 완료"
          busy={busy}
          onSubmit={save}
          onCancel={() => {
            setEditing(false);
            setError(null);
          }}
        />
      ) : (
        <p className="comment-body">{comment.body}</p>
      )}

      {error && <p className="message message-error">{error}</p>}

      {!editing && (
        <span className="comment-actions">
          {comment.mine ? (
            <>
              <button
                type="button"
                className="btn-text"
                onClick={() => setEditing(true)}
                disabled={busy}
              >
                수정
              </button>
              <button type="button" className="btn-text danger" onClick={remove} disabled={busy}>
                삭제
              </button>
            </>
          ) : (
            /* FR71 — 남의 댓글만 신고할 수 있다. */
            <ReportButton targetType="comment" targetId={comment.id} />
          )}
        </span>
      )}
    </li>
  );
}

/**
 * FR42·43 — 리뷰 카드 안에서 펼치는 댓글.
 *
 * 영화 상세의 리뷰가 여러 개라 처음부터 모든 댓글을 읽어오지 않고, 펼칠 때 그 리뷰의 것만 읽는다.
 * 그래서 펼치기 전에는 댓글 수를 보여주지 않는다.
 */
export function CommentThread({ reviewId }: { reviewId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<ReviewComment[] | null>(null);
  // 등록에 성공하면 이 값을 올려 입력 폼을 다시 마운트한다.
  // CommentForm 이 본문을 자체 상태로 들고 있어서, 이렇게 하지 않으면 보낸 글이 입력칸에 남는다.
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/reviews/${reviewId}/comments`);
    const payload = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(payload.error ?? "댓글을 불러오지 못했습니다.");
      return;
    }
    setComments(payload.comments ?? []);
  }

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (comments === null) await load();
  }

  async function add(body: string) {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/reviews/${reviewId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error ?? "댓글을 남기지 못했습니다.");
      return;
    }

    // 목록은 쓴 순서대로라 새 댓글은 끝에 붙는다.
    setComments([...(comments ?? []), payload.comment]);
    setFormKey(formKey + 1);
  }

  return (
    <div className="comment-thread">
      <button
        type="button"
        className="comment-toggle"
        aria-expanded={open}
        onClick={toggle}
        disabled={busy && !open}
      >
        {open ? "댓글 닫기" : "댓글"}
        {comments !== null && <span className="comment-count">{comments.length}</span>}
      </button>

      {open && (
        <>
          {busy && comments === null && <p className="empty">불러오는 중…</p>}

          {comments !== null && comments.length === 0 && (
            <p className="empty">아직 댓글이 없습니다.</p>
          )}

          {comments !== null && comments.length > 0 && (
            <ul className="comment-list">
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  onUpdated={(next) =>
                    setComments(
                      comments.map((item) => (item.id === next.id ? next : item)),
                    )
                  }
                  onRemoved={(id) => setComments(comments.filter((item) => item.id !== id))}
                />
              ))}
            </ul>
          )}

          {/* 로그인하지 않은 방문자도 입력칸은 보인다. 보내면 서버가 401 을 주고 로그인으로 보낸다. */}
          <CommentForm
            key={formKey}
            initialBody=""
            submitLabel="등록"
            busy={busy}
            onSubmit={add}
          />

          {error && <p className="message message-error">{error}</p>}
        </>
      )}
    </div>
  );
}
