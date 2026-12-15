import { describe, expect, it } from "vitest";
import { Policy, isValidPassword, isValidRating, isValidWatchedOn } from "./policy";

/**
 * 요구사항의 수치·정책이 코드에 그대로 들어 있는지 지킨다 (회귀 테스트).
 *
 * 이 파일이 막으려는 것은 버그가 아니라 **요구사항과의 어긋남**이다.
 * 누군가 Policy 의 숫자를 바꾸면 요구사항 문서를 함께 고쳐야 하는데,
 * 코드만 고치고 지나가는 일을 여기서 걸러 낸다. 그래서 각 기대값에 FR 번호를 적는다.
 */

describe("Policy — 요구사항에 명시된 수치", () => {
  it("FR31 별점은 0.5점 단위로 0.5~5.0점", () => {
    expect(Policy.ratingMin).toBe(0.5);
    expect(Policy.ratingMax).toBe(5.0);
    expect(Policy.ratingStep).toBe(0.5);
  });

  it("FR33 리뷰는 최대 2,000자", () => {
    expect(Policy.reviewMaxLength).toBe(2_000);
  });

  it("FR42 댓글은 최대 500자", () => {
    expect(Policy.commentMaxLength).toBe(500);
  });

  it("FR34 사진은 최대 4장, 장당 10MB, JPG·PNG", () => {
    expect(Policy.photoMaxCount).toBe(4);
    expect(Policy.photoMaxByteCount).toBe(10 * 1_024 * 1_024);
    expect(Policy.photoAllowedMimeTypes).toEqual(["image/jpeg", "image/png"]);
  });

  it("FR12 선호 장르는 1개 이상 5개 이하", () => {
    expect(Policy.preferredGenreMin).toBe(1);
    expect(Policy.preferredGenreMax).toBe(5);
  });

  it("FR52 피드는 추천 점수 상위 20편", () => {
    expect(Policy.feedSize).toBe(20);
  });

  it("FR39 통계의 자주 간 극장은 상위 5곳", () => {
    expect(Policy.frequentTheaterCount).toBe(5);
  });

  it("FR72 서로 다른 회원 3건이 쌓이면 임시 숨김", () => {
    expect(Policy.autoHideReportThreshold).toBe(3);
  });

  it("FR51 추천 점수 가중치는 0.5 / 0.3 / 0.2 이고 합이 1", () => {
    const { followedRating, genreMatch, recency } = Policy.feedWeights;
    expect(followedRating).toBe(0.5);
    expect(genreMatch).toBe(0.3);
    expect(recency).toBe(0.2);
    expect(followedRating + genreMatch + recency).toBeCloseTo(1, 10);
  });

  it("FR11 닉네임은 1~20자, 비밀번호는 8자 이상", () => {
    expect(Policy.nicknameMinLength).toBe(1);
    expect(Policy.nicknameMaxLength).toBe(20);
    expect(Policy.passwordMinLength).toBe(8);
  });
});

describe("isValidRating — FR31", () => {
  it("0.5 단위 값을 받는다", () => {
    for (const value of [0.5, 1, 2.5, 4.5, 5]) {
      expect(isValidRating(value)).toBe(true);
    }
  });

  it("0.5 단위가 아니면 거른다", () => {
    for (const value of [0.1, 1.2, 3.7, 4.25]) {
      expect(isValidRating(value)).toBe(false);
    }
  });

  it("범위를 벗어나면 거른다 — 0점은 '평가 안 함'이지 별점이 아니다", () => {
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating(-1)).toBe(false);
  });

  it("숫자가 아닌 값은 거른다", () => {
    expect(isValidRating(Number.NaN)).toBe(false);
    expect(isValidRating(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("4.5 처럼 부동소수점으로 표현되는 값도 정확히 판정한다", () => {
    // 0.1 단위였다면 0.1 + 0.2 !== 0.3 같은 오차가 생긴다.
    // 0.5 는 2의 거듭제곱의 역수라 배수 판정이 정확하다 (policy.ts 주석).
    expect(isValidRating(0.1 + 0.4)).toBe(true);
    expect(isValidRating(1.5 + 3.0)).toBe(true);
  });
});

describe("isValidPassword — FR11 (영문과 숫자를 포함한 8자 이상)", () => {
  it("영문과 숫자를 모두 포함한 8자 이상을 받는다", () => {
    expect(isValidPassword("abcdefg1")).toBe(true);
    expect(isValidPassword("Password123!")).toBe(true);
  });

  it("8자 미만이면 거른다", () => {
    expect(isValidPassword("abcde12")).toBe(false);
  });

  it("숫자가 없으면 거른다", () => {
    expect(isValidPassword("abcdefgh")).toBe(false);
  });

  it("영문이 없으면 거른다", () => {
    expect(isValidPassword("12345678")).toBe(false);
    expect(isValidPassword("비밀번호12345")).toBe(false);
  });

  it("기호는 요구사항이 요구하지도 금지하지도 않아 막지 않는다", () => {
    expect(isValidPassword("ab!@#$12")).toBe(true);
  });

  it("빈 값은 거른다", () => {
    expect(isValidPassword("")).toBe(false);
  });
});

describe("isValidWatchedOn — 관람일은 날짜만 쓴다", () => {
  it("YYYY-MM-DD 를 받는다", () => {
    expect(isValidWatchedOn("2026-12-15")).toBe(true);
    expect(isValidWatchedOn("2000-01-01")).toBe(true);
  });

  it("형식이 다르면 거른다", () => {
    for (const value of ["2026/12/15", "26-12-15", "2026-12-15T00:00:00Z", ""]) {
      expect(isValidWatchedOn(value)).toBe(false);
    }
  });

  it("형식은 맞지만 없는 날짜는 거른다", () => {
    expect(isValidWatchedOn("2026-13-01")).toBe(false);
    expect(isValidWatchedOn("2026-02-30")).toBe(false);
  });
});
