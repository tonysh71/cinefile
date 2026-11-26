import Link from "next/link";

// IA(ui/ia.md)의 하단 탭: 홈 · 타임라인 · 극장지도 · 다이어리 · 마이페이지.
// 극장지도는 아직 만들지 않아 빼 둔다 — 동작하지 않는 탭은 두지 않는다.
// IA 에서 영화 검색은 홈 안쪽, 보고싶어요 목록은 다이어리 안쪽 화면이라 탭이 아니다.
const TABS = [
  { key: "feed", href: "/feed", label: "홈" },
  { key: "timeline", href: "/timeline", label: "타임라인" },
  { key: "diary", href: "/diary", label: "다이어리" },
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
