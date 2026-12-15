"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { AppNotification } from "@/shared/domain";
import { TabBar } from "../TabBar";

/**
 * FR74 — 알림 화면 (IA: 마이페이지 안쪽).
 *
 * 지금 오는 알림은 신고 처리 결과 한 종류뿐이다.
 * 화면을 열면 모두 읽음으로 본다 — 하나씩 눌러 읽는 화면이 아니다.
 */
export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/notifications");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "알림을 불러오지 못했습니다.");
        return;
      }

      // 읽기 전 상태를 그대로 그린 뒤 읽음으로 바꾼다.
      // 먼저 바꾸면 안 읽은 알림이 어느 것이었는지 보여줄 수 없다.
      setNotifications(payload.notifications);
      if (payload.unreadCount > 0) {
        await fetch("/api/notifications", { method: "POST" });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <>
      <header className="screen-header">
        <Link className="back" href="/me">
          ‹
        </Link>
        <span className="title">알림</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {notifications === null && !error && <p className="empty">불러오는 중…</p>}

        {notifications !== null && notifications.length === 0 && (
          <p className="empty">받은 알림이 없습니다.</p>
        )}

        <ul className="list">
          {notifications?.map((notification) => (
            <li
              key={notification.id}
              className={notification.readAt ? "card" : "card unread"}
            >
              <span className="card-title">{headline(notification)}</span>
              <p className="review-text" style={{ marginTop: "var(--space-2)" }}>
                {detail(notification)}
              </p>
              <span className="card-meta">{notification.createdAt.slice(0, 10)}</span>
            </li>
          ))}
        </ul>
      </main>

      <TabBar current="me" />
    </>
  );
}

function targetLabel(notification: AppNotification): string {
  return notification.targetType === "review" ? "리뷰" : "댓글";
}

function headline(notification: AppNotification): string {
  if (notification.resolution === "upheld") {
    return `${targetLabel(notification)}가 숨김 처리되었습니다`;
  }
  if (notification.resolution === "dismissed") {
    return `${targetLabel(notification)}가 다시 공개되었습니다`;
  }
  return "신고가 처리되었습니다";
}

function detail(notification: AppNotification): string {
  const label = targetLabel(notification);
  if (notification.resolution === "upheld") {
    // 왜 숨겨졌는지는 알리지 않는다. 사유는 신고한 사람의 주장이지 확정된 사실이 아니다.
    return `신고가 접수되어 관리자가 확인했고, 이 ${label}는 숨김으로 확정되었습니다.`;
  }
  if (notification.resolution === "dismissed") {
    return `신고가 접수되었으나 관리자 확인 결과 문제가 없어, 이 ${label}는 다시 공개되었습니다.`;
  }
  return `이 ${label}에 대한 신고가 처리되었습니다.`;
}
