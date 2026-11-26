import type { SupabaseClient } from "@supabase/supabase-js";
import type { GenreOption } from "@/shared/domain";

export function createPreferredGenreRepository(client: SupabaseClient) {
  return {
    /** FR12 — 고를 수 있는 장르 전체와, 그중 내가 고른 것. */
    async optionsFor(memberId: string): Promise<GenreOption[]> {
      const [{ data: genres, error: genreError }, { data: mine, error: mineError }] =
        await Promise.all([
          client.from("genres").select("id, name").order("name"),
          client.from("member_genres").select("genre_id").eq("member_id", memberId),
        ]);

      if (genreError) throw new Error(genreError.message);
      if (mineError) throw new Error(mineError.message);

      const selected = new Set((mine as { genre_id: string }[]).map((row) => row.genre_id));

      return (genres as { id: string; name: string }[]).map((genre) => ({
        id: genre.id,
        name: genre.name,
        selected: selected.has(genre.id),
      }));
    },

    /** 통째로 다시 쓴다. 개수 제한(FR12)은 호출하는 쪽이 이미 확인했다. */
    async replace(memberId: string, genreIds: string[]): Promise<void> {
      const { error: deleteError } = await client
        .from("member_genres")
        .delete()
        .eq("member_id", memberId);
      if (deleteError) throw new Error(deleteError.message);

      if (genreIds.length === 0) return;

      const { error } = await client
        .from("member_genres")
        .insert(genreIds.map((genreId) => ({ member_id: memberId, genre_id: genreId })));
      if (error) throw new Error(error.message);
    },
  };
}

export type PreferredGenreRepository = ReturnType<typeof createPreferredGenreRepository>;
