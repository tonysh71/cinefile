import Link from "next/link";

// 진입점 분기는 proxy.ts가 한다. 이 화면은 proxy가 돌지 않는 예외 상황에서만 보인다.
export default function HomePage() {
  return (
    <>
      <header className="header">
        <h1>CinéFile</h1>
      </header>
      <main className="main">
        <Link className="btn-primary" href="/login" style={{ textAlign: "center", textDecoration: "none" }}>
          시작하기
        </Link>
      </main>
    </>
  );
}
