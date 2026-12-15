"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * FR16 — 관리자 로그인.
 *
 * 인증은 사용자 앱과 같은 Supabase Auth 를 쓴다. 다른 점은 로그인 뒤 관리자인지
 * 확인하고, 아니면 바로 로그아웃시킨다는 것이다. 가입 화면은 없다 —
 * 관리자 계정은 "시스템이 발급한다"(운영자가 DB 에서 역할을 준다).
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", email, password }),
    });

    if (!response.ok) {
      setBusy(false);
      const payload = await response.json();
      setError(payload.error ?? "로그인에 실패했습니다.");
      return;
    }

    // 로그인은 됐지만 관리자가 아닐 수 있다. 확인하고 아니면 되돌린다.
    const check = await fetch("/api/admin/me");
    if (!check.ok) {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      setBusy(false);
      // 어느 쪽이 틀렸는지 알리지 않는다. 관리자 계정을 찾는 단서가 된다.
      setError("관리자 계정이 아닙니다.");
      return;
    }

    router.replace("/admin/reports");
  }

  return (
    <>
      <header className="screen-header">
        <span className="title">관리자 로그인</span>
      </header>

      <main className="content">
        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">이메일</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">비밀번호</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && <p className="message message-error">{error}</p>}

          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? "확인 중…" : "로그인"}
          </button>
        </form>
      </main>
    </>
  );
}
