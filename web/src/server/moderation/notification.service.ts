import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppNotification } from "@/shared/domain";
import { createNotificationRepository } from "./notification.repository";

/**
 * 한 번에 보여줄 알림 수. 요구사항에 수치가 없다.
 * 알림은 지난 일의 기록이라 오래된 것까지 다 내려 줄 이유가 없어 화면이 감당할 선에서 끊는다.
 */
const PAGE_SIZE = 50;

export function createNotificationService(client: SupabaseClient) {
  const notifications = createNotificationRepository(client);

  return {
    /** FR74 — 알림 화면이 쓰는 자료. 목록과 안 읽은 개수를 함께 준다. */
    async listMine(memberId: string): Promise<{
      notifications: AppNotification[];
      unreadCount: number;
    }> {
      const [list, unreadCount] = await Promise.all([
        notifications.listMine(memberId, PAGE_SIZE),
        notifications.unreadCount(memberId),
      ]);

      return { notifications: list, unreadCount };
    },

    /** 마이페이지 뱃지용. 목록까지 읽을 필요가 없어 개수만 센다. */
    unreadCount(memberId: string): Promise<number> {
      return notifications.unreadCount(memberId);
    },

    /** 알림 화면을 열면 모두 읽음으로 본다. 하나씩 눌러 읽는 화면이 아니다. */
    markAllRead(memberId: string): Promise<void> {
      return notifications.markAllRead(memberId);
    },
  };
}
