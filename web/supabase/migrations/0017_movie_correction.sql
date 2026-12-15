-- 영화 정보 정정 (FR25)
--
-- FR25 관리자는 잘못된 영화 정보를 정정할 수 있다.
--
-- FR23 과 부딪히는 지점이 있다. FR23 은 외부 API 에서 받은 정보를 내부 DB 에 저장해
-- 이후 조회에 쓰는데, 0005~0008 의 upsert_movie 가 같은 tmdb_id 를 다시 만나면
-- title·director·release_date·overview 를 TMDB 값으로 **덮어쓴다.**
-- 그대로 두면 관리자가 정정해도 다음 TMDB 조회가 조용히 되돌려 놓는다.
--
-- 그래서 "정정된 영화"를 표시해 두고, upsert 가 그 영화의 정보 항목은 건드리지 않게 한다.
-- 관리자가 "TMDB 가 틀렸다"고 판단한 것이므로 TMDB 가 다시 이기면 안 된다.
--
-- popularity 와 poster_path 는 계속 갱신한다. 둘은 "정보"가 아니라 정렬 점수와 외부 이미지
-- 경로이고, 관리자가 고칠 수 있는 항목도 아니다.

-- ---------------------------------------------------------------------------
-- 1. 정정 흔적
-- ---------------------------------------------------------------------------
alter table public.movies
    add column corrected_at timestamptz,
    add column corrected_by uuid references public.members (id) on delete set null;

-- ---------------------------------------------------------------------------
-- 2. 정정 (FR25)
--
-- B1 과 같은 방식이다. movies 에 update 권한을 아무에게도 주지 않고, 함수가 스스로
-- is_admin() 을 확인한다. 서버의 관리자 검사가 틀려도 여기서 막힌다.
-- corrected_at 을 함수가 직접 찍으므로 호출자가 위조할 수 없다.
-- ---------------------------------------------------------------------------
create function public.correct_movie(
    p_movie_id     uuid,
    p_title        text,
    p_director     text,
    p_release_date date,
    p_overview     text
)
returns public.movies
language plpgsql
security definer
set search_path = ''
as $$
declare
    saved public.movies;
begin
    if not public.is_admin() then
        raise exception '관리자만 영화 정보를 정정할 수 있습니다';
    end if;

    if coalesce(btrim(p_title), '') = '' or coalesce(btrim(p_director), '') = '' then
        raise exception '제목과 감독은 비울 수 없습니다';
    end if;

    update public.movies
    set title        = btrim(p_title),
        director     = btrim(p_director),
        release_date = p_release_date,
        -- 줄거리는 비워 둘 수 있다. 빈 문자열은 null 로 눕힌다.
        overview     = nullif(btrim(coalesce(p_overview, '')), ''),
        corrected_at = now(),
        corrected_by = auth.uid()
    where id = p_movie_id
    returning * into saved;

    if not found then
        raise exception '영화를 찾을 수 없습니다';
    end if;

    return saved;
end;
$$;

revoke execute on function public.correct_movie(uuid, text, text, date, text) from public;
grant execute on function public.correct_movie(uuid, text, text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. upsert_movie 가 정정본을 덮지 않게 한다
--
-- 0008 의 정의를 그대로 가져오고 on conflict 절만 바꾼다. 인자와 이름이 같아
-- create or replace 로 대체한다 (호출하는 코드는 바뀌지 않는다).
-- ---------------------------------------------------------------------------
create or replace function public.upsert_movie(
    p_tmdb_id      integer,
    p_title        text,
    p_director     text,
    p_release_date date,
    p_poster_path  text,
    p_overview     text,
    p_popularity   real,
    p_genre_ids    integer[],
    p_genre_names  text[]
)
returns public.movies
language plpgsql
security definer
set search_path = ''
as $$
declare
    saved    public.movies;
    genre_id uuid;
    i        integer;
begin
    insert into public.movies
        (tmdb_id, title, director, release_date, poster_path, overview, popularity)
    values
        (p_tmdb_id, p_title, p_director, p_release_date, p_poster_path, p_overview, p_popularity)
    on conflict (tmdb_id) do update
        -- FR25 — 관리자가 정정한 영화의 정보 항목은 TMDB 가 덮지 않는다.
        set title        = case when public.movies.corrected_at is null
                                then excluded.title else public.movies.title end,
            director     = case when public.movies.corrected_at is null
                                then excluded.director else public.movies.director end,
            release_date = case when public.movies.corrected_at is null
                                then excluded.release_date else public.movies.release_date end,
            overview     = case when public.movies.corrected_at is null
                                then excluded.overview else public.movies.overview end,
            -- 포스터와 인기도는 정정 대상이 아니라 계속 갱신한다.
            poster_path  = excluded.poster_path,
            popularity   = excluded.popularity
    returning * into saved;

    -- 장르는 통째로 다시 쓴다. TMDB 에서 장르가 바뀌면 그대로 반영된다.
    delete from public.movie_genres where movie_id = saved.id;

    if p_genre_ids is not null then
        for i in 1 .. coalesce(array_length(p_genre_ids, 1), 0) loop
            insert into public.genres (tmdb_id, name)
            values (p_genre_ids[i], p_genre_names[i])
            on conflict (tmdb_id) do update set name = excluded.name
            returning id into genre_id;

            insert into public.movie_genres (movie_id, genre_id)
            values (saved.id, genre_id)
            on conflict do nothing;
        end loop;
    end if;

    return saved;
end;
$$;

grant execute on function
    public.upsert_movie(integer, text, text, date, text, text, real, integer[], text[])
    to anon, authenticated;
