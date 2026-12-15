import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppNotification, NotificationKind, ReportResolution, ReportTargetType } from "@/shared/domain";

interface NotificationRow {
  id: string;
  kind: NotificationKind;
  target_type: ReportTargetType;
  target_id: string;
  resolution: ReportResolution | null;
  read_at: string | null;
  created_at: string;
}

const COLUMNS = "id, kind, target_type, target_id, resolution, read_at, created_at";

function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    kind: row.kind,
    targetType: row.target_type,
    targetId: row.target_id,
    resolution: row.resolution,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export function createNotificationRepository(client: SupabaseClient) {
  return {
    /**
     * FR74 — 내 알림, 최신순.
     *
     * "내 것" 은 RLS 에만 기대지 않고 member_id 를 명시적으로 건다.
     * RLS 는 권한의 하한선이지 "내 것"의 정의가 아니다.
     */
    async listMine(memberId: string, limit: number): Promise<AppNotification[]> {
      const { data, error } = await client
        .from("notifications")
        .select(COLUMNS)
        .eq("member_id", memberId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);
      return (data as NotificationRow[]).map(toNotification);
    },

    /** 마이페이지에 뱃지로 띄울 안 읽은 개수. */
    async unreadCount(memberId: string): Promise<number> {
      const { count, error } = await client
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("member_id", memberId)
        .is("read_at", null);

      if (error) throw new Error(error.message);
      return count ?? 0;
    },

    /**
     * 안 읽은 것을 모두 읽음으로. 알림 화면을 열면 부른다.
     *
     * 이미 읽은 것은 건드리지 않는다 — 읽은 시각이 뒤로 밀리지 않게.
     * 권한은 열 단위로 read_at 에만 열려 있다(0018). 다른 칸은 바꿀 수 없다.
     */
    async markAllRead(memberId: string): Promise<void> {
      const { error } = await client
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("member_id", memberId)
        .is("read_at", null);

      if (error) throw new Error(error.message);
    },
  };
}

export type NotificationRepository = ReturnType<typeof createNotificationRepository>;
