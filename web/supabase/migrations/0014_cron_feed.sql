-- 전체 회원 추천 점수 재계산 (FR56)
--
-- FR56 "SystemTimer 는 매일 새벽 4시에 전체 회원의 추천 점수를 다시 계산한다"
-- NFR-1 "추천 점수는 요청 시점이 아니라 SystemTimer 가 미리 계산해 둔다"
--
-- 0013 이 남겨 둔 숙제다. 거기서 FR53·FR54 의 입력값 함수를 auth.uid() 로 고정했는데,
-- Cron 에는 로그인 세션이 없어 auth.uid() 가 null 이라 그대로는 쓸 수 없다.
--
-- 회원 id 를 인자로 받는 짝을 따로 만든다. 0013 이 인자를 받지 않은 이유는
-- "남의 id 를 넣어 그 사람의 팔로우 관계가 섞인 평균을 알아낼 수 있어서" 였다.
-- 그래서 이 함수들은 **service_role 에만** 실행 권한을 준다. authenticated 에는 주지 않는다.
-- service_role 키는 서버에만 있고 브라우저로 나가지 않는다.

-- ---------------------------------------------------------------------------
-- FR53 입력값 — 영화별 "그 회원이 팔로우한 사람들의 별점 평균" 과 "전체 평균"
-- 0013 의 feed_rating_inputs() 와 같은 질의이고, auth.uid() 자리만 인자로 바뀐다.
-- ---------------------------------------------------------------------------
create function public.feed_rating_inputs_for(p_member_id uuid)
returns table (movie_id uuid, followed_average numeric, overall_average numeric)
language sql
security definer
stable
set search_path = ''
as $$
    select
        m.id,
        (
            select avg(vr.rating)
            from public.viewing_records vr
            join public.follows f on f.followee_id = vr.member_id
            where f.follower_id = p_member_id
              and vr.movie_id = m.id
        ),
        (
            select avg(vr2.rating)
            from public.viewing_records vr2
            where vr2.movie_id = m.id
        )
    from public.movies m;
$$;

revoke execute on function public.feed_rating_inputs_for(uuid) from public;
grant execute on function public.feed_rating_inputs_for(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- FR54 입력값 — 그 회원의 관람 기록 장르 분포
-- 0013 의 my_genre_counts() 와 같은 질의이고, auth.uid() 자리만 인자로 바뀐다.
-- ---------------------------------------------------------------------------
create function public.genre_counts_for(p_member_id uuid)
returns table (genre_id uuid, watched_count bigint)
language sql
security definer
stable
set search_path = ''
as $$
    select mg.genre_id, count(*)
    from public.viewing_records vr
    join public.movie_genres mg on mg.movie_id = vr.movie_id
    where vr.member_id = p_member_id
    group by mg.genre_id;
$$;

revoke execute on function public.genre_counts_for(uuid) from public;
grant execute on function public.genre_counts_for(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Cron 이 건드리는 표의 권한을 명시한다.
-- service_role 은 RLS 를 지나치지만 GRANT 는 별개의 검사다 (0002 에서 배운 것).
-- Supabase 가 기본으로 주고 있더라도 저장소만 보고 알 수 있게 적어 둔다.
-- ---------------------------------------------------------------------------
grant select on public.members to service_role;
grant select on public.movies, public.movie_genres, public.member_genres to service_role;
grant select on public.viewing_records, public.follows to service_role;
grant select, insert, delete on public.feed_scores to service_role;
