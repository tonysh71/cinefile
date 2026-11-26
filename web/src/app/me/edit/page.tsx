"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const NICKNAME_MAX = 20;
const BIO_MAX = 200;

/** FR14 — 닉네임·소개글 수정. 프로필 사진은 Storage 가 필요해 사진 슬라이스에서 붙인다. */
export default function ProfileEditPage() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/me");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "내 정보를 불러오지 못했습니다.");
        return;
      }
      setNickname(payload.summary.nickname);
      setBio(payload.summary.bio ?? "");
      setLoaded(true);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const response = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, bio }),
    });
    setBusy(false);

    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "저장하지 못했습니다.");
      return;
    }
    router.replace("/me");
  }

  return (
    <form onSubmit={save} style={{ display: "contents" }}>
      <header className="screen-header">
        <Link className="back" href="/me">
          ‹
        </Link>
        <span className="title">프로필 수정</span>
      </header>

      <main className="content">
        {!loaded && !error && <p className="empty">불러오는 중…</p>}

        {loaded && (
          <>
            <div className="block">
              <div className="field-label">
                <label className="name" htmlFor="nickname">
                  닉네임
                </label>
                <span className="tag">필수 · 최대 {NICKNAME_MAX}자</span>
              </div>
              <input
                id="nickname"
                value={nickname}
                maxLength={NICKNAME_MAX}
                onChange={(event) => setNickname(event.target.value)}
                required
              />
            </div>

            <div className="block">
              <div className="field-label">
                <label className="name" htmlFor="bio">
                  소개글
                </label>
                <span className="tag">선택 · 최대 {BIO_MAX}자</span>
              </div>
              <textarea
                id="bio"
                value={bio}
                maxLength={BIO_MAX}
                onChange={(event) => setBio(event.target.value)}
                placeholder="어떤 영화를 좋아하는지 적어보세요"
              />
              <p className="char-count">
                {bio.length} / {BIO_MAX}
              </p>
            </div>

            <p className="hint">프로필 사진 변경은 사진 기능과 함께 추가할 예정입니다.</p>
          </>
        )}

        {error && <p className="message message-error">{error}</p>}
      </main>

      <div className="footer">
        <button className="btn-primary" type="submit" disabled={busy || !loaded}>
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}
