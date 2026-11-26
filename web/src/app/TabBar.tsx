import Link from "next/link";

// 하단 탭: 홈 · 타임라인 · 극장지도 · 마이페이지 (ui/ia.md).
// 극장지도는 아직 만들지 않아 빼 둔다 — 동작하지 않는 탭은 두지 않는다.
// 다이어리는 탭이 아니라 마이페이지 안쪽 화면이다 (사용자 결정, ui/ia.md 반영).
// 내 기록을 보는 입구(다이어리 · 보고싶어요 · 통계 · 선호 장르)는 마이페이지 한곳에 모았다.
const TABS = [
  { key: "feed", href: "/feed", label: "홈" },
  { key: "timeline", href: "/timeline", label: "타임라인" },
  { key: "me", href: "/me", label: "마이페이지" },
] as const;

export type TabKey = (typeof TABS)[number]["key"];

export function TabBar({ current }: { current: TabKey }) {
  return (
    <nav className="tabbar">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
