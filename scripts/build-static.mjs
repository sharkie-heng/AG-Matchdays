// GitHub Pages 静态构建：把同一套 React 前端打成纯静态文件到
// dist-static/，整目录推 gh-pages 分支即可上线（自定义域名
// ag-matchday.cn，CNAME 在产物根目录）。与 Muse 面板版共用
// client/src/App.tsx 等源码，区别只有入口（static/main.tsx，
// 无宿主/widget）和数据层（浏览器直连 KPL 官网接口实时拉取，
// 见 client/src/kpl.ts）。
//
// 瘦身（2026-12-29）：以前整站打成单个 2MB index.html（图片
// base64 全内嵌，连没显示的海报/页脚图也塞进首屏），国内打开
// GitHub Pages 时一卡就整页白等。现在多文件并行加载：
// index.html 只有几 KB，JS/CSS 带哈希文件名（GitHub Pages 自动
// gzip，浏览器可缓存，改版只下变了的文件），图片拆成独立文件
// 按需拉——当前海报/横幅/队标先到，另一张海报和鲨银小屋的图
// 用到才下。画面与单文件版完全一样。
//
// 为什么图片是 .b64.txt 文本而不是 .webp 二进制：推送走 GitHub
// 快照（push_files）只支持 UTF-8 文本。所以图片以 base64 文本
// 存 assets/*.b64.txt，index.html 里一小段加载器把
// <img src="asset:..."> 换成解码后的 Blob URL（带缓存，同一张
// 图只下一次）。字体子集很小，直接 data URI 内嵌进 CSS。
// 所有引用都是相对路径，挂子路径或绑域名根目录都行。
//
// 本地试：bun scripts/build-static.mjs && bunx serve dist-static

import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import tailwindPlugin from "bun-plugin-tailwind";
import { decodeAssets } from "./assets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = join(root, "dist-static");
const assetsDir = join(outdir, "assets");

// 仓库里图片/字体是 base64 文本（assets-b64/），先还原缺失的。
await decodeAssets();

await rm(outdir, { force: true, recursive: true });
await mkdir(assetsDir, { recursive: true });

const spaceSdkShim = {
  name: "space-sdk-shim",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({
      path: join(root, "static/space-sdk-client.ts"),
    }));
  },
};

