import { createSupabaseServerClient } from "@/server/shared/supabase";
import { createMemberRepository } from "@/server/account/member.repository";
import { createFollowRepository } from "./follow.repository";
import { createReviewRepository } from "./review.repository";
import { createSocialService } from "./social.service";

/** Route Handler 세 곳이 같은 조립을 반복하지 않도록 모아 둔다. */
export async function createSocialServiceForRequest() {
  const supabase = await createSupabaseServerClient();
  return createSocialService(
    createMemberRepository(supabase),
    createFollowRepository(supabase),
    createReviewRepository(supabase),
  );
}
