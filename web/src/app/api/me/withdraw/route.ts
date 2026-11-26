import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createMeService } from "@/server/account/me.service";

/**
 * FR15 — 회원 탈퇴.
 * 행을 지우지 않고 계정 상태만 바꾼 뒤 로그아웃시킨다.
 * 작성한 리뷰·댓글은 "탈퇴한 사용자"로 계속 보인다.
 */
export async function POST() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    await createMeService(supabase).withdraw(memberId);
    await supabase.auth.signOut();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/me/withdraw", error);
    return Response.json({ error: "탈퇴 처리에 실패했습니다." }, { status: 500 });
  }
}
