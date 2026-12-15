/**
 * 관리자 화면 묶음 (FR16).
 *
 * 요구사항이 "관리자 화면은 사용자 앱과 분리"를 요구한다. 분리는 세 가지로 지킨다 —
 * 경로가 /admin 아래로 따로 있고, 하단 탭바가 없고, 로그인이 관리자 계정만 받는다.
 * 폭은 사용자 앱과 같은 390px 를 쓴다. 분리는 구조의 문제이지 화면 크기의 문제가 아니다.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* 사용자 앱이 아니라는 것을 늘 보이게 둔다. */}
      <p className="admin-badge">관리자</p>
      {children}
    </>
  );
}
