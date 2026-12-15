import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createReportService, ReportError } from "@/server/moderation/report.service";

/** FR71·72 — 신고 접수. 신고는 회원만 할 수 있다. */
export async function POST(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const service = createReportService(await createSupabaseServerClient());
    const result = await service.submit(
      memberId,
      body.targetType,
      body.targetId,
      body.reason,
    );
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ReportError) {
      // 지워진 글을 신고하려 한 것은 요청이 잘못된 것이 아니라 대상이 없는 것이다.
      const status = error.code === "NOT_FOUND" ? 404 : 400;
      return Response.json({ error: error.message, code: error.code }, { status });
    }
    console.error("POST /api/reports", error);
    return Response.json({ error: "신고를 접수하지 못했습니다." }, { status: 500 });
  }
}
