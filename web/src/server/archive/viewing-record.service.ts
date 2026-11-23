import type {
  MemberId,
  ScreeningFormat,
  ViewingRecord,
  ViewingRecordWithMovie,
  Visibility,
} from "@/shared/domain";
import { isValidRating, isValidWatchedOn, Policy } from "@/server/shared/policy";
import type { ViewingRecordRepository } from "./viewing-record.repository";

const LIST_LIMIT = 100;
const SCREENING_FORMATS: ScreeningFormat[] = ["standard", "imax", "4dx", "screenx"];
const VISIBILITIES: Visibility[] = ["public", "private"];

export type ViewingRecordErrorCode =
  | "INVALID_RATING"
  | "INVALID_WATCHED_ON"
  | "INVALID_SCREENING_FORMAT"
  | "INVALID_VISIBILITY"
  | "REVIEW_TOO_LONG"
  | "MOVIE_REQUIRED";

export class ViewingRecordError extends Error {
  constructor(
    readonly code: ViewingRecordErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ViewingRecordError";
  }
}

export interface ViewingRecordInput {
  movieId: unknown;
  rating: unknown;
  watchedOn: unknown;
  screeningFormat: unknown;
  review: unknown;
}

interface ValidatedReview {
  body: string;
  containsSpoiler: boolean;
  visibility: Visibility;
}

export function createViewingRecordService(repository: ViewingRecordRepository) {
  function validateReview(raw: unknown): ValidatedReview | null {
    if (raw === null || raw === undefined) return null;
    const review = raw as Record<string, unknown>;

    const body = typeof review.body === "string" ? review.body.trim() : "";
    if (body.length === 0) return null;

    if (body.length > Policy.reviewMaxLength) {
      throw new ViewingRecordError(
        "REVIEW_TOO_LONG",
        `리뷰는 최대 ${Policy.reviewMaxLength.toLocaleString("ko-KR")}자까지 쓸 수 있습니다.`,
      );
    }

    const visibility = review.visibility;
    if (typeof visibility !== "string" || !VISIBILITIES.includes(visibility as Visibility)) {
      throw new ViewingRecordError("INVALID_VISIBILITY", "공개 범위가 올바르지 않습니다.");
    }

    return {
      body,
      containsSpoiler: review.containsSpoiler === true,
      visibility: visibility as Visibility,
    };
  }

  return {
    /**
     * FR31~33·35 — 영화·별점·관람일로 기록을 만들고, 리뷰가 있으면 함께 저장한다.
     * FR36에 따라 재관람도 별도 기록으로 쌓인다.
     */
    async create(input: ViewingRecordInput, memberId: MemberId): Promise<ViewingRecord> {
      if (typeof input.movieId !== "string" || input.movieId.length === 0) {
        throw new ViewingRecordError("MOVIE_REQUIRED", "영화를 선택해 주세요.");
      }

      const rating = Number(input.rating);
      if (!isValidRating(rating)) {
        throw new ViewingRecordError(
          "INVALID_RATING",
          `별점은 ${Policy.ratingMin}점부터 ${Policy.ratingMax}점까지 ${Policy.ratingStep}점 단위로 입력합니다.`,
        );
      }

      if (typeof input.watchedOn !== "string" || !isValidWatchedOn(input.watchedOn)) {
        throw new ViewingRecordError("INVALID_WATCHED_ON", "관람일을 올바르게 입력해 주세요.");
      }

      let screeningFormat: ScreeningFormat | null = null;
      if (input.screeningFormat !== null && input.screeningFormat !== undefined) {
        if (
          typeof input.screeningFormat !== "string" ||
          !SCREENING_FORMATS.includes(input.screeningFormat as ScreeningFormat)
        ) {
          throw new ViewingRecordError(
            "INVALID_SCREENING_FORMAT",
            "상영 포맷이 올바르지 않습니다.",
          );
        }
        screeningFormat = input.screeningFormat as ScreeningFormat;
      }

      const review = validateReview(input.review);

      const record = await repository.insert({
        memberId,
        movieId: input.movieId,
        rating,
        watchedOn: input.watchedOn,
        screeningFormat,
      });

      if (review) {
        try {
          await repository.insertReview({ viewingRecordId: record.id, ...review });
        } catch (error) {
          // 리뷰만 실패하면 리뷰 없는 기록이 남아 사용자가 쓴 글이 사라진 것처럼 보인다.
          // 트랜잭션을 쓸 수 없는 경로라 기록을 되돌려 입력을 통째로 실패시킨다.
          await repository.deleteById(record.id);
          throw error;
        }
      }

      return record;
    },

    async listMine(): Promise<ViewingRecordWithMovie[]> {
      return repository.listByMember(LIST_LIMIT);
    },
  };
}
