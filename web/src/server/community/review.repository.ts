import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicReview } from "@/shared/domain";

interface PublicReviewRow {
  id: string;
  body: string;
  contains_spoiler: boolean;
  viewing_records: {
    rating: number | string;
    watched_on: string;
    member_id: string;
    members: { nickname: string; account_status: string } | null;
  } | null;
}

const COLUMNS =
  "id, body, contains_spoiler, viewing_records!inner ( rating, watched_on, member_id, movie_id, members ( nickname, account_status ) )";

export function createReviewRepository(client: SupabaseClient) {
  return {
    /**
     * FR24 — 영화의 공개 리뷰 목록.
     * 어떤 리뷰가 보이는지는 RLS 가 정한다(공개 + 숨겨지지 않음, 또는 본인 것).
     * 본인 비공개 리뷰가 섞이지 않도록 여기서 공개 조건을 한 번 더 건다.
     */
    async publicForMovie(movieId: string, limit: number): Promise<PublicReview[]> {
      const { data, error } = await client
        .from("reviews")
        .select(COLUMNS)
        .eq("visibility", "public")
        .eq("moderation_state", "visible")
        .eq("viewing_records.movie_id", movieId)
        .order("watched_on", { ascending: false, referencedTable: "viewing_records" })
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data as unknown as PublicReviewRow[])
        .filter((row) => row.viewing_records !== null)
        .map((row) => {
          const record = row.viewing_records!;
          return {
            id: row.id,
            body: row.body,
            containsSpoiler: row.contains_spoiler,
            rating: Number(record.rating),
            watchedOn: record.watched_on,
            authorId: record.member_id,
            // FR15 — 탈퇴한 회원의 공개 기록은 "탈퇴한 사용자"로 보인다.
            authorNickname:
              record.members?.account_status === "withdrawn"
                ? "탈퇴한 사용자"
                : (record.members?.nickname ?? "알 수 없음"),
            likeCount: 0,
            likedByMe: false,
          };
        });
    },

    /** 좋아요 수와 내가 눌렀는지를 한 번에 읽는다. 리뷰마다 질의하지 않기 위해서다. */
    async likesFor(
      reviewIds: string[],
      memberId: string | null,
    ): Promise<Map<string, { count: number; liked: boolean }>> {
      const result = new Map<string, { count: number; liked: boolean }>();
      if (reviewIds.length === 0) return result;

      const { data, error } = await client
        .from("review_likes")
        .select("review_id, member_id")
        .in("review_id", reviewIds);

      if (error) throw new Error(error.message);

      for (const row of data as { review_id: string; member_id: string }[]) {
        const current = result.get(row.review_id) ?? { count: 0, liked: false };
        current.count += 1;
        if (memberId && row.member_id === memberId) current.liked = true;
        result.set(row.review_id, current);
      }

      return result;
    },

    async like(reviewId: string, memberId: string): Promise<void> {
      const { error } = await client
        .from("review_likes")
        .insert({ review_id: reviewId, member_id: memberId });

      // 이미 누른 것을 또 누르는 것은 실패가 아니다.
      if (error && error.code !== "23505") throw new Error(error.message);
    },

    async unlike(reviewId: string, memberId: string): Promise<void> {
      const { error } = await client
        .from("review_likes")
        .delete()
        .eq("review_id", reviewId)
        .eq("member_id", memberId);

      if (error) throw new Error(error.message);
    },
  };
}

export type ReviewRepository = ReturnType<typeof createReviewRepository>;
