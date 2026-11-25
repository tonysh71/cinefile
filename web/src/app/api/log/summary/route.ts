import type { NextRequest } from "next/server";
import { getCurrentMemberId } from "@/server/shared/supabase";
import { buildViewingRecordService } from "@/server/archive/build-service";
import { ViewingRecordError } from "@/server/archive/viewing-record.service";

/** FR39 — 연도별 관람 편수. 극장 TOP5·포맷·장르 비율은 해당 데이터가 생기는 슬라이스에서 추가한다. */
export async function GET(request: NextRequest) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  const year = Number(request.nextUrl.searchParams.get("year"));

  try {
    const service = await buildViewingRecordService();
    return Response.json({ year, count: await service.countByYear(memberId, year) });
  } catch (error) {
    if (error instanceof ViewingRecordError) {
      return Response.json({ error: error.message, code: error.code }, { status: 400 });
    }
    console.error("GET /api/log/summary", error);
    return Response.json({ error: "통계를 불러오지 못했습니다." }, { status: 500 });
  }
}
