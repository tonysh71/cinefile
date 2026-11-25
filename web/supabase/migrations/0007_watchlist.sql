-- 보고싶어요 (FR38)
--
-- "회원은 보고 싶은 영화를 '보고싶어요' 목록에 추가할 수 있으며,
--  해당 영화의 관람 기록을 작성하면 자동으로 '관람 완료'로 전환된다."
--
-- 관람 기록(viewing_records)과 달리 같은 영화를 두 번 담을 수 없다.
-- 재관람은 기록이 여러 건이지만, 보고싶어요는 한 영화당 한 줄이다.

create table public.watchlist (
    id        uuid primary key default gen_random_uuid(),
    member_id uuid not null references public.members (id) on delete cascade,
    movie_id  uuid not null references public.movies (id) on delete cascade,
    added_on  date not null default current_date,
    state     text not null default 'want_to_watch'
        check (state in ('want_to_watch', 'watched')),
    unique (member_id, movie_id)
);

create index watchlist_member_idx on public.watchlist (member_id, added_on desc);

alter table public.watchlist enable row level security;

create policy watchlist_select_own on public.watchlist
    for select using (auth.uid() = member_id);

create policy watchlist_insert_own on public.watchlist
    for insert with check (auth.uid() = member_id);

create policy watchlist_update_own on public.watchlist
    for update using (auth.uid() = member_id);

create policy watchlist_delete_own on public.watchlist
    for delete using (auth.uid() = member_id);

grant select, insert, update, delete on public.watchlist to authenticated;
