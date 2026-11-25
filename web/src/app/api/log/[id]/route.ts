import { getCurrentMemberId } from "@/server/shared/supabase";
import { buildViewingRecordService } from "@/server/archive/build-service";
import { ViewingRecordError } from "@/server/archive/viewing-record.service";

type Context = { params: Promise<{ id: string }> };

function toResponse(error: unknown, fallback: string) {
  if (error instanceof ViewingRecordError) {
    const status = error.code === "NOT_FOUND" ? 404 : 400;
    return Response.json({ error: error.message, code: error.code }, { status });
  }
  console.error(fallback, error);
  return Response.json({ error: fallback }, { status: 500 });
}

export async function GET(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const service = await buildViewingRecordService();
    return Response.json({ record: await service.findMine(id, memberId) });
  } catch (error) {
    return toResponse(error, "기록을 불러오지 못했습니다.");
  }
}

export async function PATCH(request: Request, { params }: Context) {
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

  const { rating, watchedOn, channel, review } = (body ?? {}) as Record<string, unknown>;

  try {
    const { id } = await params;
    const service = await buildViewingRecordService();
    await service.update(id, { rating, watchedOn, channel, review }, memberId);
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error, "기록을 수정하지 못했습니다.");
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const service = await buildViewingRecordService();
    await service.remove(id, memberId);
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error, "기록을 삭제하지 못했습니다.");
  }
}
