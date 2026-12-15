import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createMovieRepository } from "@/server/catalog/movie.repository";
import { createWatchlistRepository } from "@/server/archive/watchlist.repository";
import { createReviewRepository } from "@/server/community/review.repository";

type Context = { params: Promise<{ id: string }> };

const REVIEW_LIMIT = 20;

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

    // FR24 — 평균 별점은 비공개 기록까지 포함해야 하므로 집계 함수로 읽는다.
    const { data: statsRows } = await supabase.rpc("movie_rating_stats", { p_movie_id: id });
    const row = Array.isArray(statsRows) ? statsRows[0] : statsRows;
    const ratingStats = {
      average: row?.average !== null && row?.average !== undefined ? Number(row.average) : null,
      count: Number(row?.count ?? 0),
    };

    // FR24 — 공개 리뷰 목록
    const reviewRepository = createReviewRepository(supabase);
    const reviews = await reviewRepository.publicForMovie(id, REVIEW_LIMIT);
    const likes = await reviewRepository.likesFor(
      reviews.map((review) => review.id),
      memberId,
    );
    for (const review of reviews) {
      const like = likes.get(review.id);
      review.likeCount = like?.count ?? 0;
      review.likedByMe = like?.liked ?? false;
      // FR71 — 본인 리뷰에는 신고 버튼을 붙이지 않는다.
      review.mine = memberId !== null && review.authorId === memberId;
    }

    return Response.json({ movie, inWatchlist, ratingStats, reviews });
  } catch (error) {
    console.error("GET /api/movies/[id]", error);
    return Response.json({ error: "영화를 불러오지 못했습니다." }, { status: 500 });
  }
}
