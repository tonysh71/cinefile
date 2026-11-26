import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createMeService, MeError } from "@/server/account/me.service";

function toResponse(error: unknown, fallback: string) {
  if (error instanceof MeError) {
    const status = error.code === "NOT_FOUND" ? 404 : 400;
    return Response.json({ error: error.message, code: error.code }, { status });
  }
  console.error(fallback, error);
  return Response.json({ error: fallback }, { status: 500 });
}

/** 마이페이지 요약 */
export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = createMeService(await createSupabaseServerClient());
    const summary = await service.summary(memberId, new Date().getFullYear());
    return Response.json({ summary });
  } catch (error) {
    return toResponse(error, "내 정보를 불러오지 못했습니다.");
  }
}

/** FR14 — 닉네임·소개글 수정 */
export async function PATCH(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const service = createMeService(await createSupabaseServerClient());
    await service.updateProfile(memberId, body.nickname, body.bio);
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error, "프로필을 저장하지 못했습니다.");
  }
}
