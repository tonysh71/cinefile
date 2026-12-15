-- 관리자와 신고 처리 (FR16·73)
--
-- FR16 관리자는 시스템이 발급한 관리자 계정으로 로그인하며, 로그인 후 영화 정보 정정,
--      극장 정보 관리, 신고 처리 기능에 접근할 수 있다.
-- FR73 관리자는 신고 목록을 확인하고, 각 신고에 대해 숨김 확정 또는 복구를 결정한다.
--
-- 관리자 권한을 service_role 로 처리하지 않는다. API 의 관리자 검사에 구멍이 나면
-- 그대로 전권이 새기 때문이다. 대신 **RLS 정책이 직접 is_admin() 을 보게** 한다.
-- 그러면 서버 코드가 틀려도 DB 가 한 겹 더 막는다.

-- ---------------------------------------------------------------------------
-- 1. 역할
--
-- FR16 "시스템이 발급한" 이라 가입 화면을 만들지 않는다. 운영자가 여기서 직접 바꾼다:
--   update public.members set role = 'admin' where id = '<회원 uuid>';
-- 관리자도 일반 회원을 겸한다 (요구사항이 금지하지 않는다).
-- ---------------------------------------------------------------------------
alter table public.members
    add column role text not null default 'member'
        check (role in ('member', 'admin'));

-- 본인 행 수정(FR14)으로 스스로 관리자가 되지 못하게 막는다.
-- 0001 의 members_update_own 정책은 행 단위라 컬럼을 가리지 못한다.
revoke update on public.members from authenticated;
grant update (nickname, bio, account_status) on public.members to authenticated;

-- ---------------------------------------------------------------------------
-- 2. is_admin() — 지금 로그인한 사람이 관리자인가
--
-- security definer 라 함수 안의 조회는 RLS 를 거치지 않는다. members 정책이
-- 이 함수를 다시 부르는 고리가 생기지 않는다 (0010 에서 겪은 무한 재귀).
-- ---------------------------------------------------------------------------
create function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1 from public.members
        where id = auth.uid() and role = 'admin'
    );
$$;

grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. 작성자가 자기 글의 숨김 상태를 되돌리지 못하게 막는다
--
-- 0003 의 reviews 주석은 "신고 처리로 시스템·관리자가 바꾸는 값. 작성자가 정하지 않는다"
-- 라고 적어 뒀지만, 권한은 update 전체가 열려 있었다. 작성자가 Supabase REST 로
-- moderation_state 를 'visible' 로 되돌릴 수 있었다는 뜻이다.
-- 0011 이 댓글에 쓴 방법(열 단위 grant)을 리뷰에도 적용한다.
-- ---------------------------------------------------------------------------
revoke update on public.reviews from authenticated;

-- viewing_record_id 를 넣는 이유: 기록 수정(FR37)이 upsert 라 충돌 키인 이 컬럼도
-- UPDATE 대상에 들어간다. 빼면 리뷰가 달린 기록을 못 고친다.
-- 남의 기록으로 옮기는 것은 reviews_write_own 정책의 with check 가 막는다.
grant update (viewing_record_id, body, contains_spoiler, visibility)
    on public.reviews to authenticated;

-- ---------------------------------------------------------------------------
-- 4. 신고 처리 결과 (FR73)
--
-- 결정은 "신고 한 건"이 아니라 "신고당한 글" 단위로 내린다. 한 글에 신고가 3건 쌓였을 때
-- 하나는 숨기고 하나는 복구하는 결정은 말이 되지 않는다. 그래서 한 번의 결정이
-- 그 글에 걸린 미처리 신고를 모두 함께 닫는다.
--
-- resolved_by 는 FR74(처리 결과 알림)에서 "누가 언제 처리했는지"가 필요해 같이 남긴다.
-- ---------------------------------------------------------------------------
alter table public.reports
    add column resolution  text check (resolution in ('upheld', 'dismissed')),
    add column resolved_at timestamptz,
    add column resolved_by uuid references public.members (id) on delete set null;

-- 미처리 신고를 빠르게 찾는다. 관리자 목록이 이 순서로 읽는다.
create index reports_pending_idx on public.reports (created_at)
    where resolution is null;

-- ---------------------------------------------------------------------------
-- 5. 관리자 읽기 정책
--
-- 관리자는 숨겨진 글도 봐야 판단할 수 있다. 기존 정책은 'visible' 만 내보낸다.
-- 정책은 OR 로 합쳐지므로, 관리자용 select 정책을 더하면 관리자만 전부 보게 된다.
-- ---------------------------------------------------------------------------
create policy reports_select_admin on public.reports
    for select using (public.is_admin());

create policy reviews_select_admin on public.reviews
    for select using (public.is_admin());

create policy review_comments_select_admin on public.review_comments
    for select using (public.is_admin());

-- 신고당한 글의 작성자를 보여주려면 관람 기록도 읽어야 한다.
create policy viewing_records_select_admin on public.viewing_records
    for select using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 6. 숨김 확정 / 복구 (FR73)
--
-- moderation_state 는 3번에서 아무에게도 열지 않았다. 관리자도 예외가 아니라
-- 이 함수를 거친다. 함수가 스스로 is_admin() 을 확인하므로, API 의 관리자 검사가
-- 틀려도 여기서 막힌다.
--
--   upheld    숨김 확정 → 'hidden'   (신고가 타당했다)
--   dismissed 복구      → 'visible'  (신고가 부당했다)
-- ---------------------------------------------------------------------------
create function public.resolve_report_target(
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
    elsif p_target_type = 'comment' then
        update public.review_comments set moderation_state = v_state where id = p_target_id;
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
    return v_closed;
end;
$$;

revoke execute on function public.resolve_report_target(text, uuid, text) from public;
grant execute on function public.resolve_report_target(text, uuid, text) to authenticated;
