import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie, MovieId } from "@/shared/domain";
import type { TmdbMovie } from "./tmdb.client";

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

const COLUMNS = "id, tmdb_id, title, director, release_date, poster_path, overview, popularity";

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

export function createMovieRepository(client: SupabaseClient) {
  return {
    /** FR21 — 제목 또는 감독으로 찾는다. */
    async search(query: string, limit: number): Promise<Movie[]> {
      const pattern = `%${query}%`;
      const { data, error } = await client
        .from("movies")
        .select(COLUMNS)
        .or(`title.ilike.${pattern},director.ilike.${pattern}`)
        .order("release_date", { ascending: false, nullsFirst: false })
        .limit(limit);

      if (error) throw new Error(error.message);
      return (data as MovieRow[]).map(toMovie);
    },

    async listRecent(limit: number): Promise<Movie[]> {
      const { data, error } = await client
        .from("movies")
        .select(COLUMNS)
        .order("release_date", { ascending: false, nullsFirst: false })
        .limit(limit);

      if (error) throw new Error(error.message);
      return (data as MovieRow[]).map(toMovie);
    },

    async findById(id: MovieId): Promise<Movie | null> {
      const { data, error } = await client
        .from("movies")
        .select(COLUMNS)
        .eq("id", id)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ? toMovie(data as MovieRow) : null;
    },

    /**
     * FR23 — 외부에서 가져온 영화를 저장한다.
     * movies 에는 직접 쓰지 못하고, 쓰기 경로를 좁힌 upsert_movie 함수를 거친다.
     */
    async saveFromTmdb(movies: TmdbMovie[]): Promise<Movie[]> {
      const saved = await Promise.all(
        movies.map(async (movie) => {
          const { data, error } = await client.rpc("upsert_movie", {
            p_tmdb_id: movie.tmdbId,
            p_title: movie.title,
            p_director: movie.director,
            p_release_date: movie.releaseDate,
            p_poster_path: movie.posterPath,
            p_overview: movie.overview,
            p_popularity: movie.popularity,
            p_genre_ids: movie.genres.map((genre) => genre.tmdbId),
            p_genre_names: movie.genres.map((genre) => genre.name),
          });

          if (error) throw new Error(error.message);
          return toMovie(data as MovieRow);
        }),
      );

      return saved;
    },
  };
}

export type MovieRepository = ReturnType<typeof createMovieRepository>;
