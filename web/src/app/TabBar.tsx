import Link from "next/link";

// IA 의 하단 탭 5개 중 지금 구현된 것만 둔다. 동작하지 않는 탭은 만들지 않는다.
const TABS = [
  { key: "feed", href: "/feed", label: "홈" },
  { key: "search", href: "/search", label: "영화 찾기" },
  // IA 의 탭 순서(홈·타임라인·극장지도·다이어리·마이페이지)를 따라 영화 찾기 다음에 둔다.
  { key: "timeline", href: "/timeline", label: "타임라인" },
  { key: "watchlist", href: "/watchlist", label: "보고싶어요" },
  { key: "diary", href: "/diary", label: "다이어리" },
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
