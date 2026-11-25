import type { MemberId, ReviewComment } from "@/shared/domain";
import { Policy } from "@/server/shared/policy";
import type { CommentRepository } from "./comment.repository";

/** 한 리뷰에 한 번에 읽어오는 댓글 수. 요구사항에 정해진 값이 아니라 화면 사정이라 여기 둔다. */
const LIST_LIMIT = 100;

export type CommentErrorCode = "EMPTY_BODY" | "BODY_TOO_LONG" | "REVIEW_NOT_OPEN" | "NOT_FOUND";

export class CommentError extends Error {
  constructor(
    readonly code: CommentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CommentError";
  }
}

/** FR42 — 빈 댓글은 받지 않고, 500자를 넘기면 거절한다. 길이 제한은 Policy 에만 있다. */
function normalizeBody(raw: unknown): string {
  const body = typeof raw === "string" ? raw.trim() : "";

  if (body.length === 0) {
    throw new CommentError("EMPTY_BODY", "댓글을 입력해 주세요.");
  }
  if (body.length > Policy.commentMaxLength) {
    throw new CommentError(
      "BODY_TOO_LONG",
      `댓글은 최대 ${Policy.commentMaxLength}자까지 쓸 수 있습니다.`,
    );
  }

  return body;
}

export function createCommentService(repository: CommentRepository) {
  return {
    /** FR42 — 공개 리뷰의 댓글 목록. 비회원도 볼 수 있어 memberId 가 null 일 수 있다. */
    async listForReview(reviewId: string, memberId: MemberId | null): Promise<ReviewComment[]> {
      return repository.listForReview(reviewId, memberId, LIST_LIMIT);
    },

    /**
     * FR42 — 공개 리뷰에 댓글을 남긴다.
     * 비공개·숨겨진 리뷰인지는 DB 의 정책이 판정한다(화면·서버가 공개 여부를 중복 판단하지 않는다).
     */
    async create(reviewId: string, memberId: MemberId, rawBody: unknown): Promise<ReviewComment> {
      const body = normalizeBody(rawBody);
      const comment = await repository.insert(reviewId, memberId, body);

      if (!comment) {
        throw new CommentError("REVIEW_NOT_OPEN", "댓글을 남길 수 없는 리뷰입니다.");
      }

      return comment;
    },

    /** FR43 — 본인 댓글 수정 */
    async update(id: string, memberId: MemberId, rawBody: unknown): Promise<ReviewComment> {
      const body = normalizeBody(rawBody);
      const comment = await repository.updateOwn(id, memberId, body);

      if (!comment) {
        // 남의 댓글인 것과 없는 것을 구분하지 않는다.
        throw new CommentError("NOT_FOUND", "댓글을 찾을 수 없습니다.");
      }

      return comment;
    },

    /** FR43 — 본인 댓글 삭제 */
    async remove(id: string, memberId: MemberId): Promise<void> {
      const removed = await repository.deleteOwn(id, memberId);

      if (!removed) {
        throw new CommentError("NOT_FOUND", "댓글을 찾을 수 없습니다.");
      }
    },
  };
}

export type CommentService = ReturnType<typeof createCommentService>;
