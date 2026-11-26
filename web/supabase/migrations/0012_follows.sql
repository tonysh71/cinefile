-- 팔로우 (FR41) · 회원 프로필 (FR45) · 타임라인 (FR46)
--
-- FR41 "회원은 다른 회원을 팔로우하거나 팔로우를 취소할 수 있다."
-- FR45 "사용자는 회원의 프로필에서 공개된 관람 기록과 리뷰를 볼 수 있다."
-- FR46 "회원은 팔로우한 회원들의 최근 공개 리뷰를 시간 역순으로 모아 보는 타임라인을 볼 수 있다."
--
-- FR45·46 이 읽는 리뷰·관람 기록의 공개 정책은 0009·0010 에서 이미 열어 두었다.
-- 여기서 새로 만드는 것은 "누가 누구를 팔로우하는가" 한 가지다.

-- ---------------------------------------------------------------------------
-- members.bio — 소개글 (FR14)
-- 회원 프로필 화면이 닉네임과 함께 보여준다. 프로필 수정 화면은 다른 슬라이스라
-- 지금은 읽기만 한다. 길이 제한은 요구사항에 수치가 없어 걸지 않는다.
-- ---------------------------------------------------------------------------
alter table public.members
    add column bio text;

-- ---------------------------------------------------------------------------
-- follows — 팔로우 (FR41)
--
-- 팔로우는 한쪽 방향이다. A→B 가 있어도 B→A 는 따로 있어야 한다.
-- 같은 상대를 두 번 팔로우할 수는 없으므로 두 식별자의 짝을 기본 키로 둔다
-- (좋아요 review_likes 와 같은 모양).
-- 자기 자신은 팔로우할 수 없다 — DB 제약과 service 양쪽에서 막는다.
-- ---------------------------------------------------------------------------
create table public.follows (
    follower_id uuid not null references public.members (id) on delete cascade,
    followee_id uuid not null references public.members (id) on delete cascade,
    created_at  timestamptz not null default now(),
    primary key (follower_id, followee_id),
    constraint follows_not_self check (follower_id <> followee_id)
);

-- "내가 팔로우한 사람들" — 타임라인(FR46)이 매번 쓰는 조회다.
create index follows_follower_idx on public.follows (follower_id);
-- "이 회원을 팔로우한 사람 수" — 프로필(FR45)의 팔로워 수.
create index follows_followee_idx on public.follows (followee_id);

alter table public.follows enable row level security;

-- 팔로워·팔로잉 수는 비회원도 프로필에서 볼 수 있어야 하므로 읽기는 전부 연다.
-- 이 정책은 다른 테이블을 조회하지 않는다 — 0010 에서 터진 정책 간 재귀를 만들지 않기 위함이다.
create policy follows_select_all on public.follows
    for select using (true);

-- 팔로우하고 취소하는 것은 본인(팔로우하는 쪽)만.
create policy follows_insert_own on public.follows
    for insert with check (auth.uid() = follower_id);

create policy follows_delete_own on public.follows
    for delete using (auth.uid() = follower_id);

grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
