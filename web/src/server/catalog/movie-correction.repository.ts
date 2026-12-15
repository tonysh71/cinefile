import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie } from "@/shared/domain";

export function createMovieCorrectionRepository(client: SupabaseClient) {
  return {
    /** 고칠 영화가 있는지. movies 는 누구나 읽을 수 있어 정책을 더 둘 필요가 없다. */
    async exists(movieId: string): Promise<boolean> {
      const { data, error } = await client
        .from("movies")
        .select("id")
        .eq("id", movieId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data !== null;
    },

    /**
     * FR25 — 영화 정보 정정.
     *
     * movies 에는 update 권한이 아무에게도 없다(0017). 관리자도 이 함수를 거치고,
     * 함수가 스스로 is_admin() 을 확인한다 — 서버의 관리자 검사가 틀려도 막힌다.
     * 정정 시각도 함수가 직접 찍으므로 호출자가 위조할 수 없다.
     */
    async correct(input: {
      movieId: string;
      title: string;
      director: string;
      releaseDate: string | null;
      overview: string | null;
    }): Promise<Movie> {
      const { data, error } = await client.rpc("correct_movie", {
        p_movie_id: input.movieId,
        p_title: input.title,
        p_director: input.director,
        p_release_date: input.releaseDate,
        p_overview: input.overview,
      });

      if (error) throw new Error(error.message);

      const row = (Array.isArray(data) ? data[0] : data) as {
        id: string;
        tmdb_id: number | null;
        title: string;
        director: string;
        release_date: string | null;
        poster_path: string | null;
        overview: string | null;
        popularity: number;
      };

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
    },
  };
}
