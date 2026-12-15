import type { SupabaseClient } from "@supabase/supabase-js";
import { REPORT_REASONS, type ReportReason, type ReportTargetType } from "@/shared/domain";
import { Policy } from "@/server/shared/policy";
import { createReportRepository } from "./report.repository";

export type ReportErrorCode = "INVALID_TARGET" | "INVALID_REASON" | "NOT_FOUND";

export class ReportError extends Error {
  constructor(
    readonly code: ReportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ReportError";
  }
}

/** 지금 신고할 수 있는 대상. 사진(FR34)은 화면이 생기면 더한다. */
const REPORTABLE: ReportTargetType[] = ["review", "comment"];

export interface ReportResult {
  /** 이미 신고한 글이면 true. 두 번 눌러도 오류로 보지 않는다. */
  duplicated: boolean;
  /** FR72 — 이 신고로 임시 숨김이 걸렸으면 true. */
  hidden: boolean;
}

export function createReportService(client: SupabaseClient) {
  const reports = createReportRepository(client);

  return {
    /**
     * FR71 — 사유와 함께 신고한다.
     * FR72 — 서로 다른 회원 3건이 쌓이면 관리자 검토 전까지 임시로 숨긴다.
     */
    async submit(
      reporterId: string,
      rawTargetType: unknown,
      rawTargetId: unknown,
      rawReason: unknown,
    ): Promise<ReportResult> {
      const targetType = rawTargetType as ReportTargetType;
      if (!REPORTABLE.includes(targetType)) {
        throw new ReportError("INVALID_TARGET", "신고할 수 없는 대상입니다.");
      }

      const targetId = typeof rawTargetId === "string" ? rawTargetId : "";
      if (targetId.length === 0) {
        throw new ReportError("INVALID_TARGET", "신고할 대상이 없습니다.");
      }

      const reason = rawReason as ReportReason;
      if (!REPORT_REASONS.includes(reason)) {
        throw new ReportError("INVALID_REASON", "신고 사유를 골라 주세요.");
      }

      if (!(await reports.targetExists(targetType, targetId))) {
        throw new ReportError("NOT_FOUND", "이미 지워진 글입니다.");
      }

      const { duplicated } = await reports.insert({
        reporterId,
        targetType,
        targetId,
        reason,
      });

      // 이미 신고한 글이면 숫자가 늘지 않았으니 다시 세어 볼 필요가 없다.
      if (duplicated) return { duplicated: true, hidden: false };

      const hidden = await reports.hideIfEnoughReports(
        targetType,
        targetId,
        Policy.autoHideReportThreshold,
      );

      return { duplicated: false, hidden };
    },
  };
}
