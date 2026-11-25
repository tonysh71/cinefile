"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, PlusIcon } from "./Icons";

/**
 * 보고싶어요 담기/빼기 토글 (FR38).
 * 담기 전에는 ＋, 담은 뒤에는 ✓ 로 바뀐다.
 */
export function WatchlistToggle({
  movieId,
  initial,
  label,
}: {
  movieId: string;
  initial: boolean;
  /** 아이콘 옆에 글자를 붙일지. 목록에서는 아이콘만 쓴다. */
  label?: boolean;
}) {
  const router = useRouter();
  const [added, setAdded] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const response = await fetch("/api/watchlist", {
      method: added ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ movieId }),
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (response.ok) setAdded(!added);
  }

  return (
    <button
      type="button"
      className={label ? "toggle-button wide" : "toggle-button"}
      aria-pressed={added}
      aria-label={added ? "보고싶어요에서 빼기" : "보고싶어요에 담기"}
      onClick={toggle}
      disabled={busy}
    >
      {added ? <CheckIcon /> : <PlusIcon />}
      {label && <span>{added ? "보고싶어요에 담김" : "보고싶어요"}</span>}
    </button>
  );
}
