-- 슬라이스 1 — 관람 기록 작성 화면을 목업대로 완성하기 위한 스키마
-- FR32(상영 포맷) · FR33(리뷰·스포일러) · FR35(공개 범위)
-- 극장(FR32의 극장 부분)과 사진(FR34)은 각각 별도 슬라이스에서 추가한다.

-- 상영 포맷 — FR32에서 선택 입력이므로 null 을 허용한다.
alter table public.viewing_records
    add column screening_format text
        check (screening_format in ('standard', 'imax', '4dx', 'screenx'));

-- 리뷰 — FR33에서 선택 입력이고, 관람 기록 1건에 0개 또는 1개다.
create table public.reviews (
    id                uuid primary key default gen_random_uuid(),
    viewing_record_id uuid not null unique
        references public.viewing_records (id) on delete cascade,
    -- FR33 — 최대 2,000자
    body              text not null check (char_length(body) between 1 and 2000),
    contains_spoiler  boolean not null default false,
    -- FR35 — 공개 / 비공개 두 가지뿐이다
    visibility        text not null default 'private'
        check (visibility in ('public', 'private')),
    -- FR72·73 — 신고 처리로 시스템·관리자가 바꾸는 값. 작성자가 정하지 않는다.
    moderation_state  text not null default 'visible'
        check (moderation_state in ('visible', 'temporarily_hidden', 'hidden')),
    created_at        timestamptz not null default now()
);

alter table public.reviews enable row level security;

-- 본인이 쓴 관람 기록에 달린 리뷰만 다룰 수 있다.
-- 다른 회원의 공개 리뷰 조회(FR45)는 타임라인 슬라이스에서 정책을 따로 추가한다.
create policy reviews_own on public.reviews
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

grant select, insert, update, delete on public.reviews to authenticated;
