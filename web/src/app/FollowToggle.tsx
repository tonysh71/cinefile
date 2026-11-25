"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, PlusIcon } from "./Icons";

/**
 * 팔로우 / 팔로우 취소 토글 (FR41).
 * 팔로우 전에는 ＋, 팔로우한 뒤에는 ✓ 로 바뀐다 (보고싶어요 토글과 같은 모양).
 * 자기 자신은 팔로우할 수 없으므로, 본인 프로필에서는 이 버튼을 아예 띄우지 않는다.
 */
export function FollowToggle({
  memberId,
  initial,
  onChange,
}: {
  memberId: string;
  initial: boolean;
  /** 팔로워 수를 함께 고쳐야 해서 결과를 올려 보낸다. */
  onChange?: (following: boolean) => void;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/members/${memberId}/follow`, {
      method: following ? "DELETE" : "POST",
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? "팔로우에 실패했습니다.");
      return;
    }

    setFollowing(!following);
    onChange?.(!following);
  }

  return (
    <>
      <button
        type="button"
        className="toggle-button wide"
        aria-pressed={following}
        aria-label={following ? "팔로우 취소" : "팔로우"}
        onClick={toggle}
        disabled={busy}
      >
        {following ? <CheckIcon /> : <PlusIcon />}
        <span>{following ? "팔로잉" : "팔로우"}</span>
      </button>
      {error && <p className="message message-error">{error}</p>}
    </>
  );
}
