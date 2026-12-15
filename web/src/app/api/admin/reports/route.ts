import { createSupabaseServerClient, isCurrentMemberAdmin } from "@/server/shared/supabase";
import { createAdminService } from "@/server/moderation/admin.service";

/** FR73 — 신고 목록. 관리자만. */
export async function GET() {
  if (!(await isCurrentMemberAdmin())) {
    // 관리자 화면이 있다는 것 자체를 알리지 않는다.
    return new Response("Not Found", { status: 404 });
  }

  try {
    const service = createAdminService(await createSupabaseServerClient());
    return Response.json({ targets: await service.reportTargets() });
  } catch (error) {
    console.error("GET /api/admin/reports", error);
    return Response.json({ error: "신고 목록을 불러오지 못했습니다." }, { status: 500 });
  }
}
