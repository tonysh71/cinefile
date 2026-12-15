import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie } from "@/shared/domain";
import { isValidWatchedOn } from "@/server/shared/policy";
import { createMovieCorrectionRepository } from "./movie-correction.repository";

export type CorrectionErrorCode =
  | "INVALID_TITLE"
  | "INVALID_DIRECTOR"
  | "INVALID_DATE"
  | "NOT_FOUND";

export class CorrectionError extends Error {
  constructor(
    readonly code: CorrectionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CorrectionError";
  }
}

/** 요구사항에 줄거리 길이 수치가 없다. 화면이 감당할 만한 선에서 서버가 막는다. */
const OVERVIEW_MAX_LENGTH = 2_000;

export function createMovieCorrectionService(client: SupabaseClient) {
  const movies = createMovieCorrectionRepository(client);

  return {
    /** FR25 — 잘못된 영화 정보를 고친다. */
    async correct(movieId: string, raw: Record<string, unknown>): Promise<Movie> {
      const title = typeof raw.title === "string" ? raw.title.trim() : "";
      if (title.length === 0) {
        throw new CorrectionError("INVALID_TITLE", "제목을 입력해 주세요.");
      }

      const director = typeof raw.director === "string" ? raw.director.trim() : "";
      if (director.length === 0) {
        throw new CorrectionError("INVALID_DIRECTOR", "감독을 입력해 주세요.");
      }

      // 개봉일은 모를 수 있다. 빈 값은 비워 두는 것으로 본다.
      const rawDate = typeof raw.releaseDate === "string" ? raw.releaseDate.trim() : "";
      if (rawDate.length > 0 && !isValidWatchedOn(rawDate)) {
        throw new CorrectionError("INVALID_DATE", "개봉일은 YYYY-MM-DD 형식으로 입력해 주세요.");
      }

      const overview = typeof raw.overview === "string" ? raw.overview.trim() : "";
      if (overview.length > OVERVIEW_MAX_LENGTH) {
        throw new CorrectionError(
          "INVALID_TITLE",
          `줄거리는 ${OVERVIEW_MAX_LENGTH.toLocaleString("ko-KR")}자까지 쓸 수 있습니다.`,
        );
      }

      // 없는 영화를 고치려 한 것은 요청이 잘못된 것이 아니라 대상이 없는 것이다.
      // DB 함수도 같은 경우를 막지만, 거기서 올라오는 예외는 메시지로만 구분되어
      // 문자열을 비교하게 된다. 미리 확인해 뜻이 분명한 오류를 돌려준다.
      if (!(await movies.exists(movieId))) {
        throw new CorrectionError("NOT_FOUND", "영화를 찾을 수 없습니다.");
      }

      return movies.correct({
        movieId,
        title,
        director,
        releaseDate: rawDate.length > 0 ? rawDate : null,
        overview: overview.length > 0 ? overview : null,
      });
    },
  };
}
