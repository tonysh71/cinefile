import type { SupabaseClient } from "@supabase/supabase-js";

/** FR41 — 팔로우는 (팔로우하는 쪽, 팔로우받는 쪽) 한 쌍이다. 방향이 있어 반대 방향은 별개의 행이다. */
export function createFollowRepository(client: SupabaseClient) {
  return {
    /** FR46 — 타임라인이 읽을 "내가 팔로우한 회원들". */
    async followeeIds(followerId: string): Promise<string[]> {
      const { data, error } = await client
        .from("follows")
        .select("followee_id")
        .eq("follower_id", followerId);

      if (error) throw new Error(error.message);
      return (data as { followee_id: string }[]).map((row) => row.followee_id);
    },

    async isFollowing(followerId: string, followeeId: string): Promise<boolean> {
      const { count, error } = await client
        .from("follows")
        .select("followee_id", { count: "exact", head: true })
        .eq("follower_id", followerId)
        .eq("followee_id", followeeId);

      if (error) throw new Error(error.message);
      return (count ?? 0) > 0;
    },

    /** FR45 — 프로필의 팔로워·팔로잉 수. 행을 내리지 않고 개수만 센다. */
    async counts(memberId: string): Promise<{ followers: number; following: number }> {
      const followers = await client
        .from("follows")
        .select("follower_id", { count: "exact", head: true })
        .eq("followee_id", memberId);

      if (followers.error) throw new Error(followers.error.message);

      const following = await client
        .from("follows")
        .select("followee_id", { count: "exact", head: true })
        .eq("follower_id", memberId);

      if (following.error) throw new Error(following.error.message);

      return { followers: followers.count ?? 0, following: following.count ?? 0 };
    },

    async follow(followerId: string, followeeId: string): Promise<void> {
      const { error } = await client
        .from("follows")
        .insert({ follower_id: followerId, followee_id: followeeId });

      // 이미 팔로우한 회원을 다시 팔로우하는 것은 실패가 아니라 "그대로 둔다"로 본다
      // (보고싶어요 담기와 같은 판단).
      if (error && error.code !== "23505") throw new Error(error.message);
    },

    async unfollow(followerId: string, followeeId: string): Promise<void> {
      const { error } = await client
        .from("follows")
        .delete()
        .eq("follower_id", followerId)
        .eq("followee_id", followeeId);

      if (error) throw new Error(error.message);
    },
  };
}

export type FollowRepository = ReturnType<typeof createFollowRepository>;
