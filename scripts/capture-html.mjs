/**
 * 로컬 HTML 파일을 PNG 로 캡처한다 — 보고서에 넣을 Wireframe·Mockup 용.
 *
 * Mermaid 가 아니라 손으로 만든 HTML 이라 render-mermaid.mjs 로는 못 뽑는다.
 *
 *   node scripts/capture-html.mjs <입력.html> <출력.png> [뷰포트폭] [배율]
 *
 * 이 HTML 들은 "390px 앱 화면"이 아니라 **폰 프레임을 가운데 둔 발표용 페이지**다.
 * 그래서 뷰포트를 넓게 잡아 레이아웃을 제대로 만든 뒤, **프레임만 잘라 낸다.**
 * 문서 전체를 찍으면 배경 여백이 잔뜩 들어오고, 390px 로 잡으면 프레임이 잘린다.
 *
 * 뷰포트 폭 기본값은 1600. 잘라 내는 범위는 body 의 첫 요소 자식이 차지한 자리다.
 * 미리 headless Chrome 을 9222 포트로 띄워 둔다.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const [, , input, output, widthArg, scaleArg] = process.argv;
if (!input || !output) {
  console.error("사용법: node scripts/capture-html.mjs <입력.html> <출력.png> [폭=390] [배율=2]");
  process.exit(1);
}
const width = Number(widthArg ?? 1600);
const scale = Number(scaleArg ?? 2);

const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = targets.find((t) => t.type === "page");
if (!page) throw new Error("열린 페이지가 없다. Chrome 을 9222 포트로 띄웠는지 확인한다.");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let nextId = 1;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { resolve: res, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(JSON.stringify(m.error))) : res(m.result);
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => { const id = nextId++; pending.set(id, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable");
// 기준 화면 폭으로 고정한다. 높이는 캡처할 때 전체 문서로 늘린다.
await send("Emulation.setDeviceMetricsOverride", { width, height: 1200, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "file://" + resolve(input) });
await sleep(2500);

// 잘라 낼 자리를 찾는다. body 의 첫 요소 자식(= 폰 프레임)에 여백 16px 를 둘러 준다.
// 그런 자식이 없으면 문서 전체로 떨어진다.
const { result } = await send("Runtime.evaluate", {
  expression: `(() => {
    const el = document.body.firstElementChild;
    const pad = 16;
    if (!el) return JSON.stringify({ x: 0, y: 0,
      w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight });
    const r = el.getBoundingClientRect();
    return JSON.stringify({
      x: Math.max(0, Math.floor(r.left) - pad),
      y: Math.max(0, Math.floor(r.top + window.scrollY) - pad),
      w: Math.ceil(r.width) + pad * 2,
      h: Math.ceil(r.height) + pad * 2,
    });
  })()`,
  returnByValue: true,
});
const { x, y, w, h } = JSON.parse(result.value);

const { data } = await send("Page.captureScreenshot", {
  format: "png",
  clip: { x, y, width: w, height: h, scale },
  captureBeyondViewport: true,
});
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, Buffer.from(data, "base64"));
console.log(`  ${input} → ${output}  (${w}×${h} ×${scale})`);
ws.close();
