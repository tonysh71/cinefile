import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ModerationState,
  ReportReason,
  ReportResolution,
  ReportTargetType,
} from "@/shared/domain";

export interface PendingReportRow {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  reporterId: string;
  createdAt: string;
}

export interface ReportedContent {
  body: string;
  authorNickname: string;
  state: ModerationState;
}

export function createAdminReportRepository(client: SupabaseClient) {
  return {
    /**
     * FR73 — 아직 처리하지 않은 신고 전부.
     *
     * 관리자만 읽힌다. 권한은 0016 의 reports_select_admin 정책이 본다 —
     * 이 코드가 아니라 DB 가 막는다.
     */
    async pending(): Promise<PendingReportRow[]> {
      const { data, error } = await client
        .from("reports")
        .select("target_type, target_id, reason, reporter_id, created_at")
        .is("resolution", null)
        .order("created_at", { ascending: true });

      if (error) throw new Error(error.message);

      return (
        data as {
          target_type: ReportTargetType;
          target_id: string;
          reason: ReportReason;
          reporter_id: string;
          created_at: string;
        }[]
      ).map((row) => ({
        targetType: row.target_type,
        targetId: row.target_id,
        reason: row.reason,
        reporterId: row.reporter_id,
        createdAt: row.created_at,
      }));
    },

    /** 신고당한 리뷰들의 내용. 관리자 정책(0016)으로 숨겨진 것도 읽힌다. */
    async reviewContents(ids: string[]): Promise<Map<string, ReportedContent>> {
      if (ids.length === 0) return new Map();

      const { data, error } = await client
        .from("reviews")
        .select("id, body, moderation_state, viewing_records ( members ( nickname ) )")
        .in("id", ids);

      if (error) throw new Error(error.message);

      const result = new Map<string, ReportedContent>();
      for (const row of data as unknown as {
        id: string;
        body: string;
        moderation_state: ModerationState;
        viewing_records: { members: { nickname: string } | null } | null;
      }[]) {
        result.set(row.id, {
          body: row.body,
          authorNickname: row.viewing_records?.members?.nickname ?? "알 수 없음",
          state: row.moderation_state,
        });
      }
      return result;
    },

    /** 신고당한 댓글들의 내용. */
    async commentContents(ids: string[]): Promise<Map<string, ReportedContent>> {
      if (ids.length === 0) return new Map();

      const { data, error } = await client
        .from("review_comments")
        .select("id, body, moderation_state, members ( nickname )")
        .in("id", ids);

      if (error) throw new Error(error.message);

      const result = new Map<string, ReportedContent>();
      for (const row of data as unknown as {
        id: string;
        body: string;
        moderation_state: ModerationState;
        members: { nickname: string } | null;
      }[]) {
        result.set(row.id, {
          body: row.body,
          authorNickname: row.members?.nickname ?? "알 수 없음",
          state: row.moderation_state,
        });
      }
      return result;
    },

    /**
     * FR73 — 숨김 확정 또는 복구. 그 글의 미처리 신고를 모두 함께 닫고 닫은 수를 돌려준다.
     *
     * moderation_state 는 아무에게도 열려 있지 않다(0016). 관리자도 이 함수를 거치고,
     * 함수가 스스로 is_admin() 을 확인한다 — 이 코드의 검사가 틀려도 DB 가 막는다.
     */
    async resolve(
      targetType: ReportTargetType,
      targetId: string,
      resolution: ReportResolution,
    ): Promise<number> {
      const { data, error } = await client.rpc("resolve_report_target", {
        p_target_type: targetType,
        p_target_id: targetId,
        p_resolution: resolution,
      });

      if (error) throw new Error(error.message);
      return Number(data ?? 0);
    },
  };
}

export type AdminReportRepository = ReturnType<typeof createAdminReportRepository>;
