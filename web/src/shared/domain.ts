// 화면과 서버가 함께 쓰는 도메인 타입.
// DB의 snake_case는 repository에서 camelCase로 바꿔 들어온다.

export type MemberId = string;
export type MovieId = string;
export type ViewingRecordId = string;

export type AccountStatus = "active" | "withdrawn";

export interface Member {
  id: MemberId;
  nickname: string;
  accountStatus: AccountStatus;
}

export interface Movie {
  id: MovieId;
  /** TMDB 식별자. 시드로 들어온 영화에는 없다. */
  tmdbId: number | null;
  title: string;
  director: string;
  releaseDate: string | null;
  /** TMDB 가 주는 경로. 화면에서 이미지 CDN 접두사를 붙인다. */
  posterPath: string | null;
  overview: string | null;
  /** 검색 정렬용. 제목이 같은 영화들의 순서를 가른다. */
  popularity: number;
}

/** TMDB 가 내려주는 포스터 크기. 화면에 그리는 크기에 맞춰 고른다. */
export type PosterSize = "w92" | "w154" | "w185" | "w342";

/**
 * 포스터 경로를 이미지 주소로. 없으면 null 을 돌려 자리표시자를 쓰게 한다.
 * 달력처럼 작은 포스터를 수십 장 까는 화면은 w342 대신 작은 크기를 넘긴다.
 */
export function posterUrl(posterPath: string | null, size: PosterSize = "w342"): string | null {
  return posterPath ? `https://image.tmdb.org/t/p/${size}${posterPath}` : null;
}

/** FR32 — 상영 포맷 [일반, IMAX, 4DX, ScreenX]. 선택 입력이라 없을 수 있다. */
export type ScreeningFormat = "standard" | "imax" | "4dx" | "screenx";

export const SCREENING_FORMAT_LABELS: Record<ScreeningFormat, string> = {
  standard: "일반",
  imax: "IMAX",
  "4dx": "4DX",
  screenx: "ScreenX",
};

/** FR35 — 공개 범위는 두 가지뿐이다. */
export type Visibility = "public" | "private";

export type ModerationState = "visible" | "temporarily_hidden" | "hidden";

/** FR33 — 관람 기록의 선택 입력. 기록 1건에 0개 또는 1개. */
export interface Review {
  id: string;
  body: string;
  containsSpoiler: boolean;
  visibility: Visibility;
  moderationState: ModerationState;
}

/** FR24 — 영화 상세에 보이는 다른 회원의 공개 리뷰 */
export interface PublicReview {
  id: string;
  body: string;
  containsSpoiler: boolean;
  rating: number;
  watchedOn: string;
  authorId: string;
  authorNickname: string;
  /** FR15 — 탈퇴한 회원이면 닉네임이 "탈퇴한 사용자"로 바뀌고 프로필로 가는 길도 막는다. */
  authorWithdrawn: boolean;
  likeCount: number;
  likedByMe: boolean;
  /**
   * 내가 쓴 리뷰인지. 서버가 세션을 보고 채운다 (댓글의 `mine` 과 같은 방식).
   * 화면이 로그인 상태를 따로 알지 못해도 신고 버튼(FR71)을 어디에 붙일지 판단할 수 있다.
   * 비회원이 보면 항상 false 다.
   */
  mine: boolean;
}

/** FR24 — 영화의 평균 별점. 평가가 없으면 average 가 null. */
export interface MovieRatingStats {
  average: number | null;
  count: number;
}

/** 통계 항목 하나. `ratio` 는 0~1. */
export interface StatShare {
  label: string;
  count: number;
  ratio: number;
}

/** FR39 — 관람 통계 */
export interface ViewingStats {
  year: number;
  total: number;
  /** 자주 간 극장 상위 5곳. 극장을 적지 않은 기록은 빠진다. */
  topTheaters: StatShare[];
  /** 상영 포맷별 비율. 적지 않은 기록은 "미입력"으로 센다. */
  formats: StatShare[];
  /** 장르별 비율. 한 영화에 장르가 여럿이라 분모가 "장르 등장 횟수"다. */
  genres: StatShare[];
}

/** FR38 — 담아둔 상태 / 기록을 남겨 관람 완료로 바뀐 상태 */
export type WatchlistState = "want_to_watch" | "watched";

export interface WatchlistEntry {
  id: string;
  addedOn: string;
  state: WatchlistState;
  movie: Movie;
}

export type TheaterId = string;

/** FR64 — 극장 특성 태그 */
export const THEATER_TAGS = [
  "독립영화",
  "예술영화",
  "회고전",
  "고전 영화",
  "멀티플렉스",
] as const;

