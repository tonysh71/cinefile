import type { NextRequest } from "next/server";
import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createMovieRepository } from "@/server/catalog/movie.repository";
import { createMovieService } from "@/server/catalog/movie.service";
import { createWatchlistRepository } from "@/server/archive/watchlist.repository";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const service = createMovieService(createMovieRepository(supabase));

  try {
    const { movies, source } = await service.search(request.nextUrl.searchParams.get("q"));

    const memberId = await getCurrentMemberId();
    const inWatchlist = memberId
      ? [...(await createWatchlistRepository(supabase).movieIdsInList(memberId))]
      : [];

    return Response.json({ movies, source, inWatchlist });
  } catch (error) {
    console.error("GET /api/movies", error);
    return Response.json({ error: "영화를 불러오지 못했습니다." }, { status: 500 });
  }
}
