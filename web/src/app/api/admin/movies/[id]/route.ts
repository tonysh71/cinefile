import { createSupabaseServerClient, isCurrentMemberAdmin } from "@/server/shared/supabase";
import {
  CorrectionError,
  createMovieCorrectionService,
} from "@/server/catalog/movie-correction.service";

interface Context {
  params: Promise<{ id: string }>;
}

/** FR25 — 영화 정보 정정. 관리자만. */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await isCurrentMemberAdmin())) {
    // 관리자 화면이 있다는 것 자체를 알리지 않는다.
    return new Response("Not Found", { status: 404 });
  }

  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const service = createMovieCorrectionService(await createSupabaseServerClient());
    return Response.json({ movie: await service.correct(id, body) });
  } catch (error) {
    if (error instanceof CorrectionError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOT_FOUND" ? 404 : 400 },
      );
    }
    console.error("PATCH /api/admin/movies/[id]", error);
    return Response.json({ error: "영화 정보를 고치지 못했습니다." }, { status: 500 });
  }
}
