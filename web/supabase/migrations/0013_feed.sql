-- 맞춤 피드 (FR12·51~55)
--
-- FR51 추천 점수 = 0.5 × 팔로우 별점 점수 + 0.3 × 선호 장르 일치도 + 0.2 × 최신성
-- FR52 후보는 "관람 기록을 남기지 않은 영화", 점수 상위 20편
-- FR53 팔로우 별점 점수 = 팔로우한 회원들의 별점 평균 ÷ 5
--      (팔로우 중 평가자가 없으면 전체 회원 평균, 평가가 전혀 없으면 0)
-- FR54 장르 일치도 = 0.5 × (선호 장르에 포함되면 1) + 0.5 × (내 관람 기록 중 그 장르 비율)
-- FR55 최신성 = 개봉 30일 이내 1.0, 이후 30일마다 0.1 감소, 최소 0

-- ---------------------------------------------------------------------------
-- member_genres — 선호 장르 (FR12: 1개 이상 5개 이하)
-- 개수 제한은 요구사항의 정책이라 service 에서 검사한다.
-- DB 에서는 "같은 장르를 두 번 고를 수 없다"만 보장한다.
-- ---------------------------------------------------------------------------
create table public.member_genres (
    member_id uuid not null references public.members (id) on delete cascade,
    genre_id  uuid not null references public.genres (id) on delete cascade,
    primary key (member_id, genre_id)
);

alter table public.member_genres enable row level security;

create policy member_genres_select_own on public.member_genres
    for select using (auth.uid() = member_id);

create policy member_genres_write_own on public.member_genres
    for all
    using (auth.uid() = member_id)
    with check (auth.uid() = member_id);

grant select, insert, update, delete on public.member_genres to authenticated;

-- ---------------------------------------------------------------------------
-- feed_scores — 미리 계산한 추천 점수
--
-- 도메인 모델에는 없던 테이블이다. 피드 응답 평균 2초(NFR-1)를 지키려고 점수를 미리
-- 계산해 두기로 한 설계 결정의 결과다. 피드는 이 표를 읽기만 한다.
-- 지금은 피드를 열 때 계산하고, 매일 04:00 재계산(FR56)은 Cron 슬라이스에서 붙인다.
-- ---------------------------------------------------------------------------
create table public.feed_scores (
    member_id     uuid not null references public.members (id) on delete cascade,
    movie_id      uuid not null references public.movies (id) on delete cascade,
    score         real not null,
    calculated_at timestamptz not null default now(),
    primary key (member_id, movie_id)
);

create index feed_scores_member_score_idx
    on public.feed_scores (member_id, score desc);

alter table public.feed_scores enable row level security;

create policy feed_scores_select_own on public.feed_scores
    for select using (auth.uid() = member_id);

create policy feed_scores_write_own on public.feed_scores
    for all
    using (auth.uid() = member_id)
    with check (auth.uid() = member_id);

grant select, insert, update, delete on public.feed_scores to authenticated;

-- ---------------------------------------------------------------------------
-- FR53 의 입력값 — 영화별 "팔로우한 회원들의 별점 평균" 과 "전체 평균"
--
-- 둘 다 다른 회원의 관람 기록을 읽어야 하는데 RLS 가 막는다. 평균만 돌려주는
-- security definer 함수로 둔다. 개별 기록은 나가지 않는다.
--
-- 회원 id 를 인자로 받지 않고 auth.uid() 를 쓴다. 인자로 받으면 남의 id 를 넣어
-- 그 사람의 팔로우 관계가 섞인 평균을 알아낼 수 있기 때문이다.
-- 전체 회원 재계산(FR56, Cron)은 그때 별도 경로로 만든다.
-- ---------------------------------------------------------------------------
create function public.feed_rating_inputs()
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
            where f.follower_id = auth.uid()
              and vr.movie_id = m.id
        ),
        (
            select avg(vr2.rating)
            from public.viewing_records vr2
            where vr2.movie_id = m.id
        )
    from public.movies m;
$$;

grant execute on function public.feed_rating_inputs() to authenticated;

-- ---------------------------------------------------------------------------
-- FR54 의 입력값 — 내 관람 기록의 장르 분포
-- 본인 기록만 세므로 auth.uid() 로 고정한다.
-- ---------------------------------------------------------------------------
create function public.my_genre_counts()
returns table (genre_id uuid, watched_count bigint)
language sql
security definer
stable
set search_path = ''
as $$
    select mg.genre_id, count(*)
    from public.viewing_records vr
    join public.movie_genres mg on mg.movie_id = vr.movie_id
    where vr.member_id = auth.uid()
    group by mg.genre_id;
$$;

grant execute on function public.my_genre_counts() to authenticated;
