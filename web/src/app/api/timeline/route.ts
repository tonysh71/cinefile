import { getCurrentMemberId } from "@/server/shared/supabase";
import { createSocialServiceForRequest } from "@/server/community/social.factory";

/** FR46 — 타임라인. "회원은 ~ 볼 수 있다"이므로 로그인을 요구한다. */
export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = await createSocialServiceForRequest();
    return Response.json(await service.timeline(memberId));
  } catch (error) {
    console.error("GET /api/timeline", error);
    return Response.json({ error: "타임라인을 불러오지 못했습니다." }, { status: 500 });
  }
}
