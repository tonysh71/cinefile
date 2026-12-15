-- 게시물 신고 (FR71·72)
--
-- FR71 회원은 부적절한 리뷰·사진·댓글을 신고 사유와 함께 신고할 수 있다.
--      사유: 욕설·혐오, 스팸·광고, 스포일러 미표시, 상영 화면 촬영, 기타
-- FR72 서로 다른 회원으로부터 신고가 3건 누적된 게시물은 관리자 검토 전까지
--      자동으로 임시 숨김 처리된다.
--
-- 숨김 상태는 이미 자리가 있다. 0003(reviews)·0011(review_comments)의
-- moderation_state 가 'visible' / 'temporarily_hidden' / 'hidden' 세 값을 갖고,
-- RLS 가 'visible' 인 것만 내보낸다. 이 마이그레이션은 거기에 신고를 연결한다.
--
-- 관리자의 숨김 확정·복구(FR73)는 다음 슬라이스다. 여기서는 신고 접수와
-- 자동 임시 숨김까지만 만든다.

-- ---------------------------------------------------------------------------
-- reports — 신고 한 건
--
-- 사진(FR34)은 아직 없지만 target_type 에 값을 넣어 둔다. 나중에 사진을 만들 때
-- 이 표를 고치지 않아도 되게 하려는 것이고, 쓰지 않는 코드를 미리 만들지는 않는다.
--
-- target_id 에 외래키를 걸지 않는다. 대상이 세 표에 흩어져 있어 한 컬럼으로는
-- 걸 수 없다. 대신 신고 대상이 실제로 있는지는 service 가 확인한다.
-- ---------------------------------------------------------------------------
create table public.reports (
    id          uuid primary key default gen_random_uuid(),
    reporter_id uuid not null references public.members (id) on delete cascade,
    target_type text not null
        check (target_type in ('review', 'comment', 'photo')),
    target_id   uuid not null,
    -- FR71 의 다섯 가지. 늘리려면 요구사항을 먼저 고친다.
    reason      text not null
        check (reason in ('abuse', 'spam', 'unmarked_spoiler', 'filming', 'other')),
    created_at  timestamptz not null default now(),

    -- FR72 는 "서로 다른 회원으로부터" 3건이다. 한 사람이 같은 글을 여러 번 신고해
    -- 숫자를 채우지 못하게 막는다.
    unique (reporter_id, target_type, target_id)
);

create index reports_target_idx on public.reports (target_type, target_id);

alter table public.reports enable row level security;

-- 신고한 사람만 자기 신고를 본다. 남이 무엇을 신고했는지는 알 수 없다.
-- 관리자의 신고 목록 조회(FR73)는 다음 슬라이스에서 별도 경로로 연다.
create policy reports_select_own on public.reports
    for select using (auth.uid() = reporter_id);

create policy reports_insert_own on public.reports
    for insert with check (auth.uid() = reporter_id);

-- 신고는 취소하거나 고칠 수 없다. update·delete 정책을 두지 않는다.
grant select, insert on public.reports to authenticated;

-- ---------------------------------------------------------------------------
-- FR72 — 신고가 쌓였으면 임시 숨김으로 바꾼다.
--
-- 왜 함수인가: 숨기려면 남의 리뷰·댓글을 update 해야 하는데 RLS 가 본인 것만 허용한다.
-- security definer 로 그 벽을 넘되, **조건을 만족할 때만** 바꾸도록 함수 안에서 센다.
--
-- 왜 기준값(3)을 인자로 받는가: 요구사항의 수치는 policy.ts 한 곳에만 둔다는 규칙이 있다.
-- 여기에 3 을 박으면 같은 숫자가 두 군데가 된다. 대신 **세는 일은 DB 가 한다** —
-- 호출자가 "숨겨라"라고 시켜서 숨는 것이 아니라, 실제 신고 수를 함수가 직접 확인한다.
-- 이 함수를 부르는 것은 서버의 service 뿐이고 브라우저가 기준값을 넘기지 않는다.
--
-- 이미 숨겨진 것은 건드리지 않는다. 관리자가 복구(FR73)해 둔 것을 신고 한 건으로
-- 되돌리지 않기 위해서다 — 'visible' 일 때만 바꾼다.
-- ---------------------------------------------------------------------------
create function public.hide_if_enough_reports(
    p_target_type text,
    p_target_id   uuid,
    p_threshold   int
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_count int;
begin
    if p_threshold < 1 then
        raise exception '기준값은 1 이상이어야 합니다';
    end if;

    select count(distinct reporter_id) into v_count
    from public.reports
    where target_type = p_target_type
      and target_id = p_target_id;

    if v_count < p_threshold then
        return false;
    end if;

    if p_target_type = 'review' then
        update public.reviews
        set moderation_state = 'temporarily_hidden'
        where id = p_target_id and moderation_state = 'visible';
    elsif p_target_type = 'comment' then
        update public.review_comments
        set moderation_state = 'temporarily_hidden'
        where id = p_target_id and moderation_state = 'visible';
    else
        -- 사진(FR34)은 아직 없다. 생기면 여기에 분기를 더한다.
        return false;
    end if;

    return found;
end;
$$;

revoke execute on function public.hide_if_enough_reports(text, uuid, int) from public;
grant execute on function public.hide_if_enough_reports(text, uuid, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 신고 대상이 실제로 있는지 확인한다.
--
-- RLS 때문에 service 가 남의 리뷰·댓글을 직접 조회할 수 없어서, 있는지 없는지만
-- 돌려주는 함수로 둔다. 내용은 나가지 않는다.
-- 이미 숨겨진 글도 true 다 — 숨겨진 글을 신고하는 것은 막을 이유가 없고,
-- 막으면 "없는 글"이라는 틀린 안내를 하게 된다.
-- ---------------------------------------------------------------------------
create function public.report_target_exists(p_target_type text, p_target_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select case p_target_type
        when 'review'  then exists (select 1 from public.reviews where id = p_target_id)
        when 'comment' then exists (select 1 from public.review_comments where id = p_target_id)
        else false
    end;
$$;

revoke execute on function public.report_target_exists(text, uuid) from public;
grant execute on function public.report_target_exists(text, uuid) to authenticated;
