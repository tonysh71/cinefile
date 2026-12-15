import { createSupabaseServerClient, getCurrentMemberId } from "@/server/shared/supabase";
import { createNotificationService } from "@/server/moderation/notification.service";

/** FR74 — 내 알림 목록과 안 읽은 개수. */
export async function GET() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = createNotificationService(await createSupabaseServerClient());
    return Response.json(await service.listMine(memberId));
  } catch (error) {
    console.error("GET /api/notifications", error);
    return Response.json({ error: "알림을 불러오지 못했습니다." }, { status: 500 });
  }
}

/** 알림 화면을 열었을 때 모두 읽음으로 바꾼다. */
export async function POST() {
  const memberId = await getCurrentMemberId();
  if (!memberId) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const service = createNotificationService(await createSupabaseServerClient());
    await service.markAllRead(memberId);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/notifications", error);
    return Response.json({ error: "알림을 읽음으로 바꾸지 못했습니다." }, { status: 500 });
  }
}
