"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { MemberProfile, PublicReviewWithMovie } from "@/shared/domain";
import { FollowToggle } from "../../FollowToggle";
import { PublicReviewCard } from "../../PublicReviewCard";

/**
 * 회원 프로필 화면 (FR45).
 * 공개된 관람 기록과 리뷰만 보인다 — 비공개 기록은 서버가 애초에 내려주지 않는다.
 * 비회원도 볼 수 있고, 팔로우 버튼을 누르면 로그인 화면으로 간다 (FR41).
 */
export function MemberProfileView({ id }: { id: string }) {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [reviews, setReviews] = useState<PublicReviewWithMovie[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch(`/api/members/${id}`);
      const payload = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "프로필을 불러오지 못했습니다.");
        return;
      }
      setProfile(payload.profile);
      setReviews(payload.reviews ?? []);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  /** 팔로우를 누르면 팔로워 수도 같이 움직여야 한다. */
  function applyFollow(following: boolean) {
    setProfile((current) =>
      current === null
        ? current
        : {
            ...current,
            followedByMe: following,
            followerCount: current.followerCount + (following ? 1 : -1),
          },
    );
  }

  return (
    <>
      <header className="screen-header">
        <button className="back" type="button" onClick={() => router.back()}>
          ‹
        </button>
        <span className="title">프로필</span>
      </header>

      <main className="content">
        {error && <p className="message message-error">{error}</p>}
        {!profile && !error && <p className="empty">불러오는 중…</p>}

        {profile && (
          <>
            <div className="profile-head">
              <span className="profile-nickname">{profile.nickname}</span>
              {profile.bio ? (
                <p className="profile-bio">{profile.bio}</p>
              ) : (
                <p className="profile-bio empty-bio">소개글이 없습니다.</p>
              )}
              <span className="profile-counts">
                <span>
                  팔로워 <strong>{profile.followerCount}</strong>
                </span>
                <span>
                  팔로잉 <strong>{profile.followingCount}</strong>
                </span>
              </span>
            </div>

            {/* 자기 자신은 팔로우할 수 없고(FR41), 탈퇴한 회원도 팔로우 대상이 아니다(FR15). */}
            {!profile.isMe && !profile.withdrawn && (
              <div className="block">
                <FollowToggle
                  memberId={profile.id}
                  initial={profile.followedByMe}
                  onChange={applyFollow}
                />
              </div>
            )}

            <div className="block">
              <div className="field-label">
                <span className="name">공개된 관람 기록</span>
                <span className="tag">{reviews.length}건</span>
              </div>

              {reviews.length === 0 ? (
                <p className="empty">공개된 관람 기록이 없습니다.</p>
              ) : (
                <ul className="list">
                  {reviews.map((review) => (
                    <PublicReviewCard
                      key={review.id}
                      review={review}
                      movie={review.movie}
                      showAuthor={false}
                    />
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}
