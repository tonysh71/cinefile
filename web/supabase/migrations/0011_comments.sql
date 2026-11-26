-- 댓글 (FR42·43)
--
-- FR42 — "회원은 다른 회원의 공개 리뷰에 좋아요와 댓글을 남길 수 있다. 댓글은 최대 500자이다."
-- FR43 — "회원은 본인이 작성한 댓글을 수정하거나 삭제할 수 있다."
--
-- 좋아요(0009)와 달리 댓글은 본문·작성 시각·수정 시각을 갖는 하나의 글이라 별도 테이블로 둔다.
-- 댓글이 달리는 대상은 리뷰다(관람 기록이 아니다). 비공개 리뷰에는 댓글을 달 수 없다.

-- ---------------------------------------------------------------------------
-- "이 리뷰가 지금 공개되어 있는가" 판정
--
-- 0010 에서 겪은 정책 무한 재귀를 피하려면 review_comments 정책이 reviews 를 직접
-- 조회하게 두지 않는 편이 안전하다. 같은 방식(security definer, search_path 비움,
-- 참/거짓만 반환)으로 판정을 함수로 빼낸다. 함수 안의 조회는 RLS 를 거치지 않으므로
-- 정책끼리 서로를 평가하는 고리가 생기지 않는다.
--
-- 0010 의 has_public_review(uuid) 는 인자가 "관람 기록 id" 라 여기서는 쓸 수 없다.
-- 여기 필요한 것은 "리뷰 id" 로 묻는 판정이다.
-- ---------------------------------------------------------------------------
create function public.review_is_public(p_review_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1 from public.reviews
        where id = p_review_id
          and visibility = 'public'
          and moderation_state = 'visible'
    );
$$;

grant execute on function public.review_is_public(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 댓글
-- ---------------------------------------------------------------------------
create table public.review_comments (
    id         uuid primary key default gen_random_uuid(),
    review_id  uuid not null references public.reviews (id) on delete cascade,
    member_id  uuid not null references public.members (id) on delete cascade,
    -- FR42 — 최대 500자. reviews.body 와 같은 방식으로 DB 에서도 막는다.
    -- 같은 값이 web/src/server/shared/policy.ts 의 commentMaxLength 에 있다.
    body       text not null check (char_length(body) between 1 and 500),
    -- FR71·72 — 댓글도 신고 대상이다. 신고 처리 슬라이스가 이 값을 바꾼다.
    -- 작성자가 정하는 값이 아니라 기본값 'visible' 로만 들어간다.
    moderation_state text not null default 'visible'
        check (moderation_state in ('visible', 'temporarily_hidden', 'hidden')),
    created_at timestamptz not null default now(),
    -- FR43 — 수정된 적이 없으면 null. 화면에서 "수정됨" 표시에 쓴다.
    updated_at timestamptz
);

-- 한 리뷰의 댓글을 쓴 순서대로 읽는다.
create index review_comments_review_idx on public.review_comments (review_id, created_at);

alter table public.review_comments enable row level security;

-- 읽기 — 공개 리뷰에 달린 숨겨지지 않은 댓글은 비회원도 볼 수 있다(공개 리뷰 조회와 같은 범위).
-- 본인 댓글은 리뷰가 비공개로 바뀌어도 본인에게는 보인다.
create policy review_comments_select_public_or_own on public.review_comments
    for select using (
        (moderation_state = 'visible' and public.review_is_public(review_id))
        or member_id = auth.uid()
    );

-- 쓰기 — FR42. 본인 이름으로, 지금 공개되어 있는 리뷰에만 달 수 있다.
create policy review_comments_insert_own on public.review_comments
    for insert with check (
        member_id = auth.uid()
        and public.review_is_public(review_id)
    );

-- 수정·삭제 — FR43. 본인이 쓴 댓글만.
create policy review_comments_update_own on public.review_comments
    for update using (member_id = auth.uid())
    with check (member_id = auth.uid());

create policy review_comments_delete_own on public.review_comments
    for delete using (member_id = auth.uid());

grant select on public.review_comments to anon, authenticated;
grant insert, delete on public.review_comments to authenticated;

-- 수정은 본문과 수정 시각에만 열어 둔다 (FR43).
-- moderation_state 는 신고 처리(FR72)가 바꾸는 값이라, 임시 숨김된 댓글의 작성자가
-- 스스로 다시 노출시키지 못하게 열 단위로 막는다.
grant update (body, updated_at) on public.review_comments to authenticated;
