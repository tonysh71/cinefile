import type { SupabaseClient } from "@supabase/supabase-js";
import type { MemberId, ViewingRecord, ViewingRecordWithMovie } from "@/shared/domain";

interface RecordRow {
  id: string;
  movie_id: string;
  rating: number | string;
  watched_on: string;
}

interface RecordWithMovieRow extends RecordRow {
  movies: {
    id: string;
    title: string;
    director: string;
    release_date: string | null;
    poster_path: string | null;
  };
}

const COLUMNS = "id, movie_id, rating, watched_on";

function toRecord(row: RecordRow): ViewingRecord {
  return {
    id: row.id,
    movieId: row.movie_id,
    // numeric 은 드라이버에 따라 문자열로 올 수 있다.
    rating: Number(row.rating),
    watchedOn: row.watched_on,
  };
}

export interface NewViewingRecord {
  memberId: MemberId;
  movieId: string;
  rating: number;
  watchedOn: string;
}

export function createViewingRecordRepository(client: SupabaseClient) {
  return {
    async insert(input: NewViewingRecord): Promise<ViewingRecord> {
      const { data, error } = await client
        .from("viewing_records")
        .insert({
          member_id: input.memberId,
          movie_id: input.movieId,
          rating: input.rating,
          watched_on: input.watchedOn,
        })
        .select(COLUMNS)
        .single();

      if (error) throw new Error(error.message);
      return toRecord(data as RecordRow);
    },

    /** 본인 기록만 돌아온다 — RLS가 member_id를 거른다. */
    async listByMember(limit: number): Promise<ViewingRecordWithMovie[]> {
      const { data, error } = await client
        .from("viewing_records")
        .select(`${COLUMNS}, movies ( id, title, director, release_date, poster_path )`)
        .order("watched_on", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data as unknown as RecordWithMovieRow[]).map((row) => ({
        ...toRecord(row),
        movie: {
          id: row.movies.id,
          title: row.movies.title,
          director: row.movies.director,
          releaseDate: row.movies.release_date,
          posterPath: row.movies.poster_path,
        },
      }));
    },
  };
}

export type ViewingRecordRepository = ReturnType<typeof createViewingRecordRepository>;
