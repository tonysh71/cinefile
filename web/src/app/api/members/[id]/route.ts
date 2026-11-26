import { getCurrentMemberId } from "@/server/shared/supabase";
import { createSocialServiceForRequest } from "@/server/community/social.factory";
import { SocialError } from "@/server/community/social.service";

type Context = { params: Promise<{ id: string }> };

/**
 * FR45 — 회원 프로필. 공개된 관람 기록·리뷰만 돌려준다.
 * 비회원도 볼 수 있어 로그인을 요구하지 않는다.
 */
export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const viewerId = await getCurrentMemberId();
    const service = await createSocialServiceForRequest();
    const view = await service.profile(id, viewerId);

    return Response.json(view);
  } catch (error) {
    if (error instanceof SocialError) {
      return Response.json(
        { error: error.message },
        { status: error.code === "MEMBER_NOT_FOUND" ? 404 : 400 },
      );
    }
    console.error("GET /api/members/[id]", error);
    return Response.json({ error: "프로필을 불러오지 못했습니다." }, { status: 500 });
  }
}
