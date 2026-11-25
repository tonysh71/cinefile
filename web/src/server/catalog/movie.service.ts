import type { Movie } from "@/shared/domain";
import type { MovieRepository } from "./movie.repository";
import { searchTmdbMovies, TmdbNotConfiguredError } from "./tmdb.client";

const SEARCH_LIMIT = 20;

/**
 * 검색어와 얼마나 맞는지로 점수를 매긴다. 낮을수록 앞에 온다.
 *
 * DB 는 개봉일순으로밖에 못 돌려주는데, 그러면 "듄" 을 검색했을 때 "듄: 파트 3" 이
 * 먼저 나온다. 제목이 정확히 일치하거나 검색어로 시작하는 쪽을 앞으로 올린다.
 */
function relevance(movie: Movie, query: string): number {
  const title = movie.title.toLowerCase();
  const q = query.toLowerCase();

  if (title === q) return 0;
  if (title.startsWith(q)) return 1;
  if (title.includes(q)) return 2;
  // 제목이 아니라 감독으로 걸린 경우
  return 3;
}

function byRelevance(query: string) {
  return (a: Movie, b: Movie) => {
    const diff = relevance(a, query) - relevance(b, query);
    if (diff !== 0) return diff;
    // 제목이 똑같은 영화가 여럿이면 널리 알려진 쪽을 앞에 (올드보이 2003 vs 동명 리메이크)
    return b.popularity - a.popularity;
  };
}

export function createMovieService(repository: MovieRepository) {
  return {
    /**
     * FR21·22 — 제목·감독으로 찾는다. 내부 DB 를 먼저 보고, **결과가 하나도 없을 때만** TMDB 를 부른다.
     * FR23 — TMDB 에서 받은 영화는 내부 DB 에 저장해 다음 검색부터 외부를 부르지 않는다.
     *
     * "결과가 적으면 외부도 본다" 로 두면 결과가 원래 적은 검색어는 매번 외부를 부르게 되어
     * FR23 의 목적이 사라진다. 대신 이미 아는 영화와 같은 이름의 다른 영화는 찾지 못하는데,
     * 그건 영화 목록 동기화(FR61 과 같은 성격의 작업)로 풀 문제다.
     *
     * 외부 조회가 실패해도 내부 결과는 그대로 돌려준다 (NFR-2 신뢰성).
     */
    async search(
      rawQuery: string | null,
    ): Promise<{ movies: Movie[]; source: "internal" | "tmdb" }> {
      const query = (rawQuery ?? "").trim();
      if (query.length === 0) {
        return { movies: await repository.listRecent(SEARCH_LIMIT), source: "internal" };
      }

      const internal = await repository.search(query, SEARCH_LIMIT);
      if (internal.length > 0) {
        return { movies: internal.sort(byRelevance(query)), source: "internal" };
      }

      try {
        const fetched = await searchTmdbMovies(query);
        if (fetched.length === 0) {
          return { movies: [], source: "internal" };
        }

        // 저장된 행(내부 id 포함)을 그대로 쓴다. DB 를 다시 읽으면 개봉일순으로 정렬돼
        // 관련도 순서를 잃는다.
        const saved = await repository.saveFromTmdb(fetched);
        return { movies: saved.sort(byRelevance(query)), source: "tmdb" };
      } catch (error) {
        if (error instanceof TmdbNotConfiguredError) {
          console.warn("TMDB 토큰이 없어 내부 DB 결과만 돌려줍니다.");
        } else {
          console.error("TMDB 조회 실패", error);
        }
        return { movies: internal, source: "internal" };
      }
    },
  };
}
