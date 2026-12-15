import { createSupabaseServerClient, isCurrentMemberAdmin } from "@/server/shared/supabase";
import { AdminError, createAdminService } from "@/server/moderation/admin.service";

/**
 * FR73 — 숨김 확정 또는 복구.
 *
 * 여기의 관리자 검사는 첫 번째 문일 뿐이다. 실제로 상태를 바꾸는 DB 함수가
 * 스스로 is_admin() 을 다시 확인하므로(0016), 이 검사가 틀려도 통과하지 못한다.
 */
export async function POST(request: Request) {
  if (!(await isCurrentMemberAdmin())) {
    return new Response("Not Found", { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const service = createAdminService(await createSupabaseServerClient());
    const result = await service.resolve(body.targetType, body.targetId, body.resolution);
    return Response.json(result);
  } catch (error) {
    if (error instanceof AdminError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOT_FOUND" ? 404 : 400 },
      );
    }
    console.error("POST /api/admin/reports/resolve", error);
    return Response.json({ error: "신고를 처리하지 못했습니다." }, { status: 500 });
  }
}
