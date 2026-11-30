import { Policy } from "@/server/shared/policy";
import type { FeedEntry } from "@/shared/domain";
import type { FeedRepository } from "./feed.repository";
import { followedRatingScore, genreMatchScore, recencyScore, totalScore } from "./scoring";

export function createFeedService(repository: FeedRepository) {
  /** FR51~55 — 후보 영화마다 점수를 매겨 저장한다. */
  async function recalculate(memberId: string, now: Date): Promise<void> {
    const [movies, genresByMovie, watched, preferred, ratingInputs, genreCounts] =
      await Promise.all([
        repository.allMovies(),
        repository.movieGenres(),
        repository.watchedMovieIds(memberId),
        repository.preferredGenreIds(memberId),
        repository.ratingInputs(memberId),
        repository.genreCounts(memberId),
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
     * 저장된 점수만 읽는다. 매일 04:00 Cron(FR56)이 다시 계산해 두기 때문이다.
     * 점수가 **아예 없을 때만** 즉석에서 채운다 — 가입 직후나 Cron 이 한 번도 안 돈 경우다.
     * 시간이 지났다고 다시 계산하지는 않는다. 그러면 요청 시점에 계산하는 꼴이라
     * NFR-1("추천 점수는 요청 시점이 아니라 SystemTimer 가 미리 계산해 둔다")에 어긋난다.
     */
    async forMember(memberId: string, now = new Date()): Promise<FeedEntry[]> {
      if ((await repository.lastCalculatedAt(memberId)) === null) {
        await recalculate(memberId, now);
      }

      const top = await repository.topScored(memberId, Policy.feedSize);
      return top.map((entry) => ({ movie: entry.movie, score: entry.score }));
    },

    /**
     * FR56 — 전체 회원 재계산. Cron 이 부른다.
     *
     * 한 명이 실패해도 멈추지 않는다. 밤중에 혼자 도는 작업이라, 한 사람의 데이터 때문에
     * 나머지 전원의 점수가 하루치 낡아 있는 쪽이 더 나쁘다. 실패는 세어서 돌려준다.
     */
    async recalculateAll(now = new Date()): Promise<{ total: number; failed: string[] }> {
      const memberIds = await repository.activeMemberIds();
      const failed: string[] = [];

      for (const memberId of memberIds) {
        try {
          await recalculate(memberId, now);
        } catch (error) {
          console.error(`피드 점수 재계산 실패: ${memberId}`, error);
          failed.push(memberId);
        }
      }

      return { total: memberIds.length, failed };
    },

    /** 선호 장르를 바꾸면 점수가 달라지므로 즉시 다시 계산한다. */
    recalculate,
  };
}
