# CinéFile 프로젝트 (소프트웨어공학 학기 프로젝트, 20223015 신용화)

극장에서 본 영화를 별점·리뷰·사진으로 기록하고 공유하는 영화 관람 기록 서비스.
**클라우드에 배포하는 웹 앱**으로 제공한다 (CON-2). Next.js 한 프로젝트(화면 + API) + Supabase.

## 문서 위치

**작업 기준 문서 — 항상 최신으로 유지한다**

- 요구사항: `docs/requirements/요구사항_확장(20223015_신용화).md` ← 모든 작업의 기준
- 기능군 도출: `docs/requirements/기능군_도출(20223015_신용화).md`
- 도메인 모델(최종): `docs/domain/제출3_20223015_신용화.md`
- 작업 로그: `docs/log/작업로그.md`

**과제 제출용 산출물 — 작업 중 참고하지 않고, 결정이 바뀌어도 따라 고치지 않는다**

- `docs/architecture/아키텍처_이슈로그_20223015_신용화.md`
- `docs/architecture/제출1·제출2*.html`·`*.pdf`, `docs/domain/제출*.md` 중 제출 1·2
- `ui/renders/`, `docs/UI설계(20223015_신용화).*`

이 문서들은 그 시점의 기록이다. 현재 결정과 어긋나 있어도 그 자체를 문제로 보고하지 않는다.
제출을 준비할 때만 어긋난 곳을 모아서 보고한다.

## 현재 단계: E2E 골격 먼저, 그다음 기능 상세화

진행 방식은 **E2E(수직 슬라이스)** 다. 계층을 가로로 쌓지 않는다.

1. **E2E 골격** — 가장 얇은 경로 하나가 **배포된 상태에서** 끝까지 동작하게 만든다.
   화면 → API → DB → 배포까지 한 줄로 뚫는다. 기능은 최소로 두고 경로를 먼저 확보한다.
2. **기능 구체화·상세화** — 골격이 돌면 기능별로 살을 붙인다. 각 기능도 화면→API→DB를
   세로로 완성하고 배포까지 마친 뒤 다음으로 넘어간다 (모듈 뷰의 구현 우선순위 STEP 1~7 순서).

골격 단계에서는 완성도보다 **"배포된 환경에서 실제로 저장되고 다시 읽히는가"** 를 본다.
로컬에서만 되는 것은 골격이 뚫린 것으로 보지 않는다.

### 지난 단계: 과제 3 — UI 설계

| 제출 | 산출물 | 파일 | 형식 |
|---|---|---|---|
| 1 | IA (정보구조) | `ui/ia.md` | Mermaid (`graph TD`) |
| 2 | Userflow (대표 기능 1개) | `ui/userflow.md` | Mermaid (`flowchart`) |
| 3 | Wireframe (주요 화면 2개) | `ui/wireframe/*.html` | 회색조 HTML |
| 4 | Mockup (대표 화면) | `ui/mockup/*.html` + `ui/design.md` | HTML + 디자인 규칙 |
| 5 (추후) | IA 전체 화면 AI 생성 | `ui/screens/` | Wireframe·Mockup 규칙을 따른 HTML |

강의 기준 흐름: IA → Userflow → Wireframe → Mockup → Prototype → 구현.
이후 학기 말에는 이 설계를 바탕으로 실제 서비스를 구현·배포한다.

## 작업 규칙

- 요구사항 문서에 없는 기능·화면을 임의로 추가하지 않는다. 필요해 보이면 먼저 제안하고 확인을 받는다.
- 요구사항의 수치·정책(별점 단위, 글자 수, 사진 장수 등)을 임의로 바꾸지 않는다.
- 화면 이름은 `ui/ia.md`에 정의된 이름을 모든 산출물에서 똑같이 쓴다.
- 기준 화면: 모바일 웹 폭 390px. PC 브라우저에서도 열리게 하되 모바일을 먼저 맞춘다. UI 문구는 한국어.
- Wireframe은 색·이미지 없이 회색 박스, 선, 라벨만 사용한다.
- Mockup은 `ui/design.md`의 색상·폰트·컴포넌트 규칙만 사용한다.
- 각 단계가 끝나면 요구사항 문서와 대조해 빠진 화면·기능이 없는지 검증하고 결과를 보고한다.
- 파일을 만들기 전에 무엇을 만들지 먼저 짧게 계획을 보여준다.

