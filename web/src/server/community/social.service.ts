import type { MemberProfile, PublicReviewWithMovie } from "@/shared/domain";
import type { MemberRepository } from "@/server/account/member.repository";
import type { FollowRepository } from "./follow.repository";
import type { ReviewRepository } from "./review.repository";

// 한 번에 보여주는 리뷰 수. 요구사항에 수치가 없어 정책(policy.ts)이 아니라 여기 둔다.
const PROFILE_REVIEW_LIMIT = 50;
const TIMELINE_LIMIT = 50;

export type SocialErrorCode = "SELF_FOLLOW" | "MEMBER_NOT_FOUND" | "WITHDRAWN_MEMBER";

export class SocialError extends Error {
  constructor(
    readonly code: SocialErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SocialError";
  }
}

export interface ProfileView {
  profile: MemberProfile;
  /** FR45 — 공개된 관람 기록과 리뷰. 공개 리뷰가 달린 기록만 공개된 기록이다(0009). */
  reviews: PublicReviewWithMovie[];
}

export interface TimelineView {
  reviews: PublicReviewWithMovie[];
  /** 0 이면 "팔로우한 회원이 없다"는 안내를 띄운다 — 리뷰가 0건인 것과 구분해야 한다. */
  followingCount: number;
}

/**
 * 소셜 서브시스템의 도메인 규칙 (FR41·45·46).
 *
 * 세 기능이 같은 규칙 두 개를 공유해 한 service 에 묶었다.
 *   - 자기 자신은 팔로우할 수 없다 (FR41)
 *   - 남에게 보이는 것은 공개 리뷰뿐이고, 탈퇴한 회원은 "탈퇴한 사용자"다 (FR15·35·45)
 * repository 는 주입받는다. 회원 조회는 회원 관리 서브시스템의 것이라 타입만 가져온다.
 */
export function createSocialService(
  members: MemberRepository,
  follows: FollowRepository,
  reviews: ReviewRepository,
) {
  /** 좋아요 수와 내가 눌렀는지를 목록에 채운다 (FR42, 영화 상세와 같은 방식). */
  async function fillLikes(
    list: PublicReviewWithMovie[],
    viewerId: string | null,
  ): Promise<PublicReviewWithMovie[]> {
    const likes = await reviews.likesFor(
      list.map((review) => review.id),
      viewerId,
    );
    for (const review of list) {
      const like = likes.get(review.id);
      review.likeCount = like?.count ?? 0;
      review.likedByMe = like?.liked ?? false;
      // FR71 — 본인 리뷰에는 신고 버튼을 붙이지 않는다.
      review.mine = viewerId !== null && review.authorId === viewerId;
    }
    return list;
  }

  return {
    /**
     * FR45 — 회원 프로필. 비회원도 볼 수 있어 `viewerId` 가 null 일 수 있다.
     * 본인 프로필이면 팔로우 버튼을 숨기기 위해 `isMe` 를 올려 보낸다.
     */
    async profile(memberId: string, viewerId: string | null): Promise<ProfileView> {
      const member = await members.findById(memberId);
      if (!member) {
        throw new SocialError("MEMBER_NOT_FOUND", "회원을 찾을 수 없습니다.");
      }

      const withdrawn = member.accountStatus === "withdrawn";
      const counts = await follows.counts(memberId);
      const isMe = viewerId === memberId;
      const followedByMe =
        viewerId !== null && !isMe ? await follows.isFollowing(viewerId, memberId) : false;

      const list = await reviews.publicByMembers([memberId], PROFILE_REVIEW_LIMIT);

      return {
        profile: {
          id: member.id,
          // FR15 — 탈퇴한 회원은 공개 기록에서 "탈퇴한 사용자"로 보인다.
          nickname: withdrawn ? "탈퇴한 사용자" : member.nickname,
          withdrawn,
          // 탈퇴한 회원의 소개글은 더 이상 그 사람의 말이 아니므로 내리지 않는다.
          bio: withdrawn ? null : member.bio,
          followerCount: counts.followers,
          followingCount: counts.following,
          followedByMe,
          isMe,
        },
        reviews: await fillLikes(list, viewerId),
      };
    },

    /** FR46 — 팔로우한 회원들의 최근 공개 리뷰를 시간 역순으로. 팔로우가 없으면 빈 목록이다. */
    async timeline(viewerId: string): Promise<TimelineView> {
      const followeeIds = await follows.followeeIds(viewerId);
      const list = await reviews.publicByMembers(followeeIds, TIMELINE_LIMIT);

      return {
        reviews: await fillLikes(list, viewerId),
        followingCount: followeeIds.length,
      };
    },

    /** FR41 — 팔로우. 자기 자신은 팔로우할 수 없다. */
    async follow(followerId: string, followeeId: string): Promise<void> {
      if (followerId === followeeId) {
        throw new SocialError("SELF_FOLLOW", "자기 자신은 팔로우할 수 없습니다.");
      }

      const member = await members.findById(followeeId);
      if (!member) {
        throw new SocialError("MEMBER_NOT_FOUND", "회원을 찾을 수 없습니다.");
      }
      // FR15 — 탈퇴한 회원은 더 이상 기록을 남기지 않으므로 팔로우 대상이 아니다.
      if (member.accountStatus === "withdrawn") {
        throw new SocialError("WITHDRAWN_MEMBER", "탈퇴한 회원은 팔로우할 수 없습니다.");
      }

      await follows.follow(followerId, followeeId);
    },

    /** FR41 — 팔로우 취소. 팔로우하지 않은 상태로 취소해도 결과가 같아 오류로 보지 않는다. */
    async unfollow(followerId: string, followeeId: string): Promise<void> {
      await follows.unfollow(followerId, followeeId);
    },
  };
}

export type SocialService = ReturnType<typeof createSocialService>;
