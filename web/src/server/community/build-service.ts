import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createCommentRepository } from "./comment.repository";
import { createCommentService } from "./comment.service";

export async function buildCommentService() {
  const supabase = await createSupabaseServerClient();
  return createCommentService(createCommentRepository(supabase));
}