## 요구사항 핵심 제약 (화면 설계 시 주의)

- 비회원은 조회만 가능 (영화 정보, 공개 리뷰, 극장 지도). 기록·리뷰·팔로우는 회원만.
- 리뷰 공개 범위는 공개/비공개 두 가지뿐.
- 맞춤 피드는 AI가 아닌 규칙 기반 점수식. 피드 화면에 "AI 추천" 같은 표현 금지.
- 극장 지도: 지역 선택 + 특성 태그 필터 + 공식 예매 페이지 연결만. 상영 시간표·예매 기능 없음.
- 관리자 화면(영화 정보 정정, 극장 태그·예매 링크 관리, 신고 처리)은 사용자 앱과 분리.

## 작업 기록 규칙

- 의미 있는 작업(산출물 생성·수정, 결정)이 끝날 때마다 `docs/log/작업로그.md` 맨 아래에 추가한다.
- 형식:
  ```
  ## YYYY-MM-DD [단계명]
  - 요청: (사용자 요청 요약, 핵심 문장은 원문 인용)
  - AI 제안: (제안한 안과 대안)
  - 사용자 결정: (사용자가 고른 것과 이유)
  - 변경 파일: (생성·수정한 파일 목록)
  ```
- AI의 제안과 사용자의 결정을 반드시 구분해서 적는다.
- 기존 기록은 수정하거나 지우지 않고 추가만 한다.

## 결정 사항 (진행하며 채움)

- 대표 기능(Userflow 대상): 관람 기록 남기기 (FR31~38)
- Wireframe 대상 화면 2개: 관람 기록 작성·수정 화면, 다이어리 캘린더 화면
- 디자인 컨셉: 필름 저널 (다크 시네마 테마, 포인트 컬러 호박색) — `ui/design.md` 참고
- Mockup 대상 화면: 관람 기록 작성·수정 화면 — `ui/mockup/record-edit.html`
- 앱 형태: **클라우드에 배포하는 웹 앱**. iOS 네이티브를 검토했다가 되돌렸다.
- 기술 스택: TypeScript · Next.js(App Router) 한 프로젝트 — 화면과 `/api/*`를 함께 배포 · Supabase(PostgreSQL·Auth·Storage) · Vercel
- 지도: 카카오맵 JavaScript SDK (FR63~65)
- SystemTimer: **Vercel Cron**. Cron 시각은 UTC 기준 (한국 04:00 = `0 19 * * *`, 매월 1일 09:00 KST = `0 0 1 * *`).
- 사진 업로드: API가 서명 URL을 발급하고 브라우저가 Storage에 직접 올린다. 권한 확인은 API가 한다.
- 리스트 기능(FR44) 삭제 — 번호는 재사용하지 않고 비워 둔다. 폐기한 FR 번호는 항상 비워 둔다.

## 구현 순서 (사용자 결정)

1. 관람 통계 (FR39 나머지 — 극장 TOP5·포맷·장르 비율). 장르 데이터를 TMDB 에서 함께 가져온다.
2. 맞춤 피드 (FR51~56). 선호 장르 일치도가 1번의 장르 데이터를 쓴다.
3. 커뮤니티 (FR41~46). **임의의 회원·공개 리뷰를 몇 개 시드로 넣고 시작한다** — 혼자서는 팔로우·타임라인이 빈 화면이라 확인이 안 된다.

## 프론트엔드 디자인 다듬기 (사용자 요청으로 계획에 추가)

기능과 별도로 **디자인을 하나의 작업 줄기로 둔다.** 기능 슬라이스를 하나 끝낼 때마다
그 화면의 디자인도 같이 본다. 규칙은 `ui/design.md` 에만 적고, 구현은 `web/src/app/globals.css` 가 따른다.
`design.md` 와 구현이 어긋나면 그때마다 둘 중 하나를 고쳐 맞춘다.

### 끝난 것 (2026-11-26, `feat/ui-polish`)

- 글꼴 위계 — 굵기 700 일색을 600 하나로 줄이고, 본문 15px·메타 13px, 제목에 음수 자간.
- 영화 선택 화면을 세로 목록에서 **포스터 3열 격자**로.
- 홈 피드 · 영화 검색도 같은 포스터 3열 격자로. 검색의 보고싶어요 토글은 포스터 오른쪽 위 모서리에 얹는다.
  보고싶어요·다이어리는 행마다 토글·담은 날짜·별점·관람일이 붙어 목록 그대로 둔다.
