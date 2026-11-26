import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie } from "@/shared/domain";

export interface RatingInput {
  movieId: string;
  /** FR53 — 팔로우한 회원들의 별점 평균. 평가자가 없으면 null. */
  followedAverage: number | null;
  /** FR53 — 전체 회원 평균. 평가가 전혀 없으면 null. */
  overallAverage: number | null;
}

export interface ScoredMovie {
  movieId: string;
  score: number;
}

interface MovieRow {
  id: string;
  tmdb_id: number | null;
  title: string;
  director: string;
  release_date: string | null;
  poster_path: string | null;
  overview: string | null;
  popularity: number;
}

const MOVIE_COLUMNS =
  "id, tmdb_id, title, director, release_date, poster_path, overview, popularity";

function toMovie(row: MovieRow): Movie {
  return {
    id: row.id,
    tmdbId: row.tmdb_id,
    title: row.title,
    director: row.director,
    releaseDate: row.release_date,
    posterPath: row.poster_path,
    overview: row.overview,
    popularity: row.popularity,
  };
}

export function createFeedRepository(client: SupabaseClient) {
  return {
    /** 후보 영화 전체. FR52 의 "내부 DB 에 저장된 영화" 가 모수다. */
    async allMovies(): Promise<Movie[]> {
      const { data, error } = await client.from("movies").select(MOVIE_COLUMNS);
      if (error) throw new Error(error.message);
      return (data as MovieRow[]).map(toMovie);
    },

    /** 영화별 장르 — FR54 계산에 쓴다. */
    async movieGenres(): Promise<Map<string, string[]>> {
      const { data, error } = await client.from("movie_genres").select("movie_id, genre_id");
      if (error) throw new Error(error.message);

      const result = new Map<string, string[]>();
      for (const row of data as { movie_id: string; genre_id: string }[]) {
        const list = result.get(row.movie_id) ?? [];
        list.push(row.genre_id);
        result.set(row.movie_id, list);
      }
      return result;
    },

    /** FR52 — 내가 이미 관람 기록을 남긴 영화는 후보에서 뺀다. */
    async watchedMovieIds(memberId: string): Promise<Set<string>> {
      const { data, error } = await client
        .from("viewing_records")
        .select("movie_id")
        .eq("member_id", memberId);

      if (error) throw new Error(error.message);
      return new Set((data as { movie_id: string }[]).map((row) => row.movie_id));
    },

    async preferredGenreIds(memberId: string): Promise<Set<string>> {
      const { data, error } = await client
        .from("member_genres")
        .select("genre_id")
        .eq("member_id", memberId);

      if (error) throw new Error(error.message);
      return new Set((data as { genre_id: string }[]).map((row) => row.genre_id));
    },

    /** FR53 입력값. 다른 회원의 기록이 필요해 집계 함수를 거친다. */
    async ratingInputs(): Promise<RatingInput[]> {
      const { data, error } = await client.rpc("feed_rating_inputs");
      if (error) throw new Error(error.message);

      return (
        data as { movie_id: string; followed_average: number | null; overall_average: number | null }[]
      ).map((row) => ({
        movieId: row.movie_id,
        followedAverage: row.followed_average === null ? null : Number(row.followed_average),
        overallAverage: row.overall_average === null ? null : Number(row.overall_average),
      }));
    },

    /** FR54 입력값. 내 관람 기록의 장르 분포. */
    async myGenreCounts(): Promise<Map<string, number>> {
      const { data, error } = await client.rpc("my_genre_counts");
      if (error) throw new Error(error.message);

      return new Map(
        (data as { genre_id: string; watched_count: number }[]).map((row) => [
          row.genre_id,
          Number(row.watched_count),
        ]),
      );
    },

    /** 계산한 점수를 저장한다. 다음 조회는 이 표만 읽는다 (NFR-1). */
    async replaceScores(memberId: string, scores: ScoredMovie[]): Promise<void> {
      const { error: deleteError } = await client
        .from("feed_scores")
        .delete()
        .eq("member_id", memberId);
      if (deleteError) throw new Error(deleteError.message);

      if (scores.length === 0) return;

      const { error } = await client.from("feed_scores").insert(
        scores.map((entry) => ({
          member_id: memberId,
          movie_id: entry.movieId,
          score: entry.score,
        })),
      );
      if (error) throw new Error(error.message);
    },

    /** FR52 — 점수 상위 N편. 저장된 점수만 읽는다. */
    async topScored(memberId: string, limit: number): Promise<{ movie: Movie; score: number }[]> {
      const { data, error } = await client
        .from("feed_scores")
        .select(`score, movies ( ${MOVIE_COLUMNS} )`)
        .eq("member_id", memberId)
        .order("score", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data as unknown as { score: number; movies: MovieRow | MovieRow[] | null }[])
        .map((row) => {
          const movieRow = Array.isArray(row.movies) ? row.movies[0] : row.movies;
          return movieRow ? { movie: toMovie(movieRow), score: Number(row.score) } : null;
        })
        .filter((entry): entry is { movie: Movie; score: number } => entry !== null);
    },

    async lastCalculatedAt(memberId: string): Promise<string | null> {
      const { data, error } = await client
        .from("feed_scores")
        .select("calculated_at")
        .eq("member_id", memberId)
        .order("calculated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return (data as { calculated_at: string } | null)?.calculated_at ?? null;
    },
  };
}

export type FeedRepository = ReturnType<typeof createFeedRepository>;
