-- 공개 리뷰 열람 (FR24·FR35) 과 좋아요 (FR42)
--
-- 지금까지는 모든 기록·리뷰가 본인에게만 보였다. FR24 의 "공개 리뷰 목록"을 위해
-- 공개로 설정된 리뷰에 한해 다른 사용자도 읽을 수 있게 연다.

-- ---------------------------------------------------------------------------
-- 회원 — 닉네임은 공개 리뷰 작성자를 보여주려면 필요하다.
-- 이 테이블에는 이메일·비밀번호가 없다(Supabase Auth 가 갖는다).
-- ---------------------------------------------------------------------------
drop policy if exists members_select_own on public.members;

create policy members_select_all on public.members
    for select using (true);

grant select on public.members to anon;

-- ---------------------------------------------------------------------------
-- 리뷰 — 본인 것이거나, 공개 + 숨겨지지 않은 리뷰면 읽을 수 있다.
-- FR35(공개/비공개)와 FR72·73(노출 상태)이 둘 다 통과해야 한다.
-- ---------------------------------------------------------------------------
drop policy if exists reviews_own on public.reviews;

create policy reviews_select_public_or_own on public.reviews
    for select using (
        (visibility = 'public' and moderation_state = 'visible')
        or exists (
            select 1 from public.viewing_records r
            where r.id = reviews.viewing_record_id and r.member_id = auth.uid()
        )
    );

-- 쓰기는 본인 기록에 달린 리뷰만. (읽기와 달리 공개 여부는 상관없다.)
create policy reviews_write_own on public.reviews
    for all
    using (
        exists (
            select 1 from public.viewing_records r
            where r.id = reviews.viewing_record_id and r.member_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1 from public.viewing_records r
            where r.id = reviews.viewing_record_id and r.member_id = auth.uid()
        )
    );

grant select on public.reviews to anon;

-- ---------------------------------------------------------------------------
-- 관람 기록 — 공개 리뷰가 달린 기록은 별점·관람일을 함께 보여줘야 하므로 읽기를 연다.
-- 리뷰를 비공개로 두면 기록도 다시 가려진다.
-- ---------------------------------------------------------------------------
create policy viewing_records_select_with_public_review on public.viewing_records
    for select using (
        exists (
            select 1 from public.reviews rv
            where rv.viewing_record_id = viewing_records.id
              and rv.visibility = 'public'
              and rv.moderation_state = 'visible'
        )
    );

grant select on public.viewing_records to anon;

-- ---------------------------------------------------------------------------
-- 좋아요 (FR42)
-- 요구사항에 좋아요 자체의 데이터(누른 시각 등)가 없어 두 식별자의 짝으로만 둔다.
-- ---------------------------------------------------------------------------
create table public.review_likes (
    review_id uuid not null references public.reviews (id) on delete cascade,
    member_id uuid not null references public.members (id) on delete cascade,
    primary key (review_id, member_id)
);

create index review_likes_review_idx on public.review_likes (review_id);

alter table public.review_likes enable row level security;

-- 좋아요 수를 보여주려면 누구나 읽을 수 있어야 한다.
create policy review_likes_select_all on public.review_likes
    for select using (true);

-- 누르고 취소하는 것은 본인 것만.
create policy review_likes_insert_own on public.review_likes
    for insert with check (auth.uid() = member_id);

create policy review_likes_delete_own on public.review_likes
    for delete using (auth.uid() = member_id);

grant select on public.review_likes to anon, authenticated;
grant insert, delete on public.review_likes to authenticated;

-- ---------------------------------------------------------------------------
-- FR24 — 평균 별점
-- 비공개 기록까지 포함한 전체 평균이어야 하므로 RLS 를 우회하는 집계 함수로 둔다.
-- 개별 기록은 내주지 않고 평균과 개수만 돌려준다.
-- ---------------------------------------------------------------------------
create function public.movie_rating_stats(p_movie_id uuid)
returns table (average numeric, count bigint)
language sql
security definer
set search_path = ''
as $$
    select round(avg(rating), 1), count(*)
    from public.viewing_records
    where movie_id = p_movie_id;
$$;

grant execute on function public.movie_rating_stats(uuid) to anon, authenticated;
