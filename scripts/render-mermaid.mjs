/**
 * Mermaid 다이어그램을 PNG 로 뽑는다 — 보고서(docx)에 바로 넣기 위한 것.
 *
 * 왜 PNG 인가: 보고서가 Word 문서라 Mermaid 코드나 HTML 을 그대로 넣을 수 없다.
 * 기존 산출물은 HTML·PDF 로 뽑았는데, 그건 문서에 붙이려면 다시 캡처해야 한다.
 *
 * 쓰는 법:
 *   node scripts/render-mermaid.mjs <입력> <출력.png> [배율]
 *
 *   <입력>  .md 파일(안의 첫 ```mermaid 블록을 쓴다) 또는 .mmd 파일(전체를 쓴다)
 *   [배율]  기본 2. 보고서 인쇄용이라 2 이상을 권한다.
 *
 * 예:
 *   node scripts/render-mermaid.mjs ui/ia.md docs/report/images/ia.png
 *   node scripts/render-mermaid.mjs docs/architecture/module-view.mmd out.png 3
 *
 * 미리 headless Chrome 을 띄워 둬야 한다 (web/scripts/drive.mjs 와 같은 방식):
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
 *     --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/cf-render about:blank
 *
 * 배경은 흰색으로 둔다. 앱은 다크 테마지만 보고서는 흰 종이다.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, extname } from "node:path";

const [, , input, output, scaleArg] = process.argv;
if (!input || !output) {
  console.error("사용법: node scripts/render-mermaid.mjs <입력.md|.mmd> <출력.png> [배율]");
  process.exit(1);
}
const scale = Number(scaleArg ?? 2);

/** .md 면 첫 번째 ```mermaid 블록만, .mmd 면 파일 전체를 쓴다. */
function readDiagram(path) {
  const text = readFileSync(path, "utf8");
  if (extname(path) === ".mmd") return text.trim();

  const match = text.match(/```mermaid\s*\n([\s\S]*?)```/);
  if (!match) throw new Error(`${path} 에 \`\`\`mermaid 블록이 없다`);
  return match[1].trim();
}

const diagram = readDiagram(input);

// Mermaid 를 CDN 에서 불러 그린다. 글꼴은 앱과 같은 Pretendard 를 쓴다.
const html = `<!doctype html>
<html><head><meta charset="utf-8">
<link href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css" rel="stylesheet">
<style>
  body { margin: 0; padding: 24px; background: #ffffff; font-family: Pretendard, sans-serif; }
  #d { display: inline-block; }
</style>
</head><body><div id="d"></div>
<script type="module">
  import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
  mermaid.initialize({ startOnLoad: false, theme: "neutral", fontFamily: "Pretendard, sans-serif" });
  const { svg } = await mermaid.render("g", ${JSON.stringify(diagram)});
  document.getElementById("d").innerHTML = svg;

  // Mermaid 는 svg 에 max-width 를 걸어 둔다. 그대로 두면 넓은 다이어그램이 창 폭에
  // 눌려 글자가 읽을 수 없게 작아진다. viewBox 의 원래 크기로 되돌린다.
  const el = document.querySelector("#d svg");
  // 역슬래시 이스케이프를 쓰지 않는다 — 이 코드는 JS 템플릿 리터럴 안에 들어가서
  // \\s 가 s 로 바뀌어 정규식이 망가진다. 문자 클래스로 쓴다.
  const [, , w, h] = el.getAttribute("viewBox").trim().split(/[ ,]+/).map(Number);
  el.style.maxWidth = "none";
  el.setAttribute("width", w);
  el.setAttribute("height", h);

  window.__done = true;
</script>
</body></html>`;

const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = targets.find((t) => t.type === "page");
if (!page) throw new Error("열린 페이지가 없다. headless Chrome 을 9222 포트로 띄웠는지 확인한다.");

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable");

// 뷰포트를 넓게 잡는다. 기본 크기(800×600)로 두면 넓은 다이어그램이 레이아웃 단계에서
// 눌려 버려, 나중에 max-width 를 풀어도 이미 줄어든 크기로 그려진다.
await send("Emulation.setDeviceMetricsOverride", {
  width: 4000,
  height: 4000,
  deviceScaleFactor: 1,
  mobile: false,
});

await send("Page.navigate", { url: "data:text/html;charset=utf-8," + encodeURIComponent(html) });

// Mermaid 가 CDN 에서 내려오고 그릴 때까지 기다린다. 끝났는지는 __done 으로 본다.
let ready = false;
for (let i = 0; i < 40; i++) {
  await sleep(500);
  const { result } = await send("Runtime.evaluate", { expression: "window.__done === true", returnByValue: true });
  if (result.value) { ready = true; break; }
}
if (!ready) throw new Error("Mermaid 렌더가 끝나지 않았다 (CDN 접속 또는 다이어그램 문법 확인)");

// 그려진 SVG 의 크기만큼만 잘라 낸다. 여백은 body padding 24px 로 이미 들어 있다.
const { result: box } = await send("Runtime.evaluate", {
  expression: `(() => { const r = document.querySelector("#d svg").getBoundingClientRect();
    return JSON.stringify({ x: 0, y: 0, width: Math.ceil(r.right) + 24, height: Math.ceil(r.bottom) + 24 }); })()`,
  returnByValue: true,
});
const clip = { ...JSON.parse(box.value), scale };

const { data } = await send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true });
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, Buffer.from(data, "base64"));

console.log(`  ${input} → ${output}  (${clip.width}×${clip.height} ×${scale} = ${clip.width * scale}×${clip.height * scale}px)`);
ws.close();
