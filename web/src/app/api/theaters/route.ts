import type { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createTheaterRepository } from "@/server/theater/theater.repository";

const SEARCH_LIMIT = 20;

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const repository = createTheaterRepository(supabase);
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();

  try {
    return Response.json({ theaters: await repository.search(query, SEARCH_LIMIT) });
  } catch (error) {
    console.error("GET /api/theaters", error);
    return Response.json({ error: "극장을 불러오지 못했습니다." }, { status: 500 });
  }
}
