import type { SupabaseClient } from "@supabase/supabase-js";
import type { MemberId, ReviewComment } from "@/shared/domain";

interface CommentRow {
  id: string;
  review_id: string;
  body: string;
  member_id: string;
  created_at: string;
  updated_at: string | null;
  members: { nickname: string; account_status: string } | null;
}

const COLUMNS =
  "id, review_id, body, member_id, created_at, updated_at, members ( nickname, account_status )";

/** RLS 가 insert·update 를 막으면 PostgREST 가 돌려주는 코드. */
const RLS_DENIED = "42501";

function toComment(row: CommentRow, memberId: MemberId | null): ReviewComment {
  return {
    id: row.id,
    reviewId: row.review_id,
    body: row.body,
    authorId: row.member_id,
    // FR15 — 탈퇴한 회원이 쓴 댓글은 "탈퇴한 사용자"로 보인다.
    authorNickname:
      row.members?.account_status === "withdrawn"
        ? "탈퇴한 사용자"
        : (row.members?.nickname ?? "알 수 없음"),
    createdAt: row.created_at,
    editedAt: row.updated_at,
    mine: memberId !== null && row.member_id === memberId,
  };
}

export function createCommentRepository(client: SupabaseClient) {
  return {
    /**
     * FR42 — 한 리뷰의 댓글을 쓴 순서대로.
     * 어떤 댓글이 보이는지는 RLS 가 정하지만(공개 리뷰의 것 또는 본인 것),
     * 숨겨진 댓글이 본인에게만 섞여 보이지 않도록 노출 상태를 여기서 한 번 더 건다.
     */
    async listForReview(
      reviewId: string,
      memberId: MemberId | null,
      limit: number,
    ): Promise<ReviewComment[]> {
      const { data, error } = await client
        .from("review_comments")
        .select(COLUMNS)
        .eq("review_id", reviewId)
        .eq("moderation_state", "visible")
        .order("created_at", { ascending: true })
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data as unknown as CommentRow[]).map((row) => toComment(row, memberId));
    },

    /**
     * FR42 — 댓글 작성. 공개 리뷰가 아니면 RLS 가 막고 null 을 돌려준다.
     * 리뷰가 없는 것과 비공개인 것을 구분하지 않는다(없는 리뷰의 존재를 알려주지 않기 위해).
     */
    async insert(
      reviewId: string,
      memberId: MemberId,
      body: string,
    ): Promise<ReviewComment | null> {
      const { data, error } = await client
        .from("review_comments")
        .insert({ review_id: reviewId, member_id: memberId, body })
        .select(COLUMNS)
        .maybeSingle();

      if (error) {
        if (error.code === RLS_DENIED) return null;
        throw new Error(error.message);
      }
      if (!data) return null;

      return toComment(data as unknown as CommentRow, memberId);
    },

    /**
     * FR43 — 본인 댓글 수정. 없거나 남의 것이면 null.
     *
     * RLS 는 공개 리뷰 열람을 위해 넓어져 있어 "내 것"의 정의가 아니다.
     * member_id 를 쿼리에 직접 걸어야 남의 댓글이 수정되지 않는다.
     */
    async updateOwn(
      id: string,
      memberId: MemberId,
      body: string,
    ): Promise<ReviewComment | null> {
      const { data, error } = await client
        .from("review_comments")
        .update({ body, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("member_id", memberId)
        .select(COLUMNS)
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) return null;

      return toComment(data as unknown as CommentRow, memberId);
    },

    /** FR43 — 본인 댓글 삭제. 지운 것이 없으면 false (없거나 남의 것). */
    async deleteOwn(id: string, memberId: MemberId): Promise<boolean> {
      const { data, error } = await client
        .from("review_comments")
        .delete()
        .eq("id", id)
        .eq("member_id", memberId)
        .select("id");

      if (error) throw new Error(error.message);

      return (data ?? []).length > 0;
    },
  };
}

export type CommentRepository = ReturnType<typeof createCommentRepository>;
