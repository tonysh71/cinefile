"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: mode, email, password, nickname }),
    });
    const payload = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(payload.error ?? "처리에 실패했습니다.");
      return;
    }

    if (mode === "signup") {
      // 이메일 확인이 켜져 있으면 세션 없이 가입만 끝난다.
      setNotice("가입이 완료되었습니다. 로그인해 주세요.");
      setMode("login");
      setPassword("");
      return;
    }

    router.replace("/diary");
  }

  return (
    <>
      <header className="header">
        <h1>CinéFile</h1>
      </header>

      <main className="main">
        <p className="display">{mode === "login" ? "로그인" : "회원가입"}</p>

        <form className="main" style={{ padding: 0 }} onSubmit={submit}>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="nickname">닉네임</label>
              <input
                id="nickname"
                value={nickname}
                maxLength={20}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="다른 회원에게 보일 이름"
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">이메일</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">비밀번호</label>
            <input
              id="password"
              type="password"
              value={password}
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="6자 이상"
              required
            />
          </div>

          {error && <p className="message message-error">{error}</p>}
          {notice && <p className="message message-success">{notice}</p>}

          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? "처리 중…" : mode === "login" ? "로그인" : "가입하기"}
          </button>
        </form>

        <button
          className="btn-text"
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
            setNotice(null);
          }}
        >
          {mode === "login" ? "계정이 없으신가요? 회원가입" : "이미 계정이 있으신가요? 로그인"}
        </button>
      </main>
    </>
  );
}