export type TheaterTag = (typeof THEATER_TAGS)[number];

export interface Theater {
  id: TheaterId;
  name: string;
  regionProvince: string;
  regionCity: string;
  address: string | null;
  tags: TheaterTag[];
  bookingUrl: string | null;
}

/**
 * 관람 경로 — 어디서 어떻게 봤는가.
 *
 * 극장Id와 상영 포맷을 `ViewingRecord` 가 직접 들고 있지 않고 여기로 묶은 이유는,
 * 그 둘이 "극장에서 봤다"에만 의미가 있기 때문이다. OTT 기록을 추가할 때 아래 분기를
 * 한 줄 열면 TypeScript 가 분기를 빠뜨린 곳을 모두 짚어 준다.
 *
 * 지금 OTT 용 타입을 미리 만들지는 않는다. 플랫폼별로 무엇을 기록할지는 그때 요구사항으로 정한다.
 */
export type ViewingChannel =
  | { kind: "theater"; theaterId: TheaterId | null; format: ScreeningFormat | null };
// 확장 예정: | { kind: "ott"; platformId: string }

export interface ViewingRecord {
  id: ViewingRecordId;
  movieId: MovieId;
  rating: number;
  watchedOn: string;
  channel: ViewingChannel;
}

export interface ViewingRecordWithMovie extends ViewingRecord {
  movie: Movie;
  review: Review | null;
  theater: Theater | null;
}

/** 관람 경로를 한 줄 설명으로. 분기가 늘면 여기도 컴파일러가 잡아 준다. */
export function describeChannel(
  channel: ViewingChannel,
  theater: Theater | null,
): string | null {
  switch (channel.kind) {
    case "theater": {
      const parts = [
        theater?.name,
        channel.format ? SCREENING_FORMAT_LABELS[channel.format] : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : null;
    }
  }
}

// 관람 경로(극장 / OTT)는 극장·상영 포맷 칸이 생기는 슬라이스에서 아래 형태로 추가한다.
//   type ViewingChannel =
//     | { kind: "theater"; theaterId: string | null; format: ScreeningFormat | null }
//     | { kind: "ott"; platformId: string }
// 지금은 저장하는 값이 없어 타입을 미리 만들지 않는다.

// ===== 팔로우 · 회원 프로필 · 타임라인 (FR41·45·46) =====

/** FR45 — 회원 프로필 화면의 머리말. 비회원도 볼 수 있다. */
export interface MemberProfile {
  id: MemberId;
  /** FR15 — 탈퇴한 회원은 "탈퇴한 사용자"로 들어온다. */
  nickname: string;
  withdrawn: boolean;
  /** FR14 — 소개글. 아직 쓰지 않았으면 null. */
  bio: string | null;
  followerCount: number;
  followingCount: number;
  /** 보는 사람이 이 회원을 팔로우했는지. 비회원이거나 본인 프로필이면 false. */
  followedByMe: boolean;
  /** 본인 프로필인지. 자기 자신은 팔로우할 수 없어 버튼을 숨긴다 (FR41). */
  isMe: boolean;
}

/**
 * FR45·46 — 어떤 영화의 리뷰인지까지 함께 보여주는 공개 리뷰.
 * 영화 상세(FR24)에서는 영화가 이미 화면에 있어 `PublicReview` 를 그대로 쓴다.
 */
export interface PublicReviewWithMovie extends PublicReview {
  movie: Movie;
}

// ---------------------------------------------------------------------------
// 댓글 (FR42·43)
// ---------------------------------------------------------------------------

/**
 * FR42 — 공개 리뷰에 달린 댓글 한 건.
 *
 * `mine` 은 서버가 세션을 보고 채운다. 화면이 로그인 상태를 따로 알지 못해도
 * 수정·삭제 버튼(FR43)을 어느 댓글에 붙일지 판단할 수 있게 하기 위해서다.
 */
export interface ReviewComment {
  id: string;
  reviewId: string;
  body: string;
  authorId: MemberId;
  authorNickname: string;
  /** ISO 문자열. 화면은 앞 10자(YYYY-MM-DD)만 쓴다. */
  createdAt: string;
  /** FR43 — 수정된 적이 없으면 null */
  editedAt: string | null;
  mine: boolean;
}

// ---------------------------------------------------------------------------
// 맞춤 피드 (FR12·51~55)
// ---------------------------------------------------------------------------

/** FR52 — 피드 한 줄. 점수는 화면에 보이지 않지만 순서를 설명할 수 있게 함께 내려준다. */
export interface FeedEntry {
  movie: Movie;
  score: number;
}

/** FR12 — 선호 장르 선택 화면이 쓰는 목록 */
export interface GenreOption {
  id: string;
  name: string;
  selected: boolean;
}

// ---------------------------------------------------------------------------
// 마이페이지 (FR14·15)
// ---------------------------------------------------------------------------

/** 마이페이지가 한 번에 받아오는 요약. 화면이 숫자마다 따로 부르지 않게 모았다. */
export interface MySummary {
  id: MemberId;
  nickname: string;
  bio: string | null;
  year: number;
  watchedThisYear: number;
  /** 아직 보지 않은 것만 센다 (관람 완료로 바뀐 항목 제외) */
  watchlistCount: number;
  followerCount: number;
  followingCount: number;
  /** FR74 — 마이페이지에 뱃지로 띄울 안 읽은 알림 수. */
  unreadNotificationCount: number;
}

/** FR71 — 신고 대상. 사진은 FR34 를 만들 때 쓴다 (지금은 화면에 없다). */
export type ReportTargetType = "review" | "comment" | "photo";

/** FR71 — 신고 사유 다섯 가지. 늘리려면 요구사항을 먼저 고친다. */
export type ReportReason = "abuse" | "spam" | "unmarked_spoiler" | "filming" | "other";

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  abuse: "욕설·혐오",
  spam: "스팸·광고",
  unmarked_spoiler: "스포일러 미표시",
  filming: "상영 화면 촬영",
  other: "기타",
};

