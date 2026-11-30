/**
 * 로컬 개발 서버를 headless Chrome 으로 몰아 화면을 확인하는 도구.
 *
 * 왜 있나: 모바일 폭 390px 에서 레이아웃이 깨지는지, 토글이 실제로 서버까지 가는지는
 * 코드만 봐서는 알 수 없다. 매번 손으로 확인하기도 어렵다.
 *
 * 쓰는 법 (먼저 `npm run dev` 와 아래 Chrome 을 띄워 둔다):
 *
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
 *     --headless=new --remote-debugging-port=9222 \
 *     --user-data-dir=<프로필 경로> --window-size=390,1400 --hide-scrollbars about:blank
 *
 *   node web/scripts/drive.mjs \
 *     "goto:http://localhost:3000/diary" "wait:3000" "shot:/tmp/diary.png" \
 *     "eval:document.querySelectorAll('.calendar-cell').length" \
 *     "evalfile:./probe.js"
 *
 * 단계:
 *   goto:<url>      페이지 이동 후 2.5초 대기 (localhost 만 허용 — 아래 참고)
 *   wait:<ms>       대기
 *   eval:<JS>       한 줄 JS 실행. await 가 필요하면 (async () => { ... })() 로 감싼다
 *   evalfile:<경로>  파일에 든 JS 실행. 여러 줄이나 // 주석이 있을 때 쓴다
 *   shot:<경로>      전체 페이지 스크린샷 저장
 *
 * ⚠ 배포된 운영 사이트(*.vercel.app)에는 절대 이 도구를 쓰지 않는다.
 *   예전에 폴링 요청으로 Vercel 봇 차단(x-vercel-mitigated: challenge)에 걸려
 *   사이트 전체가 403 이 된 적이 있다. 운영 확인은 사람이 브라우저로 직접 한다.
 *   아래 assertLocal() 이 그걸 강제한다.
 */
import { writeFileSync, readFileSync } from "node:fs";

const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function assertLocal(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error(`주소를 해석할 수 없다: ${rawUrl}`);
  }
  if (!ALLOWED_HOSTS.has(url.hostname)) {
    throw new Error(
      `이 도구는 localhost 만 연다 (받은 주소: ${url.hostname}).\n` +
        `배포된 사이트는 자동 요청을 보내면 봇 차단에 걸린다. 사람이 브라우저로 직접 확인한다.`,
    );
  }
}

const [, , ...steps] = process.argv;
if (steps.length === 0) {
  console.error("단계를 하나 이상 넘겨야 한다. 파일 맨 위 주석 참고.");
  process.exit(1);
}

const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = targets.find((t) => t.type === "page");
if (!page) throw new Error("열린 페이지가 없다. Chrome 을 --remote-debugging-port=9222 로 띄웠는지 확인한다.");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));

let nextId = 1;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run(expression, label) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  // 페이지 안에서 난 오류를 그대로 올린다. 조용히 넘어가면 확인한 줄 알고 지나친다.
  if (exceptionDetails) throw new Error(`${label} 실행 중 오류: ${JSON.stringify(exceptionDetails)}`);
  console.log(`  ${label} →`, JSON.stringify(result.value));
  await sleep(1000);
}

await send("Page.enable");

for (const step of steps) {
  const [kind, ...rest] = step.split(":");
  const arg = rest.join(":");

  if (kind === "goto") {
    assertLocal(arg);
    await send("Page.navigate", { url: arg });
    await sleep(2500);
  } else if (kind === "wait") {
    await sleep(Number(arg));
  } else if (kind === "eval") {
    await run(arg, "eval");
  } else if (kind === "evalfile") {
    await run(readFileSync(arg, "utf8"), `evalfile(${arg})`);
  } else if (kind === "shot") {
    const { data } = await send("Page.captureScreenshot", { captureBeyondViewport: true });
    writeFileSync(arg, Buffer.from(data, "base64"));
    console.log("  저장:", arg);
  } else {
    throw new Error(`모르는 단계: ${kind}`);
  }
}

ws.close();
