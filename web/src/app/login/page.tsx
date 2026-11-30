"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { GenreOption } from "@/shared/domain";

type Mode = "login" | "signup";

/** FR11 — 화면 안내도 서버 규칙과 같은 값을 쓴다. */
const PASSWORD_MIN_LENGTH = 8;

/**
 * FR12 — 선호 장르는 가입 과정의 일부다. 아직 고르지 않았으면 먼저 고르게 한다.
 *
 * 가입 직후로만 한정하지 않는 이유: Supabase 의 Confirm email 을 켜면 가입 시점에
 * 세션이 없어 장르 화면으로 보낼 수 없다. 로그인 시점에 한 번 더 보면 두 설정 모두에서 동작한다.
 * 장르를 못 읽으면 막지 않고 홈으로 보낸다 — 장르 선택은 로그인을 가로막을 일이 아니다.
 */
async function destinationAfterLogin(): Promise<string> {
  const response = await fetch("/api/me/genres");
  if (!response.ok) return "/feed";
  const payload = await response.json();
  const chosen = (payload.genres as GenreOption[]).some((genre) => genre.selected);
  return chosen ? "/feed" : "/genres";
}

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

    if (!response.ok) {
      setBusy(false);
      setError(payload.error ?? "처리에 실패했습니다.");
      return;
    }

    if (mode === "signup" && !payload.signedIn) {
      // Confirm email 이 켜져 있으면 세션 없이 가입만 끝난다.
      setBusy(false);
      setNotice("가입이 완료되었습니다. 로그인해 주세요.");
      setMode("login");
      setPassword("");
      return;
    }

    // 가입과 동시에 세션이 생겼으면 바로 선호 장르로 (FR12).
    // 로그인이면 아직 안 골랐을 때만 보낸다. busy 는 이동할 때까지 풀지 않는다.
    router.replace(mode === "signup" ? "/genres" : await destinationAfterLogin());
  }

  return (
    <>
      <header className="header">
        <h1>CinéFile</h1>
      </header>

      <main className="main">
        <p className="display">{mode === "login" ? "로그인" : "회원가입"}</p>

        <form className="form" onSubmit={submit}>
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
              /* FR11 규칙은 가입할 때만 건다. 로그인에 걸면 규칙을 세우기 전에
                 만든 짧은 비밀번호로는 들어올 수 없게 된다. */
              minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : undefined}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                mode === "signup"
                  ? `영문과 숫자를 포함한 ${PASSWORD_MIN_LENGTH}자 이상`
                  : "비밀번호"
              }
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
