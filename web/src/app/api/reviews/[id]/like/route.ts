import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createReviewRepository } from "@/server/community/review.repository";

type Context = { params: Promise<{ id: string }> };

/** FR42 — 공개 리뷰에 좋아요. 누르고(POST) 취소한다(DELETE). */
export async function POST(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    await createReviewRepository(await createSupabaseServerClient()).like(id, memberId);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reviews/[id]/like", error);
    return Response.json({ error: "좋아요에 실패했습니다." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    await createReviewRepository(await createSupabaseServerClient()).unlike(id, memberId);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/reviews/[id]/like", error);
    return Response.json({ error: "좋아요 취소에 실패했습니다." }, { status: 500 });
  }
}
