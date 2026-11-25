import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  MemberId,
  Review,
  ScreeningFormat,
  ViewingChannel,
  ViewingRecord,
  ViewingRecordWithMovie,
  Visibility,
} from "@/shared/domain";
import { toTheater, type TheaterRow } from "@/server/theater/theater.repository";

interface RecordRow {
  id: string;
  movie_id: string;
  rating: number | string;
  watched_on: string;
  channel_kind: ViewingChannel["kind"];
  theater_id: string | null;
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
    tmdb_id: number | null;
    title: string;
    director: string;
    release_date: string | null;
    poster_path: string | null;
    overview: string | null;
    popularity: number;
  };
  // 1:0..1 관계라 Supabase 는 객체 또는 null 로 돌려준다.
  reviews: ReviewRow | ReviewRow[] | null;
  theaters: TheaterRow | TheaterRow[] | null;
}

const COLUMNS = "id, movie_id, rating, watched_on, channel_kind, theater_id, screening_format";
const REVIEW_COLUMNS = "id, body, contains_spoiler, visibility, moderation_state";
const THEATER_COLUMNS = "id, name, region_province, region_city, address, tags, booking_url";
const JOIN = `${COLUMNS}, movies ( id, tmdb_id, title, director, release_date, poster_path, overview, popularity ), reviews ( ${REVIEW_COLUMNS} ), theaters ( ${THEATER_COLUMNS} )`;

function first<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function toChannel(row: RecordRow): ViewingChannel {
  switch (row.channel_kind) {
    case "theater":
      return { kind: "theater", theaterId: row.theater_id, format: row.screening_format };
  }
}

function toRecord(row: RecordRow): ViewingRecord {
  return {
    id: row.id,
    movieId: row.movie_id,
    // numeric 은 드라이버에 따라 문자열로 올 수 있다.
    rating: Number(row.rating),
    watchedOn: row.watched_on,
    channel: toChannel(row),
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

function toJoined(row: RecordJoinRow): ViewingRecordWithMovie {
  const reviewRow = first(row.reviews);
  const theaterRow = first(row.theaters);
  return {
    ...toRecord(row),
    movie: {
      id: row.movies.id,
      tmdbId: row.movies.tmdb_id,
      title: row.movies.title,
      director: row.movies.director,
      releaseDate: row.movies.release_date,
      posterPath: row.movies.poster_path,
      overview: row.movies.overview,
      popularity: row.movies.popularity,
    },
    review: reviewRow ? toReview(reviewRow) : null,
    theater: theaterRow ? toTheater(theaterRow) : null,
  };
}

/** 관람 경로를 DB 칸으로 편다. 분기가 늘면 컴파일러가 여기를 짚어 준다. */
function channelToColumns(channel: ViewingChannel) {
  switch (channel.kind) {
    case "theater":
      return {
        channel_kind: "theater",
        theater_id: channel.theaterId,
        screening_format: channel.format,
      };
  }
}

export interface NewViewingRecord {
  memberId: MemberId;
  movieId: string;
  rating: number;
  watchedOn: string;
  channel: ViewingChannel;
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
          ...channelToColumns(input.channel),
        })
        .select(COLUMNS)
        .single();

      if (error) throw new Error(error.message);
      return toRecord(data as RecordRow);
    },

    async update(id: string, input: Omit<NewViewingRecord, "memberId" | "movieId">): Promise<void> {
      const { error } = await client
        .from("viewing_records")
        .update({
          rating: input.rating,
          watched_on: input.watchedOn,
          ...channelToColumns(input.channel),
        })
        .eq("id", id);

      if (error) throw new Error(error.message);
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

    /** 리뷰는 기록당 0개 또는 1개라, 내용이 비면 지우고 있으면 덮어쓴다. */
    async replaceReview(recordId: string, review: Omit<NewReview, "viewingRecordId"> | null) {
      if (!review) {
        const { error } = await client.from("reviews").delete().eq("viewing_record_id", recordId);
        if (error) throw new Error(error.message);
        return;
      }

      const { error } = await client.from("reviews").upsert(
        {
          viewing_record_id: recordId,
          body: review.body,
          contains_spoiler: review.containsSpoiler,
          visibility: review.visibility,
        },
        { onConflict: "viewing_record_id" },
      );
      if (error) throw new Error(error.message);
    },

    async deleteById(id: string): Promise<void> {
      const { error } = await client.from("viewing_records").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },

    /**
     * 본인 기록만. member_id 를 명시적으로 건다.
     * 공개 리뷰가 달린 기록은 RLS 가 다른 회원에게도 열어 주므로, RLS 에만 기대면
     * 남의 기록이 "내 기록"으로 섞여 들어온다.
     */
    async findById(id: string, memberId: string): Promise<ViewingRecordWithMovie | null> {
      const { data, error } = await client
        .from("viewing_records")
        .select(JOIN)
        .eq("id", id)
        .eq("member_id", memberId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ? toJoined(data as unknown as RecordJoinRow) : null;
    },

    async listByMember(memberId: string, limit: number): Promise<ViewingRecordWithMovie[]> {
      const { data, error } = await client
        .from("viewing_records")
        .select(JOIN)
        .eq("member_id", memberId)
        .order("watched_on", { ascending: false })
        .limit(limit);

      if (error) throw new Error(error.message);
      return (data as unknown as RecordJoinRow[]).map(toJoined);
    },

    async listByMonth(
      memberId: string,
      from: string,
      toExclusive: string,
    ): Promise<ViewingRecordWithMovie[]> {
      const { data, error } = await client
        .from("viewing_records")
        .select(JOIN)
        .eq("member_id", memberId)
        .gte("watched_on", from)
        .lt("watched_on", toExclusive)
        .order("watched_on", { ascending: true });

      if (error) throw new Error(error.message);
      return (data as unknown as RecordJoinRow[]).map(toJoined);
    },

    async countByYear(memberId: string, year: number): Promise<number> {
      const { count, error } = await client
        .from("viewing_records")
        .select("id", { count: "exact", head: true })
        .eq("member_id", memberId)
        .gte("watched_on", `${year}-01-01`)
        .lt("watched_on", `${year + 1}-01-01`);

      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  };
}

export type ViewingRecordRepository = ReturnType<typeof createViewingRecordRepository>;
