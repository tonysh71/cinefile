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
| 2.4.3 할당뷰 — 운영환경 | `2-4-3_운영환경.png` | `docs/report/diagrams/deployment-view.mmd` |

2.2.3 Wireframe·2.2.4 Mockup 은 Mermaid 가 아니라 HTML(`ui/wireframe/`·`ui/mockup/`)이라
브라우저에서 직접 캡처한다.

## 글로 쓴 절 (docx 에 붙여 넣을 본문)

| 절 | 파일 |
|---|---|
| 2.4.1 모듈 설명 | `2-4-1_모듈뷰_설명.md` |
| 2.4.2 할당뷰 — 코드 폴더구조 | `2-4-2_할당뷰_코드폴더구조.md` |
| 2.4.3 할당뷰 — 운영환경 (설계 근거 포함) | `2-4-3_할당뷰_운영환경.md` |

## 다이어그램을 고칠 때

- **가로 띠 형태를 유지한다.** `graph TD` + 서브그래프 안에서 `direction LR`.
  세로(`graph LR`)로 돌리면 데이터 계층이 위로 떠올라 선이 길게 교차한다 (실제로 해 보고 되돌렸다).
- 노드에는 **이름만** 적고 세부는 보고서 본문의 "모듈 설명" 표로 보낸다.
  노드에 설명을 넣으면 폭이 8,000px 를 넘어 Word 페이지에 들어가지 않는다.
