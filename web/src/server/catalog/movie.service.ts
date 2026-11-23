import type { Movie } from "@/shared/domain";
import type { MovieRepository } from "./movie.repository";

const SEARCH_LIMIT = 20;

export function createMovieService(repository: MovieRepository) {
  return {
    /**
     * FR21·22 — 검색어가 비면 최근 개봉작을 돌려준다.
     * 골격 단계에서는 내부 DB만 본다. TMDB·KOBIS 조회는 별도 슬라이스.
     */
    async search(rawQuery: string | null): Promise<Movie[]> {
      const query = (rawQuery ?? "").trim();
      if (query.length === 0) {
        return repository.listRecent(SEARCH_LIMIT);
      }
      return repository.search(query, SEARCH_LIMIT);
    },
  };
}
