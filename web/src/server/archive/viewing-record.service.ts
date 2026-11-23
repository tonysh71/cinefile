import type { MemberId, ViewingRecord, ViewingRecordWithMovie } from "@/shared/domain";
import { isValidRating, isValidWatchedOn, Policy } from "@/server/shared/policy";
import type { ViewingRecordRepository } from "./viewing-record.repository";

const LIST_LIMIT = 100;

export type ViewingRecordErrorCode =
  | "INVALID_RATING"
  | "INVALID_WATCHED_ON"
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
}

export function createViewingRecordService(repository: ViewingRecordRepository) {
  return {
    /** FR31 — 영화·별점·관람일로 기록을 만든다. FR36에 따라 재관람도 별도 기록으로 쌓인다. */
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

      return repository.insert({
        memberId,
        movieId: input.movieId,
        rating,
        watchedOn: input.watchedOn,
      });
    },

    async listMine(): Promise<ViewingRecordWithMovie[]> {
      return repository.listByMember(LIST_LIMIT);
    },
  };
}
