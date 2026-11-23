import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  MemberId,
  Review,
  ScreeningFormat,
  ViewingRecord,
  ViewingRecordWithMovie,
  Visibility,
} from "@/shared/domain";

interface RecordRow {
  id: string;
  movie_id: string;
  rating: number | string;
  watched_on: string;
  screening_format: ScreeningFormat | null;
}

interface ReviewRow {
  id: string;
  body: string;
  contains_spoiler: boolean;
  visibility: Visibility;
  moderation_state: Review["moderationState"];
}

interface RecordJoinRow extends RecordRow {
  movies: {
    id: string;
    title: string;
    director: string;
    release_date: string | null;
    poster_path: string | null;
  };
  // 1:0..1 관계라 Supabase 는 객체 또는 null 로 돌려준다.
  reviews: ReviewRow | ReviewRow[] | null;
}

const COLUMNS = "id, movie_id, rating, watched_on, screening_format";
const REVIEW_COLUMNS = "id, body, contains_spoiler, visibility, moderation_state";

function toRecord(row: RecordRow): ViewingRecord {
  return {
    id: row.id,
    movieId: row.movie_id,
    // numeric 은 드라이버에 따라 문자열로 올 수 있다.
    rating: Number(row.rating),
    watchedOn: row.watched_on,
    screeningFormat: row.screening_format,
  };
}

function toReview(row: ReviewRow): Review {
  return {
    id: row.id,
    body: row.body,
    containsSpoiler: row.contains_spoiler,
    visibility: row.visibility,
    moderationState: row.moderation_state,
  };
}

export interface NewViewingRecord {
  memberId: MemberId;
  movieId: string;
  rating: number;
  watchedOn: string;
  screeningFormat: ScreeningFormat | null;
}

export interface NewReview {
  viewingRecordId: string;
  body: string;
  containsSpoiler: boolean;
  visibility: Visibility;
}

export function createViewingRecordRepository(client: SupabaseClient) {
  return {
    async insert(input: NewViewingRecord): Promise<ViewingRecord> {
      const { data, error } = await client
        .from("viewing_records")
        .insert({
          member_id: input.memberId,
          movie_id: input.movieId,
          rating: input.rating,
          watched_on: input.watchedOn,
          screening_format: input.screeningFormat,
        })
        .select(COLUMNS)
        .single();

      if (error) throw new Error(error.message);
      return toRecord(data as RecordRow);
    },

    async insertReview(input: NewReview): Promise<void> {
      const { error } = await client.from("reviews").insert({
        viewing_record_id: input.viewingRecordId,
        body: input.body,
        contains_spoiler: input.containsSpoiler,
        visibility: input.visibility,
      });

      if (error) throw new Error(error.message);
    },

    async deleteById(id: string): Promise<void> {
      const { error } = await client.from("viewing_records").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },

    /** 본인 기록만 돌아온다 — RLS가 member_id를 거른다. */
    async listByMember(limit: number): Promise<ViewingRecordWithMovie[]> {
      const { data, error } = await client
        .from("viewing_records")
        .select(
          `${COLUMNS}, movies ( id, title, director, release_date, poster_path ), reviews ( ${REVIEW_COLUMNS} )`,
        )
        .order("watched_on", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data as unknown as RecordJoinRow[]).map((row) => {
        const reviewRow = Array.isArray(row.reviews) ? (row.reviews[0] ?? null) : row.reviews;
        return {
          ...toRecord(row),
          movie: {
            id: row.movies.id,
            title: row.movies.title,
            director: row.movies.director,
            releaseDate: row.movies.release_date,
            posterPath: row.movies.poster_path,
          },
          review: reviewRow ? toReview(reviewRow) : null,
        };
      });
    },
  };
}

export type ViewingRecordRepository = ReturnType<typeof createViewingRecordRepository>;
