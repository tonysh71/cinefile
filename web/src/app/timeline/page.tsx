"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { PublicReviewWithMovie } from "@/shared/domain";
import { PublicReviewCard } from "../PublicReviewCard";
import { TabBar } from "../TabBar";

/**
 * 타임라인 화면 (FR46).
 * 팔로우한 회원들의 최근 공개 리뷰를 시간 역순으로 모아 본다. 회원만 볼 수 있다.
 */
export default function TimelinePage() {
  const router = useRouter();
  const [reviews, setReviews] = useState<PublicReviewWithMovie[] | null>(null);
  const [followingCount, setFollowingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/timeline");
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "타임라인을 불러오지 못했습니다.");
        return;
      }
      setReviews(payload.reviews);
      setFollowingCount(payload.followingCount ?? 0);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <>
      <header className="screen-header">
        <span className="title">타임라인</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {reviews === null && !error && <p className="empty">불러오는 중…</p>}

        {/* 팔로우한 회원이 없는 것과, 팔로우했지만 아직 공개 리뷰가 없는 것은 다른 상태다. */}
        {reviews !== null && reviews.length === 0 && followingCount === 0 && (
          <p className="empty">
            아직 팔로우한 회원이 없습니다.
            <br />
            공개 리뷰의 작성자 이름을 눌러 프로필에서 팔로우해 보세요.
          </p>
        )}

        {reviews !== null && reviews.length === 0 && followingCount > 0 && (
          <p className="empty">
            팔로우한 회원이 아직 공개한 리뷰가 없습니다.
            <br />
            새 리뷰가 올라오면 여기에 모입니다.
          </p>
        )}

        {reviews !== null && reviews.length > 0 && (
          <ul className="list">
            {reviews.map((review) => (
              <PublicReviewCard key={review.id} review={review} movie={review.movie} />
            ))}
          </ul>
        )}
      </main>

      <TabBar current="timeline" />
    </>
  );
}
