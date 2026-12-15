import type { SupabaseClient } from "@supabase/supabase-js";
import {
  REPORT_RESOLUTION_LABELS,
  type AdminReportTarget,
  type ReportReason,
  type ReportResolution,
  type ReportTargetType,
} from "@/shared/domain";
import { createAdminReportRepository } from "./admin-report.repository";

export type AdminErrorCode = "FORBIDDEN" | "INVALID_RESOLUTION" | "INVALID_TARGET" | "NOT_FOUND";

export class AdminError extends Error {
  constructor(
    readonly code: AdminErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdminError";
  }
}

const RESOLUTIONS = Object.keys(REPORT_RESOLUTION_LABELS) as ReportResolution[];

export function createAdminService(client: SupabaseClient) {
  const reports = createAdminReportRepository(client);

  return {
    /**
     * FR73 — 신고 목록. 신고 한 건이 아니라 **신고당한 글 하나**가 한 줄이다.
     *
     * 같은 글에 대한 결정은 하나뿐이라 글 단위로 모은다. 오래 묵은 것부터 보여준다.
     */
    async reportTargets(): Promise<AdminReportTarget[]> {
      const pending = await reports.pending();
      if (pending.length === 0) return [];

      // 글 하나로 모으면서 사유를 겹치지 않게 쌓고, 서로 다른 신고자 수를 센다.
      const grouped = new Map<
        string,
        {
          targetType: ReportTargetType;
          targetId: string;
          reporters: Set<string>;
          reasons: ReportReason[];
          firstReportedAt: string;
        }
      >();

      for (const row of pending) {
        const key = `${row.targetType}:${row.targetId}`;
        const entry = grouped.get(key);
        if (entry) {
          entry.reporters.add(row.reporterId);
          if (!entry.reasons.includes(row.reason)) entry.reasons.push(row.reason);
        } else {
          grouped.set(key, {
            targetType: row.targetType,
            targetId: row.targetId,
            reporters: new Set([row.reporterId]),
            reasons: [row.reason],
            // pending() 이 오래된 순이라 처음 본 것이 가장 오래된 신고다.
            firstReportedAt: row.createdAt,
          });
        }
      }

      const entries = [...grouped.values()];
      const [reviewContents, commentContents] = await Promise.all([
        reports.reviewContents(
          entries.filter((e) => e.targetType === "review").map((e) => e.targetId),
        ),
        reports.commentContents(
          entries.filter((e) => e.targetType === "comment").map((e) => e.targetId),
        ),
      ]);

      return entries.flatMap((entry) => {
        const content =
          entry.targetType === "review"
            ? reviewContents.get(entry.targetId)
            : commentContents.get(entry.targetId);

        // 신고된 뒤 작성자가 지운 글이다. 처리할 것이 없으므로 목록에서 뺀다.
        if (!content) return [];

        return [
          {
            targetType: entry.targetType,
            targetId: entry.targetId,
            reportCount: entry.reporters.size,
            reasons: entry.reasons,
            firstReportedAt: entry.firstReportedAt,
            state: content.state,
            body: content.body,
            authorNickname: content.authorNickname,
          } satisfies AdminReportTarget,
        ];
      });
    },

    /** FR73 — 신고 한 건(=글 하나)의 상세. 목록과 같은 자료를 쓴다. */
    async reportTarget(
      targetType: string,
      targetId: string,
    ): Promise<AdminReportTarget> {
      const found = (await this.reportTargets()).find(
        (entry) => entry.targetType === targetType && entry.targetId === targetId,
      );
      if (!found) {
        throw new AdminError("NOT_FOUND", "처리할 신고를 찾을 수 없습니다.");
      }
      return found;
    },

    /** FR73 — 숨김 확정 또는 복구. 그 글의 미처리 신고를 모두 닫는다. */
    async resolve(
      rawTargetType: unknown,
      rawTargetId: unknown,
      rawResolution: unknown,
    ): Promise<{ closed: number }> {
      const targetType = rawTargetType as ReportTargetType;
      if (targetType !== "review" && targetType !== "comment") {
        throw new AdminError("INVALID_TARGET", "처리할 수 없는 대상입니다.");
      }

      const targetId = typeof rawTargetId === "string" ? rawTargetId : "";
      if (targetId.length === 0) {
        throw new AdminError("INVALID_TARGET", "처리할 대상이 없습니다.");
      }

      const resolution = rawResolution as ReportResolution;
      if (!RESOLUTIONS.includes(resolution)) {
        throw new AdminError("INVALID_RESOLUTION", "처리 결과를 골라 주세요.");
      }

      return { closed: await reports.resolve(targetType, targetId, resolution) };
    },
  };
}
