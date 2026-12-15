// 요구사항에 명시된 수치·정책을 한곳에 모은다.
// 값마다 근거 FR을 적어 두고, 요구사항 문서를 고치지 않고는 바꾸지 않는다.

export const Policy = {
  /** FR31 — 별점은 0.5점 단위로 0.5~5.0점 */
  ratingMin: 0.5,
  ratingMax: 5.0,
  ratingStep: 0.5,

  /** FR33 — 리뷰 최대 2,000자 */
  reviewMaxLength: 2_000,

  /** FR42 — 댓글 최대 500자 */
  commentMaxLength: 500,

  /** FR34 — 사진 최대 4장, 장당 10MB, JPG·PNG */
  photoMaxCount: 4,
  photoMaxByteCount: 10 * 1_024 * 1_024,
  photoAllowedMimeTypes: ["image/jpeg", "image/png"],

  /** FR12 — 선호 장르 1개 이상 5개 이하 */
  preferredGenreMin: 1,
  preferredGenreMax: 5,

  /** FR52 — 피드에 추천 점수 상위 20편 */
  feedSize: 20,

  /** FR39 — 통계의 "자주 간 극장" 상위 5곳 */
  frequentTheaterCount: 5,

  /** FR72 — 서로 다른 회원 3건 누적 시 임시 숨김 */
  autoHideReportThreshold: 3,

  /** FR51 — 추천 점수 가중치. 운영 중 조정 가능한 설정값이라 기본값으로만 둔다. */
  feedWeights: { followedRating: 0.5, genreMatch: 0.3, recency: 0.2 },

  /** FR11 — 닉네임 길이. DB의 members.nickname check 제약과 같은 값이어야 한다. */
  nicknameMinLength: 1,
  nicknameMaxLength: 20,

  /** FR11 — 비밀번호는 영문과 숫자를 포함한 8자 이상 */
  passwordMinLength: 8,
} as const;

/** FR31 — 범위와 0.5 단위를 함께 본다. 0.5는 2의 거듭제곱의 역수라 배수 판정이 부동소수점에서도 정확하다. */
export function isValidRating(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (value < Policy.ratingMin || value > Policy.ratingMax) return false;
  return value * 2 === Math.floor(value * 2);
}

/**
 * FR11 — 길이와 "영문·숫자를 모두 포함"을 함께 본다.
 * 기호는 요구사항이 요구하지도 금지하지도 않아 막지 않는다.
 */
export function isValidPassword(value: string): boolean {
  if (value.length < Policy.passwordMinLength) return false;
  return /[A-Za-z]/.test(value) && /[0-9]/.test(value);
}

/** 관람일은 날짜만 쓴다 (YYYY-MM-DD). */
export function isValidWatchedOn(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;

  // "2026-02-30" 은 Invalid Date 가 아니라 3월 2일로 굴러간다. 그대로 두면 없는 날짜가
  // 관람일로 들어오고, date 컬럼에 넣는 순간 DB 가 거절해 500 이 된다.
  // 되돌려 비교해서 굴러간 값을 걸러 낸다.
  return parsed.toISOString().slice(0, 10) === value;
}
