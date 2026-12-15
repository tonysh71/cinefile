import type { SupabaseClient } from "@supabase/supabase-js";
import type { MySummary } from "@/shared/domain";
import { Policy } from "@/server/shared/policy";
import { createMemberRepository } from "./member.repository";

export type MeErrorCode = "NOT_FOUND" | "INVALID_NICKNAME" | "BIO_TOO_LONG";

export class MeError extends Error {
  constructor(
    readonly code: MeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MeError";
  }
}

/** 요구사항에 소개글 길이 수치가 없다. 화면이 감당할 만한 선에서 서버가 막는다. */
const BIO_MAX_LENGTH = 200;

export function createMeService(client: SupabaseClient) {
  const members = createMemberRepository(client);

  const countOnly = { count: "exact" as const, head: true };

  function unwrap({ count, error }: { count: number | null; error: { message: string } | null }) {
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  return {
    /**
     * 마이페이지가 모아 보여주는 값들.
     * 화면이 숫자 하나마다 따로 부르지 않도록 한 번에 읽는다.
     */
    async summary(memberId: string, year: number): Promise<MySummary> {
      const member = await members.findById(memberId);
      if (!member) {
        throw new MeError("NOT_FOUND", "회원 정보를 찾을 수 없습니다.");
      }

      // "내 것" 조회는 RLS 에만 기대지 않고 member_id 를 명시적으로 건다.
      const [
        watchedThisYear,
        watchlistCount,
        followerCount,
        followingCount,
        unreadNotificationCount,
      ] = await Promise.all([
        client
          .from("viewing_records")
          .select("id", countOnly)
          .eq("member_id", memberId)
          .gte("watched_on", `${year}-01-01`)
          .lt("watched_on", `${year + 1}-01-01`)
          .then(unwrap),
        client
          .from("watchlist")
          .select("id", countOnly)
          .eq("member_id", memberId)
          .eq("state", "want_to_watch")
          .then(unwrap),
        client.from("follows").select("follower_id", countOnly).eq("followee_id", memberId).then(unwrap),
        client.from("follows").select("followee_id", countOnly).eq("follower_id", memberId).then(unwrap),
        // FR74 — 안 읽은 알림 수. 이 파일의 다른 숫자들과 같은 방식으로 센다.
        client
          .from("notifications")
          .select("id", countOnly)
          .eq("member_id", memberId)
          .is("read_at", null)
          .then(unwrap),
      ]);

      return {
        id: member.id,
        nickname: member.nickname,
        bio: member.bio,
        year,
        watchedThisYear,
        watchlistCount,
        followerCount,
        followingCount,
        unreadNotificationCount,
      };
    },

    /** FR14 — 닉네임·소개글 수정 */
    async updateProfile(memberId: string, rawNickname: unknown, rawBio: unknown): Promise<void> {
      const nickname = typeof rawNickname === "string" ? rawNickname.trim() : "";
      if (
        nickname.length < Policy.nicknameMinLength ||
        nickname.length > Policy.nicknameMaxLength
      ) {
        throw new MeError(
          "INVALID_NICKNAME",
          `닉네임은 ${Policy.nicknameMaxLength}자 이내로 입력해 주세요.`,
        );
      }

      const bioText = typeof rawBio === "string" ? rawBio.trim() : "";
      if (bioText.length > BIO_MAX_LENGTH) {
        throw new MeError("BIO_TOO_LONG", `소개글은 ${BIO_MAX_LENGTH}자 이내로 입력해 주세요.`);
      }

      await members.updateProfile(memberId, nickname, bioText.length > 0 ? bioText : null);
    },

    /** FR15 — 탈퇴 */
    async withdraw(memberId: string): Promise<void> {
      await members.withdraw(memberId);
    },
  };
}
