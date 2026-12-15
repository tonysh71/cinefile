# 보고서 산출물

`과제보고서_이름_학번_전공.docx` (소프트웨어공학 과제 보고서 양식)에 넣을 그림과 그 원본.

## 폴더

```
diagrams/   Mermaid 원본 (.mmd) — 이것이 사람이 고치는 파일이다
images/     렌더된 PNG — git 에 넣지 않는다 (아래 참고)
```

PNG 를 저장소에 넣지 않는 이유는 `ui/renders/`·`*.pdf` 와 같다.
원본이 있으면 다시 만들 수 있고, 바이너리는 diff 가 안 되면서 히스토리만 키운다.

## 다시 만드는 법

headless Chrome 을 띄운 뒤 `scripts/render-mermaid.mjs` 를 돌린다.

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --remote-debugging-port=9222 \
  --user-data-dir=/tmp/cf-render --window-size=2400,2400 --hide-scrollbars about:blank &

node scripts/render-mermaid.mjs ui/ia.md                          docs/report/images/2-2-1_IA.png
node scripts/render-mermaid.mjs ui/userflow.md                    docs/report/images/2-2-2_Userflow.png
node scripts/render-mermaid.mjs docs/report/diagrams/module-view.mmd     docs/report/images/2-4-1_모듈뷰.png
node scripts/render-mermaid.mjs docs/report/diagrams/deployment-view.mmd docs/report/images/2-4-3_운영환경.png
```

## 보고서 절 ↔ 그림

| 절 | 그림 | 원본 |
|---|---|---|
| 2.2.1 Information Architecture | `2-2-1_IA.png` | `ui/ia.md` 의 mermaid 블록 |
| 2.2.2 대표 기능 Userflow | `2-2-2_Userflow.png` | `ui/userflow.md` 의 mermaid 블록 |
| 2.4.1 모듈뷰 | `2-4-1_모듈뷰.png` | `docs/report/diagrams/module-view.mmd` |
| 2.2.3 Wireframe | `2-2-3_와이어프레임_*.png` | `ui/wireframe/*.html` (HTML — 아래 참고) |
| 2.2.4 Mockup | `2-2-4_목업_관람기록.png` | `ui/mockup/record-edit.html` (HTML — 아래 참고) |
| 2.3 도메인 모델 | `2-3_도메인모델.png` | `docs/report/diagrams/domain-model.mmd` |
| 2.4.3 할당뷰 — 운영환경 | `2-4-3_운영환경.png` | `docs/report/diagrams/deployment-view.mmd` |
| 2.5 CI/CD 파이프라인 | `2-5_CICD.png` | `docs/report/diagrams/cicd-pipeline.mmd` |

Wireframe·Mockup 은 Mermaid 가 아니라 HTML 이라 `scripts/capture-html.mjs` 로 캡처한다.

```bash
node scripts/capture-html.mjs ui/wireframe/record-edit.html   docs/report/images/2-2-3_와이어프레임_관람기록.png
node scripts/capture-html.mjs ui/wireframe/diary-calendar.html docs/report/images/2-2-3_와이어프레임_다이어리.png
node scripts/capture-html.mjs ui/mockup/record-edit.html       docs/report/images/2-2-4_목업_관람기록.png
```

이 HTML 들은 "390px 앱 화면"이 아니라 **폰 프레임을 가운데 둔 발표용 페이지**다.
뷰포트를 1600px 로 넓게 잡아 레이아웃을 만든 뒤 **프레임만 잘라 낸다** —
390px 로 잡으면 프레임이 잘리고, 문서 전체를 찍으면 배경 여백이 잔뜩 들어온다.

## 글로 쓴 절 (docx 에 붙여 넣을 본문)

| 절 | 파일 |
|---|---|
| 2.4.1 모듈 설명 | `2-4-1_모듈뷰_설명.md` |
| 2.4.2 할당뷰 — 코드 폴더구조 | `2-4-2_할당뷰_코드폴더구조.md` |
| 2.4.3 할당뷰 — 운영환경 (설계 근거 포함) | `2-4-3_할당뷰_운영환경.md` |
| 1 과제 개요 | `1_과제개요.md` |
| 2.1 요구사항 | `2-1_요구사항.md` |
| 2.2 UI | `2-2_UI.md` |
| 2.3 도메인 모델 | `2-3_도메인모델.md` |
| 2.5 CI/CD | `2-5_CICD.md` |
| 3 AI 활용 (3.1~3.3 초안, 3.4·3.5 재료) | `3_AI활용.md` |
| 4 회고 (전부 재료) | `4_회고_재료.md` |

### 직접 쓰셔야 하는 곳

| 어디 | 왜 |
|---|---|
| 3.1 의 `effort` | Orca 설정값을 알 수 없다 |
| 3.4 · 3.5 | 본인의 판단·전망을 묻는다. 재료만 모아 두었다 |
| 4.1 · 4.2 · 4.3 | 본인이 무엇을 느꼈는지 묻는다. 사례에 작업로그 날짜를 달아 두었다 |

## 다이어그램을 고칠 때

- **가로 띠 형태를 유지한다.** `graph TD` + 서브그래프 안에서 `direction LR`.
  세로(`graph LR`)로 돌리면 데이터 계층이 위로 떠올라 선이 길게 교차한다 (실제로 해 보고 되돌렸다).
- 노드에는 **이름만** 적고 세부는 보고서 본문의 "모듈 설명" 표로 보낸다.
  노드에 설명을 넣으면 폭이 8,000px 를 넘어 Word 페이지에 들어가지 않는다.