const result = await Bun.build({
  entrypoints: [join(root, "static/main.tsx")],
  outdir: assetsDir,
  target: "browser",
  minify: true,
  naming: "[name]-[hash].[ext]",
  publicPath: "./assets/",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwindPlugin, spaceSdkShim],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const base = (p) => p.split("/").pop();
const js = result.outputs.find((o) => o.path.endsWith(".js"));
const css = result.outputs.find((o) => o.path.endsWith(".css"));
if (!js || !css) {
  console.error("构建产物缺少 JS 或 CSS", result.outputs.map((o) => o.path));
  process.exit(1);
}

// 二进制产物转文本：字体内嵌 CSS，图片转 .b64.txt 并把 JS 里的
// 引用改成 asset: 占位（加载器运行时换成 Blob URL）。
let cssText = await readFile(css.path, "utf8");
let jsText = await readFile(js.path, "utf8");
let faviconAsset = null;
for (const name of await readdir(assetsDir)) {
  const path = join(assetsDir, name);
  if (name.endsWith(".woff2")) {
    const b64 = (await readFile(path)).toString("base64");
    cssText = cssText.replaceAll(
      `./assets/${name}`,
      `data:font/woff2;base64,${b64}`,
    );
    await rm(path);
  } else if (/\.(webp|png)$/.test(name)) {
    const b64 = (await readFile(path)).toString("base64");
    await writeFile(join(assetsDir, `${name}.b64.txt`), b64);
    await rm(path);
    jsText = jsText.replaceAll(`./assets/${name}`, `asset:${name}.b64.txt`);
    if (name.startsWith("logo-ag-")) faviconAsset = `${name}.b64.txt`;
  }
}
await writeFile(css.path, cssText);
await writeFile(js.path, jsText);
if (!faviconAsset) {
  console.error("构建产物缺少 AG 队标（favicon）");
  process.exit(1);
}

// 图片加载器：把 <img src="asset:xxx.b64.txt">（和 favicon 的
// <link href="asset:...">）换成解码后的 Blob URL。同一文件只
// 拉一次；React 重渲染时 src 属性不变，不会把换好的图打回去，
// 组件重挂载时新 img 会再次命中缓存瞬间换上。
const loader = `(()=>{const c=new Map();const load=n=>{if(!c.has(n))c.set(n,fetch("./assets/"+n).then(r=>r.text()).then(t=>{const b=atob(t.trim());const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:n.includes(".webp.")?"image/webp":"image/png"}))}));return c.get(n)};const fix=el=>{const a=el.tagName==="LINK"?"href":"src";const v=el.getAttribute(a);if(v&&v.startsWith("asset:")){const n=v.slice(6);load(n).then(u=>{if(el.getAttribute(a)==="asset:"+n)el.setAttribute(a,u)}).catch(()=>{})}};const scan=r=>{if(r.nodeType!==1)return;if(r.matches&&r.matches('img[src^="asset:"],link[href^="asset:"]'))fix(r);if(r.querySelectorAll)r.querySelectorAll('img[src^="asset:"],link[href^="asset:"]').forEach(fix)};new MutationObserver(ms=>{for(const m of ms){if(m.type==="attributes")fix(m.target);else m.addedNodes.forEach(scan)}}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","href"]});scan(document.documentElement)})();`;

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、全部赛程与积分榜，数据来自 KPL 官网接口实时更新。" />
    <meta name="theme-color" content="#0d0508" />
    <link rel="icon" type="image/webp" href="asset:${faviconAsset}" />
    <link rel="preconnect" href="https://prod.comp.smoba.qq.com" crossorigin />
    <title>AG Matchday · 成都AG超玩会比赛日程</title>
    <style>img[src^="asset:"]{visibility:hidden}</style>
    <script>${loader}</script>
    <link rel="stylesheet" href="./assets/${base(css.path)}" />
    <script type="module" src="./assets/${base(js.path)}"></script>
  </head>
  <body>
    <div data-generated-space-root=""></div>
  </body>
</html>
`;
await writeFile(join(outdir, "index.html"), html);
// 自定义域名：GitHub Pages 读产物根目录的 CNAME。
await writeFile(join(outdir, "CNAME"), "ag-matchday.cn\n");
await writeFile(join(outdir, ".nojekyll"), "");

// 自检：产物必须全是 UTF-8 文本（快照推送限制），且 JS/CSS 里
// 不能残留指向已删二进制文件的引用——宁可构建失败也不能把
// 破图站发出去。
const walk = async (dir) => {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
};
let total = 0;
let totalGzip = 0;
for (const p of await walk(outdir)) {
  const bytes = await readFile(p);
  const text = bytes.toString("utf8");
  if (!Buffer.from(text, "utf8").equals(bytes)) {
    console.error(`产物不是 UTF-8 文本：${p}`);
    process.exit(1);
  }
  if (/\.(js|css)$/.test(p) && /\.\/assets\/[^"']+\.(webp|png|woff2)["']/.test(text)) {
    console.error(`产物残留二进制引用：${p}`);
    process.exit(1);
  }
  total += bytes.length;
  totalGzip += gzipSync(bytes).length;
  console.log(
    `  ${p.slice(outdir.length + 1)}  ${(bytes.length / 1024).toFixed(1)}KB` +
      `（gzip ${(gzipSync(bytes).length / 1024).toFixed(1)}KB）`,
  );
}
console.log(
  `静态站已生成到 dist-static/：共 ${(total / 1024).toFixed(0)}KB，` +
    `gzip 后 ${(totalGzip / 1024).toFixed(0)}KB（首屏只下其中一部分，` +
    `其余图片用到才拉、浏览器缓存）`,
);