- 보고싶어요 목록의 `빼기` 글자 버튼을 **✓ 체크 토글**로 (체크를 풀면 빠진다).
- 다이어리를 하단 탭에서 빼고 **마이페이지 안쪽**으로 (`ui/ia.md` 반영, 탭 4개).
- 달력 격자선 — 요일 머리글에도 세로선, 머리글 아래 가로선은 한 줄만, 마지막 주 빈 칸 채움.
- 달력 칸에 **그날 본 영화의 포스터**를 깐다. 여러 편이면 6px 씩 겹치고 네 편부터는 `+N`.
  칸 높이 52 → 72px, 달력용 포스터는 `w185`.

### 다음 후보 (아직 결정 전 — 할지 말지 물어본다)

- 영화 상세 화면 상단에 포스터를 크게 쓰는 헤더.
- 목록 썸네일(52×76)이 작아 포스터가 거의 안 보이는 문제 (보고싶어요·다이어리에 남아 있다).

## 브랜치 규칙

- `main` 은 배포되는 브랜치다. **main 에 직접 커밋하지 않는다.**
- 슬라이스마다 `feat/<이름>` 브랜치를 만들어 거기서 작업하고 푸시한다.
- 작업이 끝나면 **PR 까지만 만들고 머지는 사용자가 한다.** AI 가 머지하지 않는다.
- 머지된 뒤에는 `main` 으로 돌아와 pull 하고 다음 브랜치를 만든다.
- 브랜치를 푸시하면 Vercel 이 Preview 배포를 자동으로 만든다. 다만 **Preview 도 운영과 같은 Supabase DB 를 본다** (아래 확인 사항 참고).

## 계층 규칙

```
app/ (화면)  →  app/api/ (Route Handler)  →  *.service.ts  →  *.repository.ts  →  Supabase
```

- 화면은 `/api/*`만 호출한다. DB를 직접 호출하지 않는다.
- `*.service.ts`는 도메인 규칙만 갖는다 (별점 단위, 사진 4장, 리뷰 2,000자, 보고싶어요 자동 전환, 신고 3건 임시 숨김, 추천 점수식). 화면도 DB도 모른다.
- `*.repository.ts`만 DB에 접근한다.
- 요구사항의 수치·정책은 **한 모듈에 모아** 각 값에 근거 FR을 주석으로 단다. 여러 곳에 흩뿌리지 않는다.
- `server/` 아래는 서브시스템 7개 영문 코드로 폴더를 나눈다: `account` · `catalog` · `archive` · `community` · `recommendation` · `theater` · `moderation` (모듈 뷰와 1:1).
- 바로 아래 계층만 호출한다. 계층 건너뛰기·역방향 호출 금지.

## 코드 위치와 CI/CD (강의 점검 항목 — 결정 완료)

### 1. 백엔드 / 프론트엔드 코드 위치

Next.js **한 프로젝트** 안에 둘 다 있다. 분리된 백엔드 서버는 없다 (CON-2: 클라우드 웹 앱 하나).

| 구분 | 위치 | 파일 수 |
|---|---|---|
| 프론트엔드 (화면) | `web/src/app/**/page.tsx` · `layout.tsx` 와 그 옆의 컴포넌트 | 18 |
| 백엔드 (API 진입점) | `web/src/app/api/**/route.ts` | 19 |
| 백엔드 (도메인 규칙 · DB) | `web/src/server/<서브시스템>/*.service.ts` · `*.repository.ts` | 25 |
| 양쪽 공용 | `web/src/shared/domain.ts` (타입 · 표시 규칙) | 1 |
| DB 스키마 | `web/supabase/migrations/*.sql` | 13 |

- 경계를 가르는 것은 폴더가 아니라 **`"use client"`** 다. 붙은 파일만 브라우저로 간다.
- `web/src/server/**` 는 **브라우저로 가지 않는다.** 화면이 직접 import 하면 안 된다 (계층 규칙).
- 한 저장소 · 한 배포 단위라 프론트와 백엔드가 **같이 배포된다.** 따로 올리고 내릴 수 없다.

### 2. CI 서버: **GitHub Actions** (Jenkins 아님)

