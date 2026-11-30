---
name: migration
description: CinéFile 의 Supabase 마이그레이션 SQL 을 쓰고 적용까지 안내한다. 테이블·컬럼·RLS 정책·함수를 더하거나 고칠 때 쓴다. Supabase CLI 가 없어 사람이 SQL Editor 에 직접 붙여넣는 절차다.
---

# Supabase 마이그레이션

**CLI 가 설치돼 있지 않다.** AI 는 SQL 을 적용할 수 없다.
파일을 쓰고, 사용자가 Supabase SQL Editor 에 붙여넣어 돌린다. 이 분담을 전제로 움직인다.

## 1. 번호와 이름

`web/supabase/migrations/` 의 마지막 번호 **다음 번호**를 쓴다. 비우거나 재사용하지 않는다.

```
NNNN_무엇을하는지_영문_snake_case.sql
```

예: `0014_photos.sql`. 기존 파일을 **고치지 않는다** — 이미 적용된 것이라 고쳐도 DB 에 반영되지 않는다.
잘못된 것을 바로잡을 때도 새 번호로 만든다 (`0010_fix_policy_recursion.sql` 이 그 예다).

## 2. 파일 머리말에 "왜"를 적는다

기존 마이그레이션은 전부 머리말에 사정을 적어 뒀다. 같은 형식을 지킨다.
특히 **앞의 마이그레이션을 고치는 것이라면 무엇이 왜 잘못됐는지**를 적는다.

```sql
-- 사진 첨부 (FR34)
--
-- 한 기록에 최대 4장(Policy.maxPhotosPerRecord). 개수 제한은 서비스 계층이 막고
-- 여기서는 테이블만 둔다 — DB 제약으로 걸면 요구사항이 바뀔 때 마이그레이션이 또 필요하다.
```

## 3. 빠뜨리기 쉬운 것 — 실제로 당했던 순서대로

**① GRANT 를 같이 쓴다.**
RLS 정책과 GRANT 는 **별개의 검사**이고 둘 다 통과해야 접근된다.
`0001` 에서 정책만 만들고 GRANT 를 빠뜨려 `permission denied for table movies` 가 났고,
`0002` 를 따로 만들어 메웠다.

```sql
grant select, insert, update, delete on public.<테이블> to authenticated;
grant select on public.<테이블> to anon;   -- 비회원도 봐야 하는 것만
```

**② 정책이 서로를 참조하면 무한 재귀가 난다.**
A 테이블 정책이 B 를 조회하고 B 정책이 A 를 조회하면
`infinite recursion detected in policy` 가 나고 그 테이블 쓰기가 전부 500 이 된다.
판정을 **`security definer` 함수**로 빼내면 함수 안의 조회가 RLS 를 거치지 않아 고리가 끊긴다.
돌려주는 값은 참/거짓뿐이라 남의 데이터가 새지 않는다 (`owns_viewing_record` 참고).

**③ 수정 권한은 열 단위로 줄 수 있다.**
행 전체에 `update` 를 주면 숨김 플래그 같은 것까지 작성자가 되돌릴 수 있다.

```sql
grant update (body, updated_at) on public.review_comments to authenticated;
```

**④ RLS 를 넓히면 "내 것" 조회가 깨질 수 있다.**
공개 읽기를 열면 repository 의 `select` 가 남의 행까지 가져온다.
**RLS 는 권한의 하한선이지 "내 것"의 정의가 아니다.** repository 에 `.eq("member_id", …)` 를 명시한다.
마이그레이션에서 정책을 넓혔다면 **관련 repository 를 같이 점검한다.**

## 4. 적용 안내

AI 는 적용할 수 없으므로 사용자에게 넘긴다.

1. 파일 내용을 **클립보드에 넣어 준다**: `pbcopy < web/supabase/migrations/NNNN_*.sql`
2. Supabase → **SQL Editor** → 기존 내용을 **지우고** 붙여넣기 → Run
3. `Success` 를 확인받고 나서 다음으로 간다. **확인 전에 그 테이블을 쓰는 코드를 올리지 않는다.**

여러 개를 만들었으면 **번호 순서대로 하나씩** 돌리게 한다.

## 5. 적용된 뒤

실제로 들어갔는지 화면이나 API 로 확인한다 (`ui-check` skill).
`Success` 만 보고 넘어가면 권한을 빠뜨린 것을 나중에 발견하게 된다.
