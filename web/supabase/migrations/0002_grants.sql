-- 테이블 권한(GRANT)
--
-- 0001에서 RLS 정책만 만들고 이걸 빠뜨려 "permission denied for table movies"가 났다.
-- RLS 정책은 "어떤 행을 볼 수 있는가"를 정하고, GRANT는 "이 역할이 테이블을 건드릴 수 있는가"를
-- 정한다. 둘은 별개의 검사이고 둘 다 통과해야 접근된다.
--
-- anon          = 로그인하지 않은 방문자
-- authenticated = 로그인한 회원
-- 실제로 어떤 행이 보이는지는 0001의 RLS 정책이 계속 제한한다.

grant usage on schema public to anon, authenticated;

-- 영화는 비회원도 조회만 가능
grant select on public.movies to anon, authenticated;

-- 회원 정보는 본인 행만 (RLS가 제한) — 조회·수정
grant select, update on public.members to authenticated;

-- 관람 기록은 본인 것만 (RLS가 제한) — 조회·작성·수정·삭제 (FR31·37)
grant select, insert, update, delete on public.viewing_records to authenticated;
