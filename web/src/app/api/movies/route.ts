import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createMovieRepository } from "@/server/catalog/movie.repository";
import { createMovieService } from "@/server/catalog/movie.service";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const service = createMovieService(createMovieRepository(supabase));

  try {
    const { movies, source } = await service.search(request.nextUrl.searchParams.get("q"));
    return Response.json({ movies, source });
  } catch (error) {
    console.error("GET /api/movies", error);
    return Response.json({ error: "영화를 불러오지 못했습니다." }, { status: 500 });
  }
}
