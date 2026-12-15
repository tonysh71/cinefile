"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Movie, PublicReview } from "@/shared/domain";
import { HeartIcon } from "./Icons";
import { Stars } from "./log/StarRating";
import { CommentThread } from "./CommentThread";
import { ReportButton } from "./ReportButton";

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

/**
 * 공개 리뷰 카드 하나.
 *
 * 영화 상세(FR24)·회원 프로필(FR45)·타임라인(FR46)이 같은 카드를 쓴다.
 * 화면마다 이미 아는 것은 숨긴다 — 영화 상세는 영화를, 프로필은 작성자를 다시 적지 않는다.
 */
export function PublicReviewCard({
  review,
  movie,
  showAuthor = true,
}: {
  review: PublicReview;
  /** 어떤 영화의 리뷰인지. 영화 상세에서는 화면 위에 이미 있어 넘기지 않는다. */
  movie?: Movie;
  /** 작성자 닉네임을 보여줄지. 회원 프로필에서는 그 회원의 리뷰뿐이라 끈다. */
  showAuthor?: boolean;
}) {
  const [spoilerShown, setSpoilerShown] = useState(false);

  return (
    <li className="card">
      <span className="review-head">
        <span>
          {showAuthor &&
            // FR15 — 탈퇴한 회원은 "탈퇴한 사용자"로만 보이고 프로필로 가지 않는다.
            (review.authorWithdrawn ? (
              <span className="review-author">{review.authorNickname}</span>
            ) : (
              <Link className="review-author link" href={`/members/${review.authorId}`}>
                {review.authorNickname}
              </Link>
            ))}
          <span className="card-meta" style={{ display: "block" }}>
            {review.watchedOn} 관람
          </span>
        </span>
        <span className="rating-row">
          <Stars value={review.rating} />
        </span>
      </span>

      {movie && (
        <Link className="review-movie" href={`/movies/${movie.id}`}>
          <span className="card-title">{movie.title}</span>
          <span className="card-meta">
            {movie.director}
            {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
          </span>
        </Link>
      )}

      {review.containsSpoiler && !spoilerShown ? (
        <button type="button" className="spoiler-cover" onClick={() => setSpoilerShown(true)}>
          스포일러가 포함된 리뷰입니다. 탭하면 보입니다.
        </button>
      ) : (
        <p className="review-text">{review.body}</p>
      )}

      <span className="review-foot">
        <LikeButton review={review} />
        {/* FR71 — 남의 리뷰만 신고할 수 있다. */}
        {!review.mine && <ReportButton targetType="review" targetId={review.id} />}
      </span>

      {/* FR42 — 댓글은 카드에 딸린다. 영화 상세·프로필·타임라인 어디서든 같은 모양으로 보인다. */}
      <CommentThread reviewId={review.id} />
    </li>
  );
}
