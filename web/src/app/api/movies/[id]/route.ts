import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createMovieRepository } from "@/server/catalog/movie.repository";
import { createWatchlistRepository } from "@/server/archive/watchlist.repository";

type Context = { params: Promise<{ id: string }> };

/** 영화 상세. 로그인했으면 그 영화를 보고싶어요에 담았는지도 함께 알려준다. */
export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();
    const movie = await createMovieRepository(supabase).findById(id);

    if (!movie) {
      return Response.json({ error: "영화를 찾을 수 없습니다." }, { status: 404 });
    }

    const memberId = await getCurrentMemberId();
    const inWatchlist = memberId
      ? (await createWatchlistRepository(supabase).findByMovie(memberId, id)) !== null
      : false;

    return Response.json({ movie, inWatchlist });
  } catch (error) {
    console.error("GET /api/movies/[id]", error);
    return Response.json({ error: "영화를 불러오지 못했습니다." }, { status: 500 });
  }
}
