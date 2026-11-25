"use client";

import type { PublicReview } from "@/shared/domain";
import { PublicReviewCard } from "../../PublicReviewCard";

/**
 * FR24 — 영화 상세의 공개 리뷰 목록.
 * 카드는 프로필(FR45)·타임라인(FR46)과 같은 것을 쓴다. 여기서는 영화가 이미 화면에 있어
 * 영화를 넘기지 않고, 작성자 닉네임을 눌러 그 회원의 프로필로 간다.
 */
export function ReviewList({ reviews }: { reviews: PublicReview[] }) {
  if (reviews.length === 0) {
    return <p className="empty">아직 공개된 리뷰가 없습니다.</p>;
  }

  return (
    <ul className="list">
      {reviews.map((review) => (
        <PublicReviewCard key={review.id} review={review} />
      ))}
    </ul>
  );
}
