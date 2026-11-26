import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountStatus, Member } from "@/shared/domain";

/** 소개글(FR14)은 프로필 화면에서만 쓰여 `Member` 에 넣지 않고 여기서 함께 돌려준다. */
export interface MemberDetail extends Member {
  bio: string | null;
}

interface MemberRow {
  id: string;
  nickname: string;
  bio: string | null;
  account_status: AccountStatus;
}

const COLUMNS = "id, nickname, bio, account_status";

export function createMemberRepository(client: SupabaseClient) {
  return {
    /**
     * 회원 한 명. 닉네임은 공개 리뷰 작성자를 보여주기 위해 누구나 읽을 수 있다(0009).
     * 탈퇴한 회원도 행이 남아 있으므로(FR15) 여기서 걸러내지 않고 상태를 그대로 올려 보낸다.
     */
    async findById(id: string): Promise<MemberDetail | null> {
      const { data, error } = await client
        .from("members")
        .select(COLUMNS)
        .eq("id", id)
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) return null;

      const row = data as MemberRow;
      return {
        id: row.id,
        nickname: row.nickname,
        accountStatus: row.account_status,
        bio: row.bio,
      };
    },
  };
}

export type MemberRepository = ReturnType<typeof createMemberRepository>;
