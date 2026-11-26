import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createPreferredGenreRepository } from "@/server/account/preferred-genre.repository";
import { createFeedRepository } from "@/server/recommendation/feed.repository";
import { createFeedService } from "@/server/recommendation/feed.service";
import { Policy } from "@/server/shared/policy";

/** FR12 — 선호 장르 목록과 선택 여부 */
export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const repository = createPreferredGenreRepository(await createSupabaseServerClient());
    return Response.json({ genres: await repository.optionsFor(memberId) });
  } catch (error) {
    console.error("GET /api/me/genres", error);
    return Response.json({ error: "장르를 불러오지 못했습니다." }, { status: 500 });
  }
}

/** FR12 — 선호 장르를 1개 이상 5개 이하로 저장한다. */
export async function PUT(request: Request) {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let genreIds: unknown;
  try {
    ({ genreIds } = (await request.json()) as Record<string, unknown>);
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  if (!Array.isArray(genreIds) || genreIds.some((id) => typeof id !== "string")) {
    return Response.json({ error: "장르 선택이 올바르지 않습니다." }, { status: 400 });
  }

  const unique = [...new Set(genreIds as string[])];
  if (
    unique.length < Policy.preferredGenreMin ||
    unique.length > Policy.preferredGenreMax
  ) {
    return Response.json(
      {
        error: `선호 장르는 ${Policy.preferredGenreMin}개 이상 ${Policy.preferredGenreMax}개까지 고를 수 있습니다.`,
      },
      { status: 400 },
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    await createPreferredGenreRepository(supabase).replace(memberId, unique);

    // 선호 장르가 바뀌면 점수가 달라진다 (FR54). 바로 다시 계산한다.
    await createFeedService(createFeedRepository(supabase)).recalculate(memberId, new Date());

    return Response.json({ ok: true });
  } catch (error) {
    console.error("PUT /api/me/genres", error);
    return Response.json({ error: "선호 장르를 저장하지 못했습니다." }, { status: 500 });
  }
}
