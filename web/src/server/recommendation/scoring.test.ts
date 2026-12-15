import { describe, expect, it } from "vitest";
import { followedRatingScore, genreMatchScore, recencyScore, totalScore } from "./scoring";

/**
 * FR51·53·54·55 의 점수식을 지킨다 (회귀 테스트).
 *
 * 맞춤 피드는 "AI 를 사용하지 않고 정해진 규칙으로 계산한다"가 요구사항이다(FR51).
 * 규칙이 글로만 있으면 바뀌어도 알아채기 어려워, 요구사항 문장을 그대로 기대값으로 적는다.
 */

describe("followedRatingScore — FR53", () => {
  it("팔로우한 회원들의 평균을 5로 나눈다", () => {
    expect(followedRatingScore(5, 3)).toBe(1);
    expect(followedRatingScore(4, 3)).toBeCloseTo(0.8, 10);
    expect(followedRatingScore(2.5, 3)).toBe(0.5);
  });

  it("팔로우 중 평가한 사람이 없으면 전체 평균을 쓴다", () => {
    expect(followedRatingScore(null, 4)).toBeCloseTo(0.8, 10);
  });

  it("평가가 전혀 없으면 0", () => {
    expect(followedRatingScore(null, null)).toBe(0);
  });

  it("팔로우 평균이 0 이면 전체 평균으로 넘어가지 않는다 — 0 은 '없음'이 아니다", () => {
    // ?? 가 아니라 || 를 쓰면 여기서 틀린다.
    expect(followedRatingScore(0, 5)).toBe(0);
  });
});

describe("genreMatchScore — FR54", () => {
  const 선호 = new Set(["drama", "thriller"]);

  it("관람 기록이 없는 신규 회원은 선호 장르만으로 계산된다", () => {
    // 비율 항이 0 이므로 선호하면 0.5, 아니면 0
    expect(genreMatchScore(["drama"], 선호, new Map(), 0)).toBe(0.5);
    expect(genreMatchScore(["comedy"], 선호, new Map(), 0)).toBe(0);
  });

  it("선호 장르이면서 관람 비율이 100% 면 1", () => {
    const counts = new Map([["drama", 10]]);
    expect(genreMatchScore(["drama"], 선호, counts, 10)).toBe(1);
  });

  it("선호 장르가 아니어도 관람 비율만큼은 점수가 난다", () => {
    const counts = new Map([["comedy", 4]]);
    // 0.5 * 0(선호 아님) + 0.5 * 0.4(비율) = 0.2
    expect(genreMatchScore(["comedy"], 선호, counts, 10)).toBeCloseTo(0.2, 10);
  });

  it("장르가 여럿이면 장르별 점수의 평균을 쓴다 (사용자 결정)", () => {
    const counts = new Map([["drama", 5]]);
    // drama: 0.5*1 + 0.5*0.5 = 0.75 / comedy: 0.5*0 + 0.5*0 = 0
    // 평균 = 0.375. 최댓값(0.75)을 쓰면 장르 하나만 맞아도 만점에 가까워진다.
    expect(genreMatchScore(["drama", "comedy"], 선호, counts, 10)).toBeCloseTo(0.375, 10);
  });

  it("장르를 모르는 영화는 0", () => {
    expect(genreMatchScore([], 선호, new Map(), 10)).toBe(0);
  });

  it("언제나 0~1 사이다", () => {
    const counts = new Map([["drama", 10], ["thriller", 10]]);
    const score = genreMatchScore(["drama", "thriller"], 선호, counts, 20);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });
});

describe("recencyScore — FR55", () => {
  const 기준 = new Date("2026-12-15T00:00:00Z");
  const 며칠전 = (days: number) => {
    const d = new Date(기준);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };

  it("개봉 30일 이내이면 1.0", () => {
    expect(recencyScore(며칠전(0), 기준)).toBe(1);
    expect(recencyScore(며칠전(29), 기준)).toBe(1);
  });

  it("30일이 지날 때마다 0.1씩 깎인다", () => {
    expect(recencyScore(며칠전(30), 기준)).toBeCloseTo(0.9, 10);
    expect(recencyScore(며칠전(59), 기준)).toBeCloseTo(0.9, 10);
    expect(recencyScore(며칠전(60), 기준)).toBeCloseTo(0.8, 10);
    expect(recencyScore(며칠전(300), 기준)).toBeCloseTo(0, 10);
  });

  it("아주 오래된 영화도 0 아래로 내려가지 않는다", () => {
    expect(recencyScore("1950-01-01", 기준)).toBe(0);
  });

  it("아직 개봉하지 않은 영화는 '30일 이내'와 같게 본다", () => {
    expect(recencyScore("2027-06-01", 기준)).toBe(1);
  });

  it("개봉일을 모르거나 형식이 틀리면 0", () => {
    expect(recencyScore(null, 기준)).toBe(0);
    expect(recencyScore("몰라요", 기준)).toBe(0);
  });
});

describe("totalScore — FR51 (0.5 × 팔로우 별점 + 0.3 × 장르 일치 + 0.2 × 최신성)", () => {
  it("세 항이 모두 1 이면 1", () => {
    expect(totalScore({ followedRating: 1, genreMatch: 1, recency: 1 })).toBeCloseTo(1, 10);
  });

  it("세 항이 모두 0 이면 0", () => {
    expect(totalScore({ followedRating: 0, genreMatch: 0, recency: 0 })).toBe(0);
  });

  it("가중치가 요구사항대로 붙는다", () => {
    expect(totalScore({ followedRating: 1, genreMatch: 0, recency: 0 })).toBeCloseTo(0.5, 10);
    expect(totalScore({ followedRating: 0, genreMatch: 1, recency: 0 })).toBeCloseTo(0.3, 10);
    expect(totalScore({ followedRating: 0, genreMatch: 0, recency: 1 })).toBeCloseTo(0.2, 10);
  });

  it("손으로 계산한 값과 맞는다 — 기생충 예시", () => {
    // 작업 중 손으로 검산했던 값 (작업로그 2026-11-26):
    // 0.5 × (4.2/5) + 0.3 × ((0.5 + 0.5 + 0) / 3) + 0.2 × 0 = 0.520
    const followedRating = followedRatingScore(4.2, null);
    const genreMatch = genreMatchScore(
      ["drama", "thriller", "comedy"],
      new Set(["drama", "thriller"]),
      new Map(),
      0,
    );
    const score = totalScore({ followedRating, genreMatch, recency: 0 });
    expect(score).toBeCloseTo(0.52, 10);
  });
});
