import { Policy } from "@/server/shared/policy";
import type { FeedEntry } from "@/shared/domain";
import type { FeedRepository } from "./feed.repository";
import { followedRatingScore, genreMatchScore, recencyScore, totalScore } from "./scoring";

/** 계산한 점수를 이 시간 동안은 다시 쓰지 않는다. FR56 의 Cron 이 붙으면 이 값은 의미가 없어진다. */
const FRESH_FOR_MS = 60 * 60 * 1000;

export function createFeedService(repository: FeedRepository) {
  /** FR51~55 — 후보 영화마다 점수를 매겨 저장한다. */
  async function recalculate(memberId: string, now: Date): Promise<void> {
    const [movies, genresByMovie, watched, preferred, ratingInputs, genreCounts] =
      await Promise.all([
        repository.allMovies(),
        repository.movieGenres(),
        repository.watchedMovieIds(memberId),
        repository.preferredGenreIds(memberId),
        repository.ratingInputs(),
        repository.myGenreCounts(),
      ]);

    const ratingByMovie = new Map(ratingInputs.map((input) => [input.movieId, input]));
    const totalWatchedGenreCount = [...genreCounts.values()].reduce((a, b) => a + b, 0);

    const scores = movies
      // FR52 — 이미 관람 기록을 남긴 영화는 후보가 아니다.
      .filter((movie) => !watched.has(movie.id))
      .map((movie) => {
        const rating = ratingByMovie.get(movie.id);
        return {
          movieId: movie.id,
          score: totalScore({
            followedRating: followedRatingScore(
              rating?.followedAverage ?? null,
              rating?.overallAverage ?? null,
            ),
            genreMatch: genreMatchScore(
              genresByMovie.get(movie.id) ?? [],
              preferred,
              genreCounts,
              totalWatchedGenreCount,
            ),
            recency: recencyScore(movie.releaseDate, now),
          }),
        };
      });

    await repository.replaceScores(memberId, scores);
  }

  return {
    /**
     * FR52 — 추천 점수 상위 20편.
     *
     * 점수가 없거나 오래됐으면 먼저 계산한다. FR51·56 은 미리 계산해 두는 구조를 전제하는데,
     * 매일 04:00 재계산(FR56)은 Cron 슬라이스에서 붙인다. 그 전까지는 피드를 열 때 채운다.
     */
    async forMember(memberId: string, now = new Date()): Promise<FeedEntry[]> {
      const lastCalculated = await repository.lastCalculatedAt(memberId);
      const stale =
        lastCalculated === null ||
        now.getTime() - new Date(lastCalculated).getTime() > FRESH_FOR_MS;

      if (stale) {
        await recalculate(memberId, now);
      }

      const top = await repository.topScored(memberId, Policy.feedSize);
      return top.map((entry) => ({ movie: entry.movie, score: entry.score }));
    },

    /** 선호 장르를 바꾸면 점수가 달라지므로 즉시 다시 계산한다. */
    recalculate,
  };
}
