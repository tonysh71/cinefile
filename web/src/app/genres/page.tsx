"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { GenreOption } from "@/shared/domain";
import { TabBar } from "../TabBar";

const MIN = 1;
const MAX = 5;

export default function GenresPage() {
  const router = useRouter();
  const [genres, setGenres] = useState<GenreOption[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/me/genres");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "장르를 불러오지 못했습니다.");
        return;
      }
      setGenres(payload.genres);
      setSelected(
        (payload.genres as GenreOption[]).filter((g) => g.selected).map((g) => g.id),
      );
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // 직전 상태를 함수 인자로 받는다. 클로저에 잡힌 selected 를 읽으면 빠르게 연속으로 누를 때
  // 앞의 선택이 덮어써진다 (리렌더 전에는 같은 값을 보기 때문).
  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= MAX) return current;
      return [...current, id];
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/me/genres", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ genreIds: selected }),
    });
    setBusy(false);

    if (!response.ok) {
      const payload = await response.json();
      setError(payload.error ?? "저장하지 못했습니다.");
      return;
    }
    router.replace("/feed");
  }

  const count = selected.length;

  return (
    <>
      <header className="screen-header">
        <span className="title">선호 장르</span>
      </header>

      <main className="content">
        <div className="field-label">
          <span className="name">좋아하는 장르</span>
          <span className="tag">
            {MIN}~{MAX}개 · {count}개 선택됨
          </span>
        </div>
        <p className="hint">고른 장르는 홈 피드를 구성하는 데 쓰입니다.</p>

        {genres === null && !error && <p className="empty">불러오는 중…</p>}

        {genres && (
          <div className="chip-row" style={{ marginTop: "var(--space-3)" }}>
            {genres.map((genre) => {
              const on = selected.includes(genre.id);
              return (
                <button
                  key={genre.id}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  disabled={!on && count >= MAX}
                  onClick={() => toggle(genre.id)}
                >
                  {genre.name}
                </button>
              );
            })}
          </div>
        )}

        {error && <p className="message message-error">{error}</p>}
      </main>

      <div className="footer">
        <button className="btn-primary" type="button" onClick={save} disabled={busy || count < MIN}>
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>

      <TabBar current="feed" />
    </>
  );
}
