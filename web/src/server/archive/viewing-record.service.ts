import type {
  MemberId,
  ScreeningFormat,
  ViewingChannel,
  ViewingRecord,
  ViewingRecordWithMovie,
  Visibility,
} from "@/shared/domain";
import { isValidRating, isValidWatchedOn, Policy } from "@/server/shared/policy";
import type { ViewingRecordRepository } from "./viewing-record.repository";
import type { WatchlistRepository } from "./watchlist.repository";

const LIST_LIMIT = 100;
const SCREENING_FORMATS: ScreeningFormat[] = ["standard", "imax", "4dx", "screenx"];
const VISIBILITIES: Visibility[] = ["public", "private"];

export type ViewingRecordErrorCode =
  | "INVALID_RATING"
  | "INVALID_WATCHED_ON"
  | "INVALID_SCREENING_FORMAT"
  | "INVALID_CHANNEL"
  | "INVALID_VISIBILITY"
  | "INVALID_MONTH"
  | "REVIEW_TOO_LONG"
  | "MOVIE_REQUIRED"
  | "NOT_FOUND";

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
  channel: unknown;
  review: unknown;
}

interface ValidatedReview {
  body: string;
  containsSpoiler: boolean;
  visibility: Visibility;
}

function normalizeFormat(raw: unknown): ScreeningFormat | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string" || !SCREENING_FORMATS.includes(raw as ScreeningFormat)) {
    throw new ViewingRecordError("INVALID_SCREENING_FORMAT", "상영 포맷이 올바르지 않습니다.");
  }
  return raw as ScreeningFormat;
}

/**
 * 입력을 관람 경로로 바꾼다. 경로를 안 보내면 극장 관람으로 본다.
 * OTT 를 추가할 때 여기에 분기를 한 줄 더한다.
 */
function normalizeChannel(raw: unknown): ViewingChannel {
  const channel = (raw ?? {}) as Record<string, unknown>;
  const kind = channel.kind ?? "theater";

  if (kind !== "theater") {
    throw new ViewingRecordError("INVALID_CHANNEL", "관람 경로가 올바르지 않습니다.");
  }

  const theaterId = channel.theaterId;
  if (theaterId !== null && theaterId !== undefined && typeof theaterId !== "string") {
    throw new ViewingRecordError("INVALID_CHANNEL", "극장이 올바르지 않습니다.");
  }

  return {
    kind: "theater",
    theaterId: (theaterId as string | null | undefined) ?? null,
    format: normalizeFormat(channel.format),
  };
}

function normalizeRating(raw: unknown): number {
  const rating = Number(raw);
  if (!isValidRating(rating)) {
    throw new ViewingRecordError(
      "INVALID_RATING",
      `별점은 ${Policy.ratingMin}점부터 ${Policy.ratingMax}점까지 ${Policy.ratingStep}점 단위로 입력합니다.`,
    );
  }
  return rating;
}

function normalizeWatchedOn(raw: unknown): string {
  if (typeof raw !== "string" || !isValidWatchedOn(raw)) {
    throw new ViewingRecordError("INVALID_WATCHED_ON", "관람일을 올바르게 입력해 주세요.");
  }
  return raw;
}

export function createViewingRecordService(
  repository: ViewingRecordRepository,
  watchlist: WatchlistRepository,
) {
  async function findMine(id: string, memberId: MemberId): Promise<ViewingRecordWithMovie> {
    const record = await repository.findById(id, memberId);
    if (!record) {
      // RLS가 남의 기록을 내주지 않으므로, 없는 것과 권한 없는 것을 구분하지 않는다.
      throw new ViewingRecordError("NOT_FOUND", "기록을 찾을 수 없습니다.");
    }
    return record;
  }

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

      const rating = normalizeRating(input.rating);
      const watchedOn = normalizeWatchedOn(input.watchedOn);
      const channel = normalizeChannel(input.channel);
      const review = validateReview(input.review);

      const record = await repository.insert({
        memberId,
        movieId: input.movieId,
        rating,
        watchedOn,
        channel,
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

      // FR38 — 보고싶어요에 담아둔 영화면 '관람 완료'로 바꾼다.
      // 여기서 실패해도 기록 자체는 남겨야 하므로 입력을 되돌리지 않는다.
      try {
        await watchlist.markWatched(memberId, input.movieId);
      } catch (error) {
        console.error("보고싶어요 상태 전환 실패", error);
      }

      return record;
    },

    async listMine(memberId: MemberId): Promise<ViewingRecordWithMovie[]> {
      return repository.listByMember(memberId, LIST_LIMIT);
    },

    /** FR39 — 다이어리 캘린더는 월 단위로 읽는다. `month` 는 YYYY-MM. */
    async listByMonth(memberId: MemberId, month: string): Promise<ViewingRecordWithMovie[]> {
      const match = /^(\d{4})-(\d{2})$/.exec(month);
      if (!match) {
        throw new ViewingRecordError("INVALID_MONTH", "조회할 월이 올바르지 않습니다.");
      }

      const year = Number(match[1]);
      const monthIndex = Number(match[2]);
      if (monthIndex < 1 || monthIndex > 12) {
        throw new ViewingRecordError("INVALID_MONTH", "조회할 월이 올바르지 않습니다.");
      }

      const from = `${match[1]}-${match[2]}-01`;
      const nextYear = monthIndex === 12 ? year + 1 : year;
      const nextMonth = monthIndex === 12 ? 1 : monthIndex + 1;
      const toExclusive = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;

      return repository.listByMonth(memberId, from, toExclusive);
    },

    /** FR39 — 연도별 관람 편수 */
    async countByYear(memberId: MemberId, year: number): Promise<number> {
      if (!Number.isInteger(year) || year < 1900 || year > 2200) {
        throw new ViewingRecordError("INVALID_MONTH", "조회할 연도가 올바르지 않습니다.");
      }
      return repository.countByYear(memberId, year);
    },

    findMine,

    /** FR37 — 본인 기록 수정. 소유권은 RLS가 거른다. */
    async update(id: string, input: Omit<ViewingRecordInput, "movieId">, memberId: MemberId): Promise<void> {
      await findMine(id, memberId);

      const rating = normalizeRating(input.rating);
      const watchedOn = normalizeWatchedOn(input.watchedOn);
      const channel = normalizeChannel(input.channel);
      const review = validateReview(input.review);

      await repository.update(id, { rating, watchedOn, channel });
      await repository.replaceReview(id, review);
    },

    /** FR37 — 본인 기록 삭제. 리뷰는 on delete cascade 로 함께 지워진다. */
    async remove(id: string, memberId: MemberId): Promise<void> {
      await findMine(id, memberId);
      await repository.deleteById(id);
    },
  };
}
