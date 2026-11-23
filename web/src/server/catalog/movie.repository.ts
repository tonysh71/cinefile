import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie, MovieId } from "@/shared/domain";

interface MovieRow {
  id: string;
  title: string;
  director: string;
  release_date: string | null;
  poster_path: string | null;
}

const COLUMNS = "id, title, director, release_date, poster_path";

function toMovie(row: MovieRow): Movie {
  return {
    id: row.id,
    title: row.title,
    director: row.director,
    releaseDate: row.release_date,
    posterPath: row.poster_path,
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
        .order("release_date", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);
      return (data as MovieRow[]).map(toMovie);
    },

    async listRecent(limit: number): Promise<Movie[]> {
      const { data, error } = await client
        .from("movies")
        .select(COLUMNS)
        .order("release_date", { ascending: false })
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
  };
}

export type MovieRepository = ReturnType<typeof createMovieRepository>;
