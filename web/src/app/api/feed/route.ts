import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createFeedRepository } from "@/server/recommendation/feed.repository";
import { createFeedService } from "@/server/recommendation/feed.service";

/** FR52 — 추천 점수 상위 20편 */
export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = createFeedService(createFeedRepository(await createSupabaseServerClient()));
    return Response.json({ entries: await service.forMember(memberId) });
  } catch (error) {
    console.error("GET /api/feed", error);
    return Response.json({ error: "피드를 불러오지 못했습니다." }, { status: 500 });
  }
}
