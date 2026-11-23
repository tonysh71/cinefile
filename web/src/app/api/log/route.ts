import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createViewingRecordRepository } from "@/server/archive/viewing-record.repository";
import {
  createViewingRecordService,
  ViewingRecordError,
} from "@/server/archive/viewing-record.service";

async function buildService() {
  const supabase = await createSupabaseServerClient();
  return createViewingRecordService(createViewingRecordRepository(supabase));
}

export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = await buildService();
    return Response.json({ records: await service.listMine() });
  } catch (error) {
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

  const { movieId, rating, watchedOn, screeningFormat, review } = (body ?? {}) as Record<
    string,
    unknown
  >;

  try {
    const service = await buildService();
    const record = await service.create(
      { movieId, rating, watchedOn, screeningFormat, review },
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
