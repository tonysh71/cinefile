-- TMDB 연동 (FR22·23)
--
-- 시드 영화 10편과 그 영화를 참조하는 테스트 기록을 지우고, 앞으로는 TMDB 에서 가져온
-- 영화만 남긴다. 시드는 개봉일이 대략값이라 TMDB 데이터와 섞이면 같은 영화가 둘이 된다.
--
-- 주의: 이 마이그레이션은 기록을 지운다. 지금 DB 에 있는 기록은 전부 개발 중 만든
-- 테스트 데이터라 괜찮지만, 실제 사용자가 생긴 뒤에는 이런 마이그레이션을 쓰지 않는다.

-- 같은 영화를 두 번 저장하지 않기 위한 외부 식별자.
alter table public.movies
    add column tmdb_id integer unique;

-- 줄거리와 포스터를 TMDB 에서 받아 채운다.
alter table public.movies
    add column overview text;

-- 시드 영화를 참조하는 기록부터 지운다 (movies.id 는 on delete restrict 라 순서가 중요하다).
-- 리뷰는 viewing_records 에 cascade 로 걸려 있어 함께 지워진다.
delete from public.viewing_records
where movie_id in (select id from public.movies where tmdb_id is null);

delete from public.movies where tmdb_id is null;

-- ---------------------------------------------------------------------------
-- FR23 — 외부 API 조회 결과를 내부 DB 에 저장한다.
--
-- movies 는 읽기만 열려 있다(RLS + GRANT SELECT). 저장을 위해 앱에 service_role 키를
-- 쥐여주면 DB 전체에 대한 쓰기 권한이 생기므로, 대신 "영화 한 건 upsert" 만 하는
-- security definer 함수를 둔다. 쓰기 경로가 이 함수 하나로 좁혀진다.
--
-- tmdb_id 가 같으면 덮어쓴다. 같은 영화가 두 번 저장되지 않는다.
-- ---------------------------------------------------------------------------
create function public.upsert_movie(
    p_tmdb_id      integer,
    p_title        text,
    p_director     text,
    p_release_date date,
    p_poster_path  text,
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
    insert into public.movies (tmdb_id, title, director, release_date, poster_path, overview)
    values (p_tmdb_id, p_title, p_director, p_release_date, p_poster_path, p_overview)
    on conflict (tmdb_id) do update
        set title        = excluded.title,
            director     = excluded.director,
            release_date = excluded.release_date,
            poster_path  = excluded.poster_path,
            overview     = excluded.overview
    returning * into saved;

    return saved;
end;
$$;

-- 비회원도 영화를 검색할 수 있어야 하므로(요구사항: 비회원은 조회 가능) anon 에도 연다.
grant execute on function public.upsert_movie(integer, text, text, date, text, text)
    to anon, authenticated;
