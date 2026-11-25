import type { NextRequest } from "next/server";
import { getCurrentMemberId } from "@/server/shared/supabase";
import { buildViewingRecordService } from "@/server/archive/build-service";
import { ViewingRecordError } from "@/server/archive/viewing-record.service";

export async function GET(request: NextRequest) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  const month = request.nextUrl.searchParams.get("month");

  try {
    const service = await buildViewingRecordService();
    const records = month
      ? await service.listByMonth(memberId, month)
      : await service.listMine(memberId);
    return Response.json({ records });
  } catch (error) {
    if (error instanceof ViewingRecordError) {
      return Response.json({ error: error.message, code: error.code }, { status: 400 });
    }
    console.error("GET /api/log", error);
    return Response.json({ error: "기록을 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { movieId, rating, watchedOn, channel, review } = (body ?? {}) as Record<
    string,
    unknown
  >;

  try {
    const service = await buildViewingRecordService();
    const record = await service.create(
      { movieId, rating, watchedOn, channel, review },
      memberId,
    );
    return Response.json({ record }, { status: 201 });
  } catch (error) {
    if (error instanceof ViewingRecordError) {
      return Response.json({ error: error.message, code: error.code }, { status: 400 });
    }
    console.error("POST /api/log", error);
    return Response.json({ error: "기록을 저장하지 못했습니다." }, { status: 500 });
  }
}
