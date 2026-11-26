import { Policy } from "@/server/shared/policy";

/**
 * FR53 — 팔로우 별점 점수.
 *
 * "팔로우한 회원들이 그 영화에 준 별점의 평균을 5로 나눈 값이다.
 *  팔로우한 회원 중 평가한 사람이 없으면 전체 회원 평균 별점을 사용하고,
 *  평가가 전혀 없는 영화는 0으로 계산한다."
 */
export function followedRatingScore(
  followedAverage: number | null,
  overallAverage: number | null,
): number {
  const average = followedAverage ?? overallAverage;
  if (average === null) return 0;
  return average / Policy.ratingMax;
}

/**
 * FR54 — 선호 장르 일치도.
 *
 * "영화 장르가 회원이 선택한 선호 장르에 포함되면 1, 아니면 0" 값과
 * "회원의 관람 기록 중 해당 장르가 차지하는 비율" 을 각각 0.5씩 반영한다.
 *
 * 요구사항이 "해당 장르" 라고 단수로 쓰여 있는데 영화는 장르가 여럿일 수 있다.
 * 장르마다 점수를 내고 **평균** 내기로 했다(사용자 결정). 최댓값을 쓰면 장르 하나만
 * 맞아도 만점에 가까워지고, 장르가 1개인 영화가 부당하게 유리해진다.
 *
 * 관람 기록이 없는 신규 회원은 비율 항이 0이 되어 선호 장르만으로 계산된다 (FR54 단서).
 */
export function genreMatchScore(
  movieGenreIds: string[],
  preferredGenreIds: Set<string>,
  watchedCountByGenre: Map<string, number>,
  totalWatchedGenreCount: number,
): number {
  if (movieGenreIds.length === 0) return 0;

  const sum = movieGenreIds.reduce((acc, genreId) => {
    const preferred = preferredGenreIds.has(genreId) ? 1 : 0;
    const share =
      totalWatchedGenreCount > 0
        ? (watchedCountByGenre.get(genreId) ?? 0) / totalWatchedGenreCount
        : 0;
    return acc + 0.5 * preferred + 0.5 * share;
  }, 0);

  return sum / movieGenreIds.length;
}

/**
 * FR55 — 최신성.
 * "개봉일로부터 30일 이내이면 1.0이고, 이후 30일이 지날 때마다 0.1씩 감소하며 최소값은 0."
 * 개봉일을 모르는 영화는 0으로 둔다.
 */
export function recencyScore(releaseDate: string | null, now: Date): number {
  if (!releaseDate) return 0;

  const released = new Date(`${releaseDate}T00:00:00Z`);
  if (Number.isNaN(released.getTime())) return 0;

  const days = (now.getTime() - released.getTime()) / 86_400_000;
  // 아직 개봉하지 않은 영화도 "30일 이내" 와 같게 본다.
  const periods = Math.floor(Math.max(0, days) / 30);
  return Math.max(0, 1 - periods * 0.1);
}

/** FR51 — 가중합. 각 항이 0~1 이므로 결과도 0~1 이다. */
export function totalScore(parts: {
  followedRating: number;
  genreMatch: number;
  recency: number;
}): number {
  const weights = Policy.feedWeights;
  return (
    weights.followedRating * parts.followedRating +
    weights.genreMatch * parts.genreMatch +
    weights.recency * parts.recency
  );
}
