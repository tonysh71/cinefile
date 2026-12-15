-- 신고 처리 결과 알림 (FR74)
--
-- FR74 신고 처리 결과는 게시물 작성자에게 알림(앱 푸시 알림, 웹 알림)으로 전달된다.
--
-- **앱 안 알림까지만 만든다 (사용자 결정, 2026-12-15).**
-- 이 앱은 네이티브가 아니라 웹 앱(CON-2)이라 "앱 푸시 알림"은 웹 푸시로 읽어야 하는데,
-- 웹 푸시는 Service Worker·VAPID 키·구독 관리가 붙어 범위가 몇 배가 된다.
-- FR74 의 문장이 iOS 앱을 전제하던 시절의 것일 수 있어, 푸시는 요구사항을 다시 보고 정한다.

-- ---------------------------------------------------------------------------
-- notifications — 회원에게 보낼 알림 한 건
--
-- kind 를 둔 이유: 지금은 신고 처리 결과뿐이지만 표를 다시 만들지 않으려는 것이다.
-- 다른 종류를 쓰는 코드는 만들지 않는다.
--
-- target_id 에 외래키를 걸지 않는다. 대상이 여러 표에 흩어져 있어 한 컬럼으로는 걸 수 없다
-- (reports 와 같은 이유). 알림은 지난 일의 기록이라 대상이 지워져도 남는 편이 맞다.
-- ---------------------------------------------------------------------------
create table public.notifications (
    id          uuid primary key default gen_random_uuid(),
    -- 받는 사람. 탈퇴하면 알림도 함께 사라진다.
    member_id   uuid not null references public.members (id) on delete cascade,
    kind        text not null check (kind in ('report_resolved')),
    target_type text not null check (target_type in ('review', 'comment', 'photo')),
    target_id   uuid not null,
    -- FR73 의 결정을 그대로 옮긴다. 화면이 문구를 만든다.
    resolution  text check (resolution in ('upheld', 'dismissed')),
    read_at     timestamptz,
    created_at  timestamptz not null default now()
);

-- 내 알림을 최신순으로 읽는다. 안 읽은 것만 세는 질의도 이 색인을 쓴다.
create index notifications_member_idx on public.notifications (member_id, created_at desc);

alter table public.notifications enable row level security;

-- 내 알림만 본다. 남이 무슨 알림을 받았는지는 알 수 없다.
create policy notifications_select_own on public.notifications
    for select using (auth.uid() = member_id);

-- 읽음 표시만 바꿀 수 있다. 알림을 만드는 것은 시스템(아래 함수)이고 회원이 아니다.
create policy notifications_update_own on public.notifications
    for update using (auth.uid() = member_id)
    with check (auth.uid() = member_id);

-- insert·delete 정책을 두지 않는다. 회원은 알림을 만들거나 지울 수 없다.
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- 신고 처리에 알림 생성을 붙인다 (FR73 → FR74)
--
-- 0016 의 resolve_report_target 을 그대로 가져오고 끝에 알림 생성만 더한다.
-- 인자와 이름이 같아 create or replace 로 대체한다 (호출하는 코드는 바뀌지 않는다).
--
-- 한 글에 신고가 3건이어도 **알림은 한 번**이다. 결정이 하나이기 때문이다.
-- 본인이 신고한 글을 본인이 썼을 리는 없지만, 관리자가 자기 글을 처리하는 경우는
-- 있을 수 있어 받는 사람이 처리자 본인이면 보내지 않는다.
-- ---------------------------------------------------------------------------
create or replace function public.resolve_report_target(
    p_target_type text,
    p_target_id   uuid,
    p_resolution  text
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_state   text;
    v_closed  int;
    v_author  uuid;
begin
    if not public.is_admin() then
        raise exception '관리자만 신고를 처리할 수 있습니다';
    end if;

    if p_resolution = 'upheld' then
        v_state := 'hidden';
    elsif p_resolution = 'dismissed' then
        v_state := 'visible';
    else
        raise exception '처리 결과가 올바르지 않습니다';
    end if;

    if p_target_type = 'review' then
        update public.reviews set moderation_state = v_state where id = p_target_id;

        select vr.member_id into v_author
        from public.reviews r
        join public.viewing_records vr on vr.id = r.viewing_record_id
        where r.id = p_target_id;
    elsif p_target_type = 'comment' then
        update public.review_comments set moderation_state = v_state where id = p_target_id;

        select member_id into v_author
        from public.review_comments
        where id = p_target_id;
    else
        raise exception '처리할 수 없는 대상입니다';
    end if;

    if not found then
        raise exception '대상을 찾을 수 없습니다';
    end if;

    -- 그 글에 걸린 미처리 신고를 모두 함께 닫는다.
    update public.reports
    set resolution  = p_resolution,
        resolved_at = now(),
        resolved_by = auth.uid()
    where target_type = p_target_type
      and target_id = p_target_id
      and resolution is null;

    get diagnostics v_closed = row_count;

    -- FR74 — 작성자에게 결과를 알린다. 결정 하나당 한 건이다.
    if v_author is not null and v_author <> auth.uid() then
        insert into public.notifications (member_id, kind, target_type, target_id, resolution)
        values (v_author, 'report_resolved', p_target_type, p_target_id, p_resolution);
    end if;

    return v_closed;
end;
$$;

revoke execute on function public.resolve_report_target(text, uuid, text) from public;
grant execute on function public.resolve_report_target(text, uuid, text) to authenticated;
