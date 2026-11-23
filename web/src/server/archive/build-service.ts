import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createViewingRecordRepository } from "./viewing-record.repository";
import { createViewingRecordService } from "./viewing-record.service";

export async function buildViewingRecordService() {
  const supabase = await createSupabaseServerClient();
  return createViewingRecordService(createViewingRecordRepository(supabase));
}
