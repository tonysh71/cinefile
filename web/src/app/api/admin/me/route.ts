import { isCurrentMemberAdmin } from "@/server/shared/supabase";

/** 화면이 관리자인지 확인할 때 쓴다. 관리자가 아니면 404 로만 답한다. */
export async function GET() {
  if (!(await isCurrentMemberAdmin())) {
    return new Response("Not Found", { status: 404 });
  }
  return Response.json({ admin: true });
}