/** 화면이 버튼을 그릴 때 쓰는 순서. 요구사항에 적힌 차례 그대로다. */
export const REPORT_REASONS: ReportReason[] = [
  "abuse",
  "spam",
  "unmarked_spoiler",
  "filming",
  "other",
];

// ---------------------------------------------------------------------------
// 관리자 (FR16·73)
// ---------------------------------------------------------------------------

/** FR16 — 관리자도 일반 회원을 겸한다. 역할만 다르다. */
export type MemberRole = "member" | "admin";

/** FR72·73 — 숨김 상태를 화면에 적을 때 쓰는 말. 타입은 위에 이미 있다. */
export const MODERATION_STATE_LABELS: Record<ModerationState, string> = {
  visible: "공개 중",
  temporarily_hidden: "임시 숨김",
  hidden: "숨김 확정",
};

/** FR73 — 숨김 확정 / 복구. */
export type ReportResolution = "upheld" | "dismissed";

export const REPORT_RESOLUTION_LABELS: Record<ReportResolution, string> = {
  upheld: "숨김 확정",
  dismissed: "복구",
};

/**
 * FR73 — 관리자 신고 목록의 한 줄.
 *
 * 신고 한 건이 아니라 **신고당한 글 하나**가 한 줄이다. 한 글에 신고가 3건 쌓였을 때
 * 하나는 숨기고 하나는 복구하는 결정은 말이 되지 않아, 글 단위로 모아 보여준다.
 */
export interface AdminReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  /** 미처리 신고 수. FR72 의 3건 기준과 같은 세는 방식(서로 다른 회원). */
  reportCount: number;
  /** 들어온 사유들. 같은 사유가 여러 번이면 한 번만 넣는다. */
  reasons: ReportReason[];
  /** 가장 오래된 미처리 신고 시각. 목록은 이 순서로 보여준다. */
  firstReportedAt: string;
  state: ModerationState;
  /** 신고당한 글의 내용. 관리자가 판단하려면 봐야 한다. */
  body: string;
  authorNickname: string;
}

// ---------------------------------------------------------------------------
// 알림 (FR74)
// ---------------------------------------------------------------------------

/**
 * 알림 종류. 지금은 신고 처리 결과뿐이다.
 * 표를 다시 만들지 않으려고 자리만 열어 뒀고, 다른 종류를 쓰는 코드는 없다.
 */
export type NotificationKind = "report_resolved";

/**
 * FR74 — 회원이 받은 알림 한 건.
 *
 * `Notification` 은 브라우저 표준 전역 타입이라 이름이 겹친다. 그래서 `App` 을 붙였다.
 */
export interface AppNotification {
  id: string;
  kind: NotificationKind;
  targetType: ReportTargetType;
  targetId: string;
  /** FR73 의 결정. 화면이 이 값으로 문구를 만든다. */
  resolution: ReportResolution | null;
  /** 아직 안 읽었으면 null. */
  readAt: string | null;
  createdAt: string;
}
