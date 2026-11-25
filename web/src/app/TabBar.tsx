import Link from "next/link";

// IA 의 하단 탭 5개 중 지금 구현된 것만 둔다. 동작하지 않는 탭은 만들지 않는다.
const TABS = [
  { key: "search", href: "/search", label: "영화 찾기" },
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
