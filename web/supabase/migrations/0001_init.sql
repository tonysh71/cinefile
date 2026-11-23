-- CinéFile — E2E 골격 스키마
-- 범위: 로그인한 회원이 영화를 골라 별점·관람일을 저장하고 다시 읽는 경로까지만.
-- 리뷰·사진·극장·상영 포맷·통계는 각 기능 슬라이스에서 컬럼·테이블을 추가한다.

-- ---------------------------------------------------------------------------
-- members — 회원 (FR11·14·15)
-- 이메일·비밀번호는 Supabase Auth(auth.users)가 보관한다. 여기엔 두지 않는다.
-- ---------------------------------------------------------------------------
create table public.members (
    id          uuid primary key references auth.users (id) on delete cascade,
    nickname    text not null check (char_length(nickname) between 1 and 20),
    -- FR15 — 탈퇴한 회원은 삭제하지 않고 상태만 바꾼다
    account_status text not null default 'active'
        check (account_status in ('active', 'withdrawn')),
    created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- movies — 영화 (FR21·22·23·24)
-- 골격 단계에서는 시드 데이터만 넣는다. TMDB·KOBIS 연동은 별도 슬라이스.
-- ---------------------------------------------------------------------------
create table public.movies (
    id           uuid primary key default gen_random_uuid(),
    title        text not null,
    director     text not null,
    release_date date,
    poster_path  text,
    created_at   timestamptz not null default now()
);

create index movies_title_idx on public.movies (title);
create index movies_director_idx on public.movies (director);

-- ---------------------------------------------------------------------------
-- viewing_records — 관람기록 (FR31·36·37)
-- FR36 — 같은 영화를 다시 보면 기록을 새로 만든다. (member_id, movie_id)에 unique를 걸지 않는다.
-- ---------------------------------------------------------------------------
create table public.viewing_records (
    id         uuid primary key default gen_random_uuid(),
    member_id  uuid not null references public.members (id) on delete cascade,
    movie_id   uuid not null references public.movies (id) on delete restrict,
    -- FR31 — 별점은 0.5점 단위로 0.5~5.0점
    rating     numeric(2, 1) not null
        check (rating >= 0.5 and rating <= 5.0 and rating * 2 = floor(rating * 2)),
    watched_on date not null,
    created_at timestamptz not null default now()
);

create index viewing_records_member_watched_idx
    on public.viewing_records (member_id, watched_on desc);

-- ---------------------------------------------------------------------------
-- 가입 시 members 행 자동 생성
-- 닉네임은 가입 요청의 메타데이터(options.data.nickname)에서 가져온다.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.members (id, nickname)
    values (
        new.id,
        coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), '회원')
    );
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS — 모든 테이블에 켠다. 정책이 없으면 아무도 접근하지 못하는 것이 기본이다.
-- ---------------------------------------------------------------------------
alter table public.members enable row level security;
alter table public.movies enable row level security;
alter table public.viewing_records enable row level security;

-- movies — 비회원도 조회만 가능 (요구사항: 비회원은 영화 정보 조회 가능)
create policy movies_select_all on public.movies
    for select using (true);

-- members — 본인 행만. 가입 트리거는 security definer 라 RLS를 거치지 않는다.
create policy members_select_own on public.members
    for select using (auth.uid() = id);

create policy members_update_own on public.members
    for update using (auth.uid() = id);

-- viewing_records — 본인 기록만 읽고 쓴다 (FR37 본인 기록만 수정·삭제)
-- 다른 회원의 공개 기록 조회는 리뷰 공개 범위(FR35·45)가 생길 때 정책을 추가한다.
create policy viewing_records_select_own on public.viewing_records
    for select using (auth.uid() = member_id);

create policy viewing_records_insert_own on public.viewing_records
    for insert with check (auth.uid() = member_id);

create policy viewing_records_update_own on public.viewing_records
    for update using (auth.uid() = member_id);

create policy viewing_records_delete_own on public.viewing_records
    for delete using (auth.uid() = member_id);
