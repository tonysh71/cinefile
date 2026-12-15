-- 회원 표의 노출 칸을 좁힌다 (보안)
--
-- 0009 에서 "공개 리뷰 작성자의 닉네임을 보여주려면 누구나 members 를 읽어야 한다"며
-- members_select_all 정책을 열었다. 그런데 **칸은 가리지 않았다.**
-- 그래서 비로그인 방문자가 Supabase REST 를 직접 불러 전체 회원의 모든 칸을 읽을 수 있었다.
--
-- 0016 이 role 을 더하면서 이 구멍이 실제 문제가 됐다 — URL 만 있으면
-- **누가 관리자인지** 알 수 있다. 공격 대상을 정확히 짚어 주는 정보다.
--
-- RLS 는 "어떤 행을 볼 수 있는가"만 정하고 칸은 가리지 못한다.
-- 칸을 가리는 것은 GRANT 의 일이다 (0002 에서 배운 "둘은 별개의 검사"의 다른 면).
--
-- 화면이 실제로 쓰는 칸만 남긴다. member.repository.ts 의 COLUMNS 와 같다:
--   id              — 프로필 링크
--   nickname        — 작성자 표시 (0009 가 열려던 것)
--   bio             — 프로필 소개글 (FR14)
--   account_status  — "탈퇴한 사용자" 표시 (FR15)
--
-- 빼는 칸:
--   role        — 앱은 직접 읽지 않는다. 관리자 판정은 is_admin() 함수가 한다(0016).
--                 security definer 라 함수 안에서는 이 GRANT 와 무관하게 읽힌다.
--   created_at  — 쓰는 화면이 없다.

revoke select on public.members from anon, authenticated;

grant select (id, nickname, bio, account_status)
    on public.members to anon, authenticated;

-- 수정 권한은 0016 에서 이미 좁혀 뒀다 (nickname·bio·account_status).
-- 스스로 관리자가 되지 못하게 막은 것과 같은 이유로, 여기서는 읽기만 다룬다.
