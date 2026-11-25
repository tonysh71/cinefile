import type { NextRequest } from "next/server";
import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createStatsRepository } from "@/server/archive/stats.repository";
import { createStatsService } from "@/server/archive/stats.service";

export async function GET(request: NextRequest) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  const year = Number(request.nextUrl.searchParams.get("year"));
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    return Response.json({ error: "조회할 연도가 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const service = createStatsService(createStatsRepository(await createSupabaseServerClient()));
    return Response.json({ stats: await service.forYear(memberId, year) });
  } catch (error) {
    console.error("GET /api/stats", error);
    return Response.json({ error: "통계를 불러오지 못했습니다." }, { status: 500 });
  }
}
