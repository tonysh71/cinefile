import { getCurrentMemberId } from "@/server/shared/supabase";
import { createSocialServiceForRequest } from "@/server/community/social.factory";
import { SocialError } from "@/server/community/social.service";

type Context = { params: Promise<{ id: string }> };

function toResponse(error: unknown, fallback: string, where: string): Response {
  if (error instanceof SocialError) {
    return Response.json(
      { error: error.message },
      { status: error.code === "MEMBER_NOT_FOUND" ? 404 : 400 },
    );
  }
  console.error(where, error);
  return Response.json({ error: fallback }, { status: 500 });
}

/** FR41 — 팔로우. 비회원은 할 수 없다. */
export async function POST(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const service = await createSocialServiceForRequest();
    await service.follow(memberId, id);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return toResponse(error, "팔로우에 실패했습니다.", "POST /api/members/[id]/follow");
  }
}

/** FR41 — 팔로우 취소. */
export async function DELETE(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const service = await createSocialServiceForRequest();
    await service.unfollow(memberId, id);
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error, "팔로우 취소에 실패했습니다.", "DELETE /api/members/[id]/follow");
  }
}
