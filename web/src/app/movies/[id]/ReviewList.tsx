"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicReview } from "@/shared/domain";
import { HeartIcon } from "../../Icons";
import { Stars } from "../../log/StarRating";
import { CommentThread } from "./CommentThread";

/** FR42 — 공개 리뷰 좋아요. 비어 있으면 선만, 누르면 안이 채워진다. */
function LikeButton({ review }: { review: PublicReview }) {
  const router = useRouter();
  const [liked, setLiked] = useState(review.likedByMe);
  const [count, setCount] = useState(review.likeCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const response = await fetch(`/api/reviews/${review.id}/like`, {
      method: liked ? "DELETE" : "POST",
    });
    setBusy(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) return;

    setLiked(!liked);
    setCount(count + (liked ? -1 : 1));
  }

  return (
    <button
      type="button"
      className="like-button"
      aria-pressed={liked}
      aria-label={liked ? "좋아요 취소" : "좋아요"}
      onClick={toggle}
      disabled={busy}
    >
      <HeartIcon filled={liked} />
      {count > 0 && <span>{count}</span>}
    </button>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  const [spoilerShown, setSpoilerShown] = useState(false);

  return (
    <li className="card">
      <span className="review-head">
        <span>
          <span className="review-author">{review.authorNickname}</span>
          <span className="card-meta" style={{ display: "block" }}>
            {review.watchedOn} 관람
          </span>
        </span>
        <span className="rating-row">
          <Stars value={review.rating} />
        </span>
      </span>

      {review.containsSpoiler && !spoilerShown ? (
        <button type="button" className="spoiler-cover" onClick={() => setSpoilerShown(true)}>
          스포일러가 포함된 리뷰입니다. 탭하면 보입니다.
        </button>
      ) : (
        <p className="review-text">{review.body}</p>
      )}

      <span className="review-foot">
        <LikeButton review={review} />
      </span>

      {/* FR42·43 — 댓글은 새 화면으로 나가지 않고 이 카드 안에서 펼친다. */}
      <CommentThread reviewId={review.id} />
    </li>
  );
}

export function ReviewList({ reviews }: { reviews: PublicReview[] }) {
  if (reviews.length === 0) {
    return <p className="empty">아직 공개된 리뷰가 없습니다.</p>;
  }

  return (
    <ul className="list">
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </ul>
  );
}