- Jenkins 는 **상시 켜 둘 서버가 따로 필요하다.** 이 과제에는 그런 머신이 없고, 띄우면 그 자체가 관리 대상이 된다.
- 저장소가 이미 GitHub 에 있어 Actions 는 추가 연동 없이 돈다. 비공개 저장소도 무료 할당량 안에서 쓴다.
- 설정이 `.github/workflows/ci.yml` **한 파일**이라 코드와 같이 버전 관리된다. Jenkins 는 설정이 서버에 남아 저장소만 봐서는 알 수 없다.

### 3. 코딩 → CI → CD 연결 (Hook)

```
코딩
  │ git push
  ▼
GitHub ──┬── pull_request·push 이벤트 ──→ GitHub Actions (CI)
         │                                 tsc --noEmit + eslint
         │
         └── Vercel GitHub App ─────────→ Vercel (CD)
                                           브랜치 → Preview 배포
                                           main   → 운영 배포
```

- **두 갈래는 서로를 모른다.** 같은 push 를 각자 받을 뿐이라, CI 가 빨간불이어도 Vercel 은 배포한다.
- 원래는 **branch protection** 으로 잇는 것이 맞다. main 에 "CI 통과해야 머지 가능"을 켜면
  main 에는 통과한 것만 들어오고, main 에 들어온 것만 운영 배포된다.
- **그런데 이 저장소에서는 켤 수 없다.** 확인 결과(2026-12-01):

  ```
  GET /repos/tonysh71/cinefile/branches/main/protection  → 403
  GET /repos/tonysh71/cinefile/rulesets                  → 403
  "Upgrade to GitHub Pro or make this repository public to enable this feature."
  ```

  무료 플랜의 **비공개** 저장소에는 branch protection 도 rulesets 도 열리지 않는다.

- 그래서 지금 **CI 는 강제되지 않는다. 표시만 된다.** 열려면 셋 중 하나다.
  1. **GitHub Student Developer Pack** — 학생 인증을 받으면 재학 중 Pro 가 무료다.
     저장소를 비공개로 둔 채 켤 수 있다. (아직 안 함)
  2. **저장소를 공개로 전환** — rulesets 가 바로 열린다. 비밀은 새지 않는다
     (`.env.local` 은 git 제외, secret 은 Vercel 에만, `NEXT_PUBLIC_*` 은 어차피 브라우저로 나가는 값).
  3. **규율로** — PR 의 Checks 가 빨간불이면 머지하지 않는다. 지금 쓰는 방법이다.

- Preview 배포는 CI 보다 먼저 올라간다. 확인용이라 그대로 둔다
  (다만 Preview 가 운영과 같은 Supabase DB 를 본다 — 아래 확인 사항 참고).
- CI 는 `next build` 를 돌리지 않는다. 환경 변수가 Vercel 에만 있기 때문이고, 빌드 성공 여부는 Vercel 배포가 그대로 확인해 준다.

### 4. agent · skill · MCP — **개발 과정의 도구로 쓴다** (평가 항목)

강의 메모 "지금 제작 중인 과제: agent, skill, mcp 등을 미리 알고 개발할 필요 있음" 은
**개발 과정의 도구**를 가리킨다 (사용자 확인, 2026-11-30). **평가 항목이자 권장사항**이다.

CinéFile **서비스 안에 넣는 것이 아니다.** 서비스에 넣는 것은 요구사항 변경이고
"맞춤 피드는 AI 가 아닌 규칙 기반" 제약과 부딪힌다. 기능으로 넣지 않는다.

평가 항목이므로 **쓴 것으로 끝내지 않고 저장소에 남긴다.** 산출물은 `.claude/` 와 작업 로그다.

| | 파일 | 하는 일 |
|---|---|---|
| skill | `.claude/skills/slice/` | E2E 슬라이스 한 바퀴 — 브랜치 → 구현 → 검사 → 로컬 확인 → 테스트 데이터 정리 → 작업로그 → PR |
| skill | `.claude/skills/ui-check/` | 로컬 dev + headless Chrome 으로 390px 확인. **운영 사이트 접근 금지를 강제** |
| skill | `.claude/skills/migration/` | 마이그레이션 SQL 작성·번호 채번·적용 안내 (CLI 미설치라 적용은 사람이) |
| agent | `.claude/agents/feature-worker.md` | 겹치지 않는 기능 여러 개를 worktree 격리로 **병렬** 구현 |
| agent | `.claude/agents/fr-audit.md` | FR ↔ 구현 대조. 위 "작업 규칙" 의 단계별 검증을 맡는다 |

