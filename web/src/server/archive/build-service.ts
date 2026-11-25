import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createViewingRecordRepository } from "./viewing-record.repository";
import { createViewingRecordService } from "./viewing-record.service";
import { createWatchlistRepository } from "./watchlist.repository";

export async function buildViewingRecordService() {
  const supabase = await createSupabaseServerClient();
  return createViewingRecordService(
    createViewingRecordRepository(supabase),
    createWatchlistRepository(supabase),
  );
}
