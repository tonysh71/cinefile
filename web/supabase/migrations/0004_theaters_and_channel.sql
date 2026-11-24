-- 슬라이스 4a — 극장 데이터와 관람 경로(ViewingChannel)
-- FR32(극장 선택) · FR61(극장 목록) · FR62(태그·예매 링크)
-- 지도 화면(FR63~65)과 공공데이터 동기화(FR61·66)는 다음 슬라이스.

-- ---------------------------------------------------------------------------
-- theaters — 극장
-- 좌표·주소는 공공데이터 동기화 전까지 비어 있을 수 있어 null 을 허용한다.
-- 특성 태그와 예매 링크는 FR62에 따라 관리자가 넣는 값이라 동기화가 덮지 않는다.
-- ---------------------------------------------------------------------------
create table public.theaters (
    id              uuid primary key default gen_random_uuid(),
    name            text not null,
    -- FR63 — 지역은 시·도 + 시·군·구 단위로 고른다
    region_province text not null,
    region_city     text not null,
    address         text,
    latitude        double precision,
    longitude       double precision,
    -- FR66 — 폐업 극장은 지우지 않고 숨긴다
    business_status text not null default 'open'
        check (business_status in ('open', 'closed')),
    -- FR64 — [독립영화, 예술영화, 회고전, 고전 영화, 멀티플렉스]
    tags            text[] not null default '{}',
    booking_url     text,
    created_at      timestamptz not null default now()
);

create index theaters_region_idx on public.theaters (region_province, region_city);
create index theaters_name_idx on public.theaters (name);

alter table public.theaters enable row level security;

-- 극장 목록은 비회원도 본다 (요구사항: 비회원은 극장 지도 조회 가능)
create policy theaters_select_all on public.theaters
    for select using (true);

grant select on public.theaters to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 관람 경로 — 어디서 어떻게 봤는가
--
-- 극장Id와 상영 포맷은 "극장에서 봤다"에만 의미가 있다. 그래서 그 둘을 그냥 칸으로
-- 두지 않고 channel_kind 로 묶는다. OTT 기록을 추가할 때는
--   1) check 제약에 'ott' 를 더하고
--   2) ott_platform_id 칸을 추가하고
--   3) 아래 변형별 제약에 분기를 한 줄 더한다.
-- 지금 OTT 용 칸을 미리 만들지는 않는다. 플랫폼별로 무엇을 기록할지는 그때 정해야 한다.
-- ---------------------------------------------------------------------------
alter table public.viewing_records
    add column channel_kind text not null default 'theater'
        check (channel_kind in ('theater')),
    add column theater_id uuid references public.theaters (id) on delete set null;

-- 변형이 'theater' 하나뿐인 지금은 "다른 변형의 칸이 채워지면 안 된다"는 제약을 걸 대상이 없다.
-- ott 를 추가할 때 아래 형태의 제약을 함께 넣는다.
--   check ((channel_kind = 'theater' and ott_platform_id is null)
--       or (channel_kind = 'ott' and theater_id is null and screening_format is null))

create index viewing_records_theater_idx on public.viewing_records (theater_id);