- `web/scripts/drive.mjs` — `ui-check` 가 쓰는 CDP 드라이버. **localhost 가 아니면 거부한다.**
- 에이전트 정의는 **세션을 다시 시작해야 잡힌다** (skill 은 바로 잡힌다).
- 실제 사용 기록은 `docs/log/작업로그.md` 에 남긴다. 2026-11-26 댓글·팔로우 병렬 작업이 첫 사례다.

**MCP 는 아직 안 붙였다.** 후보는 Supabase MCP 하나다 — CLI 가 없어 마이그레이션을 13번
대시보드에 손으로 붙여넣었는데 그 반복을 없앨 수 있다. 다만 운영 DB 가 하나뿐이라
쓰기 권한은 위험해 `--read-only` 로 시작해야 하고(적용은 여전히 수동, 조회만 자동화),
access token 은 `.mcp.json` 이 git 에 올라가므로 **환경변수 참조로** 넣어야 한다.

---

## 확장 예정 (지금 만들지 말고 자리만 비워둔다)

- **OTT 영화 관람 기록 추가 예정.** 관람기록의 극장Id·상영포맷을 하나의 "관람 경로" 타입으로 묶어 두고
  (TypeScript discriminated union: `{ kind: "theater", theaterId, format }`), 나중에 `kind: "ott"` 분기를 추가한다.
  OTT용 타입·테이블을 미리 만들지 않는다.
- OTT 추가는 **요구사항 변경**이다 (FR39 극장 TOP5 통계, 극장 탐색 서브시스템, 신고 사유 "상영 화면 촬영"이 모두 극장 전제). 그때 FR을 새로 추가한다.

## 배포

- 저장소: https://github.com/tonysh71/cinefile (비공개). 앱은 `web/` 안에 있고 Vercel의 Root Directory를 `web`으로 지정해 뒀다.
- 운영: https://cinefile-sepia.vercel.app — `main`에 push하면 Vercel이 자동 배포한다.
- 환경 변수는 저장소가 아니라 Vercel 환경 변수에만 둔다. 로컬은 `web/.env.local` (git 제외), 양식은 `web/.env.example`.
- DB 스키마는 `web/supabase/migrations/*.sql`을 Supabase SQL Editor에 붙여넣어 적용한다 (CLI 미설치).
- 개발 중에는 Supabase Auth의 **Confirm email이 꺼져 있다.** 실제 사용자를 받기 전에 다시 켜야 한다.

## 참고용으로 남긴 것

- `CineFile/` — iOS를 검토하던 중 만든 Swift 도메인 패키지. **구현에 쓰지 않는다.**
  도메인 타입·규칙·수치 정책(`Policy.swift`)과 테스트 12개를 TypeScript로 옮길 때 참고만 한다.

## 배포 전 확인할 사항 (구현 단계에서 확인)

- **Vercel 환경 변수에 `TMDB_ACCESS_TOKEN` 추가 + 재배포.** 넣기 전까지 운영에서는 영화 검색이 내부 DB 결과만 돌려준다(오류 없이 조용히 내부로 떨어진다). 로컬은 `.env.local` 로 동작하므로 개발에는 지장 없다. Vercel 사이드바에 `Environment Variables` 항목이 바로 있다(Settings 안이 아니다).

- **운영 DB와 개발/Preview DB 분리.** 지금은 Supabase 프로젝트가 하나라 Production·Preview가 같은 DB를 본다. Preview 배포에서 테스트하면 운영 데이터를 건드린다. 실제 사용자가 생기기 전에 Supabase 프로젝트를 dev/prod 둘로 나누고 Vercel 환경별로 다른 값을 넣어야 한다.
- 배포 전 Supabase Auth의 Confirm email 다시 켜기
- Vercel 무료 플랜의 Cron 제한(횟수·실행 시각 정확도), 함수 리전(서울 `icn1`) 선택 가능 여부
- Supabase 서울 리전 제공 여부와 무료 플랜 용량(DB·Storage)
- TMDB · KOBIS · 공공데이터포털 API의 호출 한도와 이용 약관 (출처 표기 CON-1)
- 테스트로 만든 계정 정리 (Supabase → Authentication → Users)
