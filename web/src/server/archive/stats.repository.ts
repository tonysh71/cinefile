import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScreeningFormat } from "@/shared/domain";

/** 통계 계산에 필요한 최소한만 읽는다. */
export interface StatsRow {
  screeningFormat: ScreeningFormat | null;
  theaterName: string | null;
  genres: string[];
}

interface RawRow {
  screening_format: ScreeningFormat | null;
  theaters: { name: string } | { name: string }[] | null;
  movies: {
    movie_genres: { genres: { name: string } | { name: string }[] | null }[] | null;
  } | null;
}

function first<T>(value: T | T[] | null | undefined): T | null {
  if (value === null || value === undefined) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function createStatsRepository(client: SupabaseClient) {
  return {
    /** 본인 기록만. 공개 리뷰가 달린 남의 기록도 RLS 상 읽히므로 직접 건다. */
    async rowsForYear(memberId: string, year: number): Promise<StatsRow[]> {
      const { data, error } = await client
        .from("viewing_records")
        .select(
          "screening_format, theaters ( name ), movies ( movie_genres ( genres ( name ) ) )",
        )
        .eq("member_id", memberId)
        .gte("watched_on", `${year}-01-01`)
        .lt("watched_on", `${year + 1}-01-01`);

      if (error) throw new Error(error.message);

      return (data as unknown as RawRow[]).map((row) => ({
        screeningFormat: row.screening_format,
        theaterName: first(row.theaters)?.name ?? null,
        genres: (row.movies?.movie_genres ?? [])
          .map((link) => first(link.genres)?.name)
          .filter((name): name is string => Boolean(name)),
      }));
    },
  };
}

export type StatsRepository = ReturnType<typeof createStatsRepository>;
