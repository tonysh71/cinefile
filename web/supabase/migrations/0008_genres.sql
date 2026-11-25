-- 장르 (FR39 장르별 비율, FR12 선호 장르, FR54 장르 일치도)
--
-- TMDB 상세 응답의 genres 를 저장한다. language=ko-KR 로 받으므로 이름이 한글이다.

create table public.genres (
    id      uuid primary key default gen_random_uuid(),
    tmdb_id integer not null unique,
    name    text not null
);

create table public.movie_genres (
    movie_id uuid not null references public.movies (id) on delete cascade,
    genre_id uuid not null references public.genres (id) on delete cascade,
    primary key (movie_id, genre_id)
);

create index movie_genres_genre_idx on public.movie_genres (genre_id);

alter table public.genres enable row level security;
alter table public.movie_genres enable row level security;

-- 영화 정보와 같은 성격이라 비회원도 읽는다.
create policy genres_select_all on public.genres for select using (true);
create policy movie_genres_select_all on public.movie_genres for select using (true);

grant select on public.genres to anon, authenticated;
grant select on public.movie_genres to anon, authenticated;

-- ---------------------------------------------------------------------------
-- upsert_movie 에 장르를 함께 저장한다.
-- 장르 테이블도 쓰기가 막혀 있으므로, 이 함수 안에서만 쓰도록 security definer 를 유지한다.
-- ---------------------------------------------------------------------------
drop function if exists public.upsert_movie(integer, text, text, date, text, text, real);

create function public.upsert_movie(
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
        set title        = excluded.title,
            director     = excluded.director,
            release_date = excluded.release_date,
            poster_path  = excluded.poster_path,
            overview     = excluded.overview,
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
