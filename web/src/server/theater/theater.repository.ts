import type { SupabaseClient } from "@supabase/supabase-js";
import type { Theater, TheaterTag } from "@/shared/domain";

export interface TheaterRow {
  id: string;
  name: string;
  region_province: string;
  region_city: string;
  address: string | null;
  tags: string[];
  booking_url: string | null;
}

const COLUMNS = "id, name, region_province, region_city, address, tags, booking_url";

export function toTheater(row: TheaterRow): Theater {
  return {
    id: row.id,
    name: row.name,
    regionProvince: row.region_province,
    regionCity: row.region_city,
    address: row.address,
    tags: row.tags as TheaterTag[],
    bookingUrl: row.booking_url,
  };
}

export function createTheaterRepository(client: SupabaseClient) {
  return {
    /** FR66 — 폐업 극장은 결과에 넣지 않는다. */
    async search(query: string, limit: number): Promise<Theater[]> {
      let builder = client
        .from("theaters")
        .select(COLUMNS)
        .eq("business_status", "open")
        .order("name")
        .limit(limit);

      if (query.length > 0) {
        const pattern = `%${query}%`;
        builder = builder.or(`name.ilike.${pattern},region_city.ilike.${pattern}`);
      }

      const { data, error } = await builder;
      if (error) throw new Error(error.message);
      return (data as TheaterRow[]).map(toTheater);
    },
  };
}

export type TheaterRepository = ReturnType<typeof createTheaterRepository>;
