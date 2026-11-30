---
name: ui-check
description: 로컬 개발 서버를 headless Chrome 으로 띄워 CinéFile 화면을 390px 에서 눈으로 확인한다. 화면을 고쳤거나 버튼·토글이 실제로 서버까지 가는지 봐야 할 때 쓴다. 배포된 운영 사이트에는 절대 쓰지 않는다.
---

# 로컬 화면 확인 (390px)

코드가 컴파일되는 것과 화면이 제대로 보이는 것은 다르다.
`tsc` 와 `eslint` 가 통과해도 칸이 넘치거나 겹쳐 있을 수 있다. 실제로 그려 보고 판단한다.

## ⚠ 운영 사이트 금지

**배포된 사이트(`*.vercel.app`)에 자동 요청을 보내지 않는다.** 폴링 `curl` 도, headless 브라우저도 안 된다.
예전에 이걸 하다가 Vercel 봇 차단(`x-vercel-mitigated: challenge`)에 걸려 사이트 전체가 403 이 됐다.
운영 확인은 사람이 브라우저로 직접 한다. `drive.mjs` 가 localhost 가 아니면 거부한다.

## 1. 띄우기

```bash
cd web && npm run dev &            # 3000 포트

"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --remote-debugging-port=9222 \
  --user-data-dir=<스크래치패드>/cdp-profile \
  --window-size=390,1400 --hide-scrollbars about:blank &
```

`--user-data-dir` 을 **같은 경로로 유지하면 로그인이 남는다.** 매번 로그인하지 않아도 된다.
준비될 때까지 기다린다 (`curl -sf http://localhost:3000`, `curl -sf http://127.0.0.1:9222/json/version`).

## 2. 몰기

```bash
node web/scripts/drive.mjs \
  "goto:http://localhost:3000/diary" "wait:3000" "shot:<스크래치패드>/diary.png"
```

단계: `goto:` `wait:<ms>` `eval:<JS>` `evalfile:<경로>` `shot:<경로>`.
여러 줄이거나 `//` 주석이 든 JS 는 **반드시 `evalfile:`** 을 쓴다 (한 줄로 접으면 주석이 뒤를 먹는다).

## 3. 눈으로 보고, 숫자로 확인한다

스크린샷만 보고 판단하지 않는다. 축소된 이미지에서는 칸 경계를 잘못 읽기 쉽다.
**의심되면 DOM 에서 재 본다.**

```js
/* 넘치는 요소 찾기 — .shell 이 390px 로 가운데 정렬이라
   뷰포트 폭과 비교하면 안 된다. .shell 기준으로 본다. */
(() => {
  const shell = document.querySelector('.shell').getBoundingClientRect();
  return [...document.querySelectorAll('.shell *')]
    .filter(e => e.offsetParent !== null)
    .filter(e => { const r = e.getBoundingClientRect(); return r.right > shell.right + 0.5 || r.left < shell.left - 0.5; })
    .slice(0, 5)
    .map(e => e.tagName + '.' + e.className);
})()
```

Next 16 은 이전 라우트를 `display:none` 으로 DOM 에 남겨 둔다.
요소를 셀 때 **`offsetParent !== null` 로 걸러야** 안 보이는 옛 화면까지 세지 않는다.

작은 것을 볼 때는 확대한다: `document.querySelector('.calendar').style.zoom = 2.6`.

## 4. 동작도 확인한다

보이는 것만으로는 모자라다. 눌러 보고 **서버까지 갔는지 되읽는다.**

```js
(async () => {
  document.querySelector('.toggle-button').click();
  await new Promise(r => setTimeout(r, 1500));
  const after = await (await fetch('/api/watchlist')).json();
  return { "남은항목": after.entries.length };
})()
```

Korean 키를 쓸 때 **숫자로 시작하는 속성명은 따옴표로 감싼다** (`11월남은것` 은 문법 오류다).

## 5. 치우기

만든 테스트 데이터를 **API 로 전부 지우고 0건을 확인한다.** 그다음 서버를 내린다.

```bash
pkill -f "remote-debugging-port=9222"
pkill -f "next dev"
```
