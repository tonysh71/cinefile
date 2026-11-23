import { redirect } from "next/navigation";
import { getCurrentMemberId } from "@/server/shared/supabase";

// 세션 쿠키를 읽어 분기하는 라우트라 미리 생성할 수 없다.
export const instant = false;

export default async function HomePage() {
  const memberId = await getCurrentMemberId();
  redirect(memberId ? "/diary" : "/login");
}
