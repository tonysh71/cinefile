const BASE_URL = "https://api.themoviedb.org/3";
const LANGUAGE = "ko-KR";

/** 저장하는 값은 경로뿐이고, 화면에서 이 접두사를 붙여 이미지 주소를 만든다. */
export const TMDB_POSTER_BASE = "https://image.tmdb.org/t/p/w342";

export interface TmdbMovie {
  tmdbId: number;
  title: string;
  director: string;
  releaseDate: string | null;
  posterPath: string | null;
  overview: string | null;
  /** TMDB 인기도. 제목이 같은 영화들의 순서를 가르는 데 쓴다. */
  popularity: number;
  /** language=ko-KR 로 받으므로 이름이 한글이다. */
  genres: { tmdbId: number; name: string }[];
}

interface SearchResult {
  id: number;
  title: string;
  release_date?: string;
  poster_path: string | null;
  overview: string;
  popularity: number;
}

interface DetailResult {
  id: number;
  title: string;
  release_date?: string;
  poster_path: string | null;
  overview: string;
  credits?: { crew?: { job: string; name: string }[] };
  genres?: { id: number; name: string }[];
}

/** TMDB 검색 1회 + 상세 조회 N회가 되므로, 한 번에 가져오는 편수를 제한한다. */
const DETAIL_LIMIT = 10;

export class TmdbNotConfiguredError extends Error {
  constructor() {
    super("TMDB_ACCESS_TOKEN 이 설정되지 않았습니다.");
    this.name = "TmdbNotConfiguredError";
  }
}

async function request<T>(path: string, params: Record<string, string>): Promise<T> {
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) throw new TmdbNotConfiguredError();

  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("language", LANGUAGE);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    // 같은 검색어가 반복되면 TMDB 를 다시 부르지 않는다.
    next: { revalidate: 60 * 60 },
  });

  if (!response.ok) {
    throw new Error(`TMDB ${path} 실패: ${response.status}`);
  }
  return (await response.json()) as T;
}

/** 감독은 검색 결과에 없고 crew 에 있다. 없으면 빈 문자열이 아니라 "정보 없음" 으로 둔다. */
function directorOf(detail: DetailResult): string {
  const director = detail.credits?.crew?.find((member) => member.job === "Director");
  return director?.name ?? "정보 없음";
}

function toMovie(detail: DetailResult, popularity: number): TmdbMovie {
  return {
    tmdbId: detail.id,
    popularity,
    title: detail.title,
    director: directorOf(detail),
    // TMDB 는 개봉일을 모르면 빈 문자열로 준다.
    releaseDate: detail.release_date && detail.release_date.length > 0 ? detail.release_date : null,
    posterPath: detail.poster_path,
    overview: detail.overview.length > 0 ? detail.overview : null,
    genres: (detail.genres ?? []).map((genre) => ({ tmdbId: genre.id, name: genre.name })),
  };
}

/**
 * FR22 — 제목으로 TMDB 를 조회한다.
 * 검색 결과에는 감독이 없어 상위 결과만 상세 조회로 보강한다.
 */
export async function searchTmdbMovies(query: string): Promise<TmdbMovie[]> {
  const search = await request<{ results: SearchResult[] }>("/search/movie", {
    query,
    include_adult: "false",
    page: "1",
  });

  const top = search.results
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, DETAIL_LIMIT);

  const details = await Promise.all(
    top.map(async (result) => {
      try {
        const detail = await request<DetailResult>(`/movie/${result.id}`, {
          append_to_response: "credits",
        });
        return toMovie(detail, result.popularity);
      } catch {
        // 한 편의 상세 조회가 실패해도 나머지는 살린다.
        return null;
      }
    }),
  );

  return details.filter((movie): movie is TmdbMovie => movie !== null);
}
