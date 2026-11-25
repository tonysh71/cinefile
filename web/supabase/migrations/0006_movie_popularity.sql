-- 검색 정렬용 인기도 (FR21)
--
-- 제목이 똑같은 영화가 여럿일 때(올드보이 2003/리메이크, 버닝 2018/동명 영화) 개봉일로
-- 가르면 최신작이 1위가 된다. TMDB 의 popularity 로 가르면 널리 알려진 쪽이 앞에 온다.

alter table public.movies
    add column popularity real not null default 0;

-- 인자가 하나 늘어 기존 함수를 대체한다. 같은 이름의 다른 시그니처가 남지 않도록 먼저 지운다.
drop function if exists public.upsert_movie(integer, text, text, date, text, text);

create function public.upsert_movie(
    p_tmdb_id      integer,
    p_title        text,
    p_director     text,
    p_release_date date,
    p_poster_path  text,
    p_overview     text,
    p_popularity   real
)
returns public.movies
language plpgsql
security definer
set search_path = ''
as $$
declare
    saved public.movies;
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

    return saved;
end;
$$;

grant execute on function
    public.upsert_movie(integer, text, text, date, text, text, real)
    to anon, authenticated;

-- 이미 저장된 영화는 popularity 가 0 이라 정렬이 고쳐지지 않는다.
-- 지금 들어 있는 영화는 전부 개발 중 검색으로 들어온 것이고 이를 참조하는 기록도 없으므로,
-- 비우고 다음 검색 때 인기도와 함께 다시 받게 한다.
delete from public.viewing_records
where movie_id in (select id from public.movies where popularity = 0);

delete from public.movies where popularity = 0;
