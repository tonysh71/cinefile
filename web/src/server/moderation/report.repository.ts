import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportReason, ReportTargetType } from "@/shared/domain";

export function createReportRepository(client: SupabaseClient) {
  return {
    /**
     * 신고 대상이 실제로 있는지. RLS 가 남의 리뷰·댓글 조회를 막아
     * 있는지 여부만 돌려주는 함수를 거친다 (0015).
     */
    async targetExists(targetType: ReportTargetType, targetId: string): Promise<boolean> {
      const { data, error } = await client.rpc("report_target_exists", {
        p_target_type: targetType,
        p_target_id: targetId,
      });

      if (error) throw new Error(error.message);
      return data === true;
    },

    /** FR71 — 신고 한 건. 같은 사람이 같은 글을 또 신고하면 unique 제약에 걸린다. */
    async insert(input: {
      reporterId: string;
      targetType: ReportTargetType;
      targetId: string;
      reason: ReportReason;
    }): Promise<{ duplicated: boolean }> {
      const { error } = await client.from("reports").insert({
        reporter_id: input.reporterId,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
      });

      // 23505 = unique_violation. 이미 신고한 글이라는 뜻이라 오류로 다루지 않는다.
      if (error?.code === "23505") return { duplicated: true };
      if (error) throw new Error(error.message);
      return { duplicated: false };
    },

    /**
     * FR72 — 신고가 기준만큼 쌓였으면 임시 숨김으로 바꾸고 true 를 돌려준다.
     * 실제로 몇 건인지 세는 일은 DB 가 한다 (0015). 호출자가 시킨다고 숨지 않는다.
     */
    async hideIfEnoughReports(
      targetType: ReportTargetType,
      targetId: string,
      threshold: number,
    ): Promise<boolean> {
      const { data, error } = await client.rpc("hide_if_enough_reports", {
        p_target_type: targetType,
        p_target_id: targetId,
        p_threshold: threshold,
      });

      if (error) throw new Error(error.message);
      return data === true;
    },
  };
}

export type ReportRepository = ReturnType<typeof createReportRepository>;
