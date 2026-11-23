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
  title: string;
  director: string;
  releaseDate: string | null;
  posterPath: string | null;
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

export interface ViewingRecord {
  id: ViewingRecordId;
  movieId: MovieId;
  rating: number;
  watchedOn: string;
  screeningFormat: ScreeningFormat | null;
}

export interface ViewingRecordWithMovie extends ViewingRecord {
  movie: Movie;
  review: Review | null;
}

// 관람 경로(극장 / OTT)는 극장·상영 포맷 칸이 생기는 슬라이스에서 아래 형태로 추가한다.
//   type ViewingChannel =
//     | { kind: "theater"; theaterId: string | null; format: ScreeningFormat | null }
//     | { kind: "ott"; platformId: string }
// 지금은 저장하는 값이 없어 타입을 미리 만들지 않는다.
