-- RLS 정책 무한 재귀 수정
--
-- 0009 에서 두 정책이 서로를 참조하게 만들었다.
--   viewing_records 정책 → reviews 를 조회 ("공개 리뷰가 달렸는가")
--   reviews 정책        → viewing_records 를 조회 ("내 기록인가")
-- 각 조회가 상대 테이블의 정책을 다시 평가하면서 고리가 생겨
-- "infinite recursion detected in policy for relation viewing_records" 가 났다.
--
-- 두 판정을 security definer 함수로 빼낸다. 함수 안의 조회는 RLS 를 거치지 않으므로
-- 고리가 끊긴다. 함수가 돌려주는 것은 참/거짓뿐이라 다른 회원의 데이터가 노출되지 않는다.

create function public.owns_viewing_record(p_record_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1 from public.viewing_records
        where id = p_record_id and member_id = auth.uid()
    );
$$;

create function public.has_public_review(p_record_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1 from public.reviews
        where viewing_record_id = p_record_id
          and visibility = 'public'
          and moderation_state = 'visible'
    );
$$;

grant execute on function public.owns_viewing_record(uuid) to anon, authenticated;
grant execute on function public.has_public_review(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 정책을 함수 기반으로 다시 만든다.
-- ---------------------------------------------------------------------------
drop policy if exists reviews_select_public_or_own on public.reviews;
drop policy if exists reviews_write_own on public.reviews;

create policy reviews_select_public_or_own on public.reviews
    for select using (
        (visibility = 'public' and moderation_state = 'visible')
        or public.owns_viewing_record(viewing_record_id)
    );

create policy reviews_write_own on public.reviews
    for all
    using (public.owns_viewing_record(viewing_record_id))
    with check (public.owns_viewing_record(viewing_record_id));

drop policy if exists viewing_records_select_with_public_review on public.viewing_records;

create policy viewing_records_select_with_public_review on public.viewing_records
    for select using (public.has_public_review(id));
