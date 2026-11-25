import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createWatchlistRepository } from "@/server/archive/watchlist.repository";

export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const repository = createWatchlistRepository(await createSupabaseServerClient());
    return Response.json({ entries: await repository.listMine() });
  } catch (error) {
    console.error("GET /api/watchlist", error);
    return Response.json({ error: "보고싶어요를 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let movieId: unknown;
  try {
    ({ movieId } = (await request.json()) as Record<string, unknown>);
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  if (typeof movieId !== "string" || movieId.length === 0) {
    return Response.json({ error: "영화를 선택해 주세요." }, { status: 400 });
  }

  try {
    const repository = createWatchlistRepository(await createSupabaseServerClient());
    await repository.add(memberId, movieId);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/watchlist", error);
    return Response.json({ error: "보고싶어요에 담지 못했습니다." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let movieId: unknown;
  try {
    ({ movieId } = (await request.json()) as Record<string, unknown>);
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  if (typeof movieId !== "string" || movieId.length === 0) {
    return Response.json({ error: "영화를 선택해 주세요." }, { status: 400 });
  }

  try {
    const repository = createWatchlistRepository(await createSupabaseServerClient());
    await repository.remove(memberId, movieId);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/watchlist", error);
    return Response.json({ error: "보고싶어요에서 빼지 못했습니다." }, { status: 500 });
  }
}
