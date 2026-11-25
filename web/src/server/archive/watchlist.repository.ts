import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movie, WatchlistEntry, WatchlistState } from "@/shared/domain";

interface WatchlistRow {
  id: string;
  movie_id: string;
  added_on: string;
  state: WatchlistState;
}

interface WatchlistJoinRow extends WatchlistRow {
  movies: {
    id: string;
    tmdb_id: number | null;
    title: string;
    director: string;
    release_date: string | null;
    poster_path: string | null;
    overview: string | null;
    popularity: number;
  };
}

const COLUMNS = "id, movie_id, added_on, state";
const JOIN = `${COLUMNS}, movies ( id, tmdb_id, title, director, release_date, poster_path, overview, popularity )`;

function toMovie(row: WatchlistJoinRow["movies"]): Movie {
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

export function createWatchlistRepository(client: SupabaseClient) {
  return {
    /** 본인 것만 돌아온다 — RLS 가 member_id 를 거른다. */
    async listMine(): Promise<WatchlistEntry[]> {
      const { data, error } = await client
        .from("watchlist")
        .select(JOIN)
        .order("added_on", { ascending: false });

      if (error) throw new Error(error.message);
      return (data as unknown as WatchlistJoinRow[]).map((row) => ({
        id: row.id,
        addedOn: row.added_on,
        state: row.state,
        movie: toMovie(row.movies),
      }));
    },

    /** 목록 화면에서 영화마다 질의하지 않도록 한 번에 읽는다. */
    async movieIdsInList(memberId: string): Promise<Set<string>> {
      const { data, error } = await client
        .from("watchlist")
        .select("movie_id")
        .eq("member_id", memberId);

      if (error) throw new Error(error.message);
      return new Set((data as { movie_id: string }[]).map((row) => row.movie_id));
    },

    async findByMovie(memberId: string, movieId: string): Promise<WatchlistRow | null> {
      const { data, error } = await client
        .from("watchlist")
        .select(COLUMNS)
        .eq("member_id", memberId)
        .eq("movie_id", movieId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return (data as WatchlistRow) ?? null;
    },

    async add(memberId: string, movieId: string): Promise<void> {
      const { error } = await client
        .from("watchlist")
        .insert({ member_id: memberId, movie_id: movieId });

      // 이미 담은 영화를 다시 담는 것은 실패가 아니라 "그대로 둔다"로 본다.
      if (error && error.code !== "23505") throw new Error(error.message);
    },

    async remove(memberId: string, movieId: string): Promise<void> {
      const { error } = await client
        .from("watchlist")
        .delete()
        .eq("member_id", memberId)
        .eq("movie_id", movieId);

      if (error) throw new Error(error.message);
    },

    /** FR38 — 관람 기록을 작성하면 '관람 완료'로 바꾼다. 담아둔 적 없으면 아무것도 하지 않는다. */
    async markWatched(memberId: string, movieId: string): Promise<void> {
      const { error } = await client
        .from("watchlist")
        .update({ state: "watched" satisfies WatchlistState })
        .eq("member_id", memberId)
        .eq("movie_id", movieId)
        .eq("state", "want_to_watch");

      if (error) throw new Error(error.message);
    },
  };
}

export type WatchlistRepository = ReturnType<typeof createWatchlistRepository>;
