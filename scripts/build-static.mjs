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
    build.onResolve({ filter: /^@hatch\/space-sdk\/fields$/ }, () => ({
      path: join(root, "static/space-sdk-fields.ts"),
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
  } else if (/\.mp4$/.test(name)) {
    // 介绍视频同样走 base64 文本发布（快照推送只收 UTF-8）：
    // 但整份 11.2MB base64 单次推送会被通道以 413 拒收，故
    // 按 200 万字符切成 .mp4.b64.part<i>.txt 分片分批推，
    // JS 引用改成 asset:<name>.b64.parts 虚拟名，页内加载器
    // 在 <video> 挂载时按序拉齐分片、拼回解码成 video/mp4
    // 的 Blob URL。视频只在访客点播放键、<video> 挂载后才
    // 会被拉取，不进首屏。源文件是空间版同款网页交付版
    // （8.4MB，见 client/src/App.tsx 的白屏修复注释）。
    const b64 = (await readFile(path)).toString("base64");
    const PART = 2000000;
    for (let i = 0, p = 0; i < b64.length; i += PART, p++) {
      await writeFile(
        join(assetsDir, `${name}.b64.part${p}.txt`),
        b64.slice(i, i + PART),
      );
    }
    await rm(path);
    jsText = jsText.replaceAll(`./assets/${name}`, `asset:${name}.b64.parts`);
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
const loader = `(()=>{const c=new Map();const load=n=>{if(!c.has(n))c.set(n,(async()=>{let t;if(n.endsWith(".parts")){const base=n.slice(0,-6);t="";for(let i=0;;i++){const r=await fetch("./assets/"+base+".part"+i+".txt");if(!r.ok)break;t+=await r.text()}}else{t=await(await fetch("./assets/"+n)).text()}const b=atob(t.trim());const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:n.includes(".mp4.")?"video/mp4":n.includes(".webp.")?"image/webp":"image/png"}))})());return c.get(n)};window.__agAssetLoad=load;const fix=el=>{const a=el.tagName==="LINK"?"href":"src";const v=el.getAttribute(a);if(v&&v.startsWith("asset:")){const n=v.slice(6);load(n).then(u=>{if(el.getAttribute(a)==="asset:"+n)el.setAttribute(a,u)}).catch(()=>{})}if(el.tagName==="VIDEO"){const p=el.getAttribute("poster");if(p&&p.startsWith("asset:")){const n=p.slice(6);load(n).then(u=>{if(el.getAttribute("poster")==="asset:"+n)el.setAttribute("poster",u)}).catch(()=>{})}}};const Q='img[src^="asset:"],link[href^="asset:"],video[src^="asset:"],video[poster^="asset:"]';const scan=r=>{if(r.nodeType!==1)return;if(r.matches&&r.matches(Q))fix(r);if(r.querySelectorAll)r.querySelectorAll(Q).forEach(fix)};new MutationObserver(ms=>{for(const m of ms){if(m.type==="attributes")fix(m.target);else m.addedNodes.forEach(scan)}}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","href","poster"]});scan(document.documentElement)})();`;

// ---- PWA（可添加到主屏幕）----
// 名称 AG Matchday，全部图标统一网站自己的 logo：阿银 ×
// Sharkie Heng（正方形裁切主体、白底），不用 AG 队标。
// 华为手机（HarmonyOS NEXT，华为浏览器 ArkWeb）添加至桌面
// 多次只显示黄圆圈蓝字 A 占位。Cloudflare 日志实测：手机
// 把 favicon/apple-touch/manifest 图标全部下载成功（200、
// 全字节），无后台代抓被拦记录，问题在下载之后本地拒绝
// 图标。与正常站点（百度/B站/OKX）对比，本站原差异：图标
// 文件过大（180 图 47KB、192 图 53KB、512 图 254KB，正常
// 站多在 0.3–12KB）、favicon.ico 为 PNG 压缩条目（百度/
// B站为 BMP 条目）、声明入口过多（7 条 icon 链接 + manifest
// 里 SVG/maskable/180 条目 + mask-icon，正常站只有
// shortcut icon + apple-touch-icon + 极简 manifest）。
// v6 逐项对齐正常站：图标量化瘦身（调色板 PNG 与百度/
// OKX 同类）、favicon.ico 改 BMP 条目（16/32/48/64）、
// head 只留 shortcut icon + 192 PNG + apple-touch-icon +
// manifest、manifest 极简（name/short_name 均为
// AG Matchday，图标只 192/512/maskable 三条 PNG）。
// v7 修正 v6 ICO 的格式缺陷：旧 ICO 目录 planes=0 且
// BMP 条目缺 AND 掩码（正常站如百度/B站均为 planes=1
// 且带完整掩码），华为解析器可能因此整图拒绝、桌面只剩
// 首字母 A；v7 ICO 按规范重做（planes=1、XOR+AND 掩码
// 齐全）。人物主体同时重新居中（非白边界中心对齐画布
// 中心，四边留白均衡，maskable 裁切安全），文件名升 v7
// 绕开华为对旧图标/404 的负缓存；SW 安装改逐个缓存、
// 单个图标失败不再拖垮整个 SW（PWA 可安装性）。
// 根目录默认路径 /favicon.ico、/apple-touch-icon.png、
// /apple-touch-icon-precomposed.png 等继续齐发（华为日志
// 实测会抓默认路径）。图标 base64 文本存 static/pwa/
// *.b64.txt，构建时解码成真实文件；线上二进制由同域名
// Cloudflare Worker ag-matchday-icons 回源抓 icons/*.b64.txt
// 解码下发（GitHub 快照推送只收 UTF-8 文本），Worker
// 路径表须与这里同步。
const pwaB64 = async (name) =>
  (await readFile(join(root, "static/pwa", name), "utf8")).trim();
const appleIcon = await pwaB64("apple-touch-icon-180.png.b64.txt");
const icon192 = await pwaB64("icon-192.png.b64.txt");
const icon512 = await pwaB64("icon-512.png.b64.txt");
const faviconIco = await pwaB64("favicon.ico.b64.txt");
// SVG 图标（已不声明，仅旧缓存页面可能抓）：内嵌同一张
// 居中后的 192 PNG logo，与其它尺寸构图一致。
const iconSvg = (frac) => {
  const d = Math.round(512 * frac);
  const o = Math.round((512 - d) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#ffffff"/><image x="${o}" y="${o}" width="${d}" height="${d}" href="data:image/png;base64,${icon192}"/></svg>\n`;
};
const manifest = {
  name: "AG Matchday",
  short_name: "AG Matchday",
  id: "/",
  start_url: "/",
  scope: "/",
  lang: "zh-CN",
  display: "standalone",
  background_color: "#fff8f2",
  theme_color: "#fff8f2",
  icons: [
    { src: "https://ag-matchday.cn/icons/icon-192-v7.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "https://ag-matchday.cn/icons/icon-512-v7.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "https://ag-matchday.cn/icons/icon-512-v7.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};
// Service worker：只缓存本站静态文件（页面网络优先，保证拿到
// 新版；带哈希的 JS/CSS/图片缓存优先）。KPL 官网接口与提醒接口
// 是跨域请求，一律直连不缓存，比分与订阅永远实时。另带 Web
// Push 展示：提醒服务器到点推来的比赛提醒在这里弹系统通知。
const serviceWorker = `const CACHE = "ag-matchday-v7";
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.allSettled(
          ["./", "./manifest.webmanifest", "./icons/icon-192-v7.png", "./icons/icon-512-v7.png", "./icons/favicon-v7.ico", "./icons/apple-touch-icon-v7.png", "./favicon.ico", "./apple-touch-icon.png", "./apple-touch-icon-precomposed.png"].map(
            (path) => c.add(path),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./", copy));
          return res;
        })
        .catch(() => caches.match("./")),
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        }),
    ),
  );
});
// Web Push：提醒服务器（api.ag-matchday.cn）到点推来的比赛
// 提醒，载荷是 JSON {title, body, tag, url, icon}；展示系统
// 通知，点击打开站点（已开着就聚焦）。载荷解析失败也必须
// 弹一条兜底通知——userVisibleOnly 订阅不弹会被浏览器警告。
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch (err) {
    data = {};
  }
  const title = data.title || "比赛即将开始";
  const options = {
    body: data.body || "",
    tag: data.tag || undefined,
    icon: data.icon || "./icons/icon-192-v7.png",
    badge: "./icons/icon-192-v7.png",
    data: { url: data.url || "./" },
  };
  e.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if ("focus" in client) return client.focus();
        }
        return clients.openWindow(target);
      }),
  );
});
`;

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、全部赛程与积分榜，数据来自 KPL 官网接口实时更新。" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fff8f2" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1a0e13" />
    <link rel="shortcut icon" href="https://ag-matchday.cn/icons/favicon-v7.ico" type="image/x-icon" />
    <link rel="icon" type="image/png" sizes="192x192" href="https://ag-matchday.cn/icons/icon-192-v7.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="https://ag-matchday.cn/icons/apple-touch-icon-v7.png" />
    <link rel="manifest" href="https://ag-matchday.cn/manifest.webmanifest" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="AG Matchday" />
    <meta property="og:title" content="AG Matchday · 成都AG超玩会比赛日程" />
    <meta property="og:description" content="成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、全部赛程与积分榜，数据来自 KPL 官网接口实时更新。" />
    <meta property="og:url" content="https://ag-matchday.cn/" />
    <meta property="og:image" content="https://ag-matchday.cn/icons/icon-512-v7.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="512" />
    <meta property="og:image:height" content="512" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="AG Matchday · 成都AG超玩会比赛日程" />
    <meta name="twitter:image" content="https://ag-matchday.cn/icons/icon-512-v7.png" />
    <meta name="application-name" content="AG Matchday" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="AG Matchday" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <link rel="preconnect" href="https://prod.comp.smoba.qq.com" crossorigin />
    <title>AG Matchday · 成都AG超玩会比赛日程</title>
    <style>img[src^="asset:"]{visibility:hidden}</style>
    <script>${loader}</script>
    <link rel="stylesheet" href="./assets/${base(css.path)}" />
    <script type="module" src="./assets/${base(js.path)}"></script>
  </head>
  <body>
    <div data-generated-space-root=""></div>
    <script>(function(){var ua=navigator.userAgent||"";var desktop=/Windows|X11/.test(ua)||(/Macintosh|Mac OS X/.test(ua)&&((navigator.maxTouchPoints||0)===0||(typeof matchMedia==="function"&&matchMedia("(hover: hover) and (pointer: fine)").matches)));if(desktop){var m=document.querySelector('link[rel="manifest"]');if(m)m.remove();return}if("serviceWorker" in navigator&&location.protocol==="https:"){addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}})();</script>
  </body>
</html>
`;
await writeFile(join(outdir, "index.html"), html);
await mkdir(join(outdir, "icons"), { recursive: true });
// v7 是现行链接指向的新文件名（绕开旧缓存）；旧版名与根目录
// 默认名保留，给已缓存旧页面的浏览器和只抓默认路径的浏览器。
await writeFile(join(outdir, "icons/icon-192-v7.png"), Buffer.from(icon192, "base64"));
await writeFile(join(outdir, "icons/icon-512-v7.png"), Buffer.from(icon512, "base64"));
await writeFile(join(outdir, "icons/apple-touch-icon-v7.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "icons/favicon-v7.ico"), Buffer.from(faviconIco, "base64"));
// 图标 base64 文本版：随 gh-pages 推送（文本），线上 Worker
// ag-matchday-icons 回源抓这四份解码后下发 PNG/ICO 字节
// （阿银 logo 图标文件大，塞不进 Worker 脚本参数）。
await writeFile(join(outdir, "icons/icon-192-v7.png.b64.txt"), icon192);
await writeFile(join(outdir, "icons/icon-512-v7.png.b64.txt"), icon512);
await writeFile(join(outdir, "icons/apple-touch-icon-v7.png.b64.txt"), appleIcon);
await writeFile(join(outdir, "icons/favicon-v7.ico.b64.txt"), faviconIco);
await writeFile(join(outdir, "icons/icon-192-v6.png"), Buffer.from(icon192, "base64"));
await writeFile(join(outdir, "icons/icon-512-v6.png"), Buffer.from(icon512, "base64"));
await writeFile(join(outdir, "icons/apple-touch-icon-v6.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "icons/favicon-v6.ico"), Buffer.from(faviconIco, "base64"));
await writeFile(join(outdir, "icons/icon-192-v3.png"), Buffer.from(icon192, "base64"));
await writeFile(join(outdir, "icons/icon-512-v3.png"), Buffer.from(icon512, "base64"));
await writeFile(join(outdir, "icons/apple-touch-icon-v3.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "icons/icon-192.png"), Buffer.from(icon192, "base64"));
await writeFile(join(outdir, "icons/icon-512.png"), Buffer.from(icon512, "base64"));
await writeFile(join(outdir, "apple-touch-icon.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "apple-touch-icon-precomposed.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "apple-touch-icon-180x180.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "apple-touch-icon-180x180-precomposed.png"), Buffer.from(appleIcon, "base64"));
await writeFile(join(outdir, "favicon.ico"), Buffer.from(faviconIco, "base64"));
await writeFile(join(outdir, "favicon.png"), Buffer.from(icon192, "base64"));
// Windows 磁贴配置（文本，可随 gh-pages 推送）。
await writeFile(
  join(outdir, "browserconfig.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<browserconfig><msapplication><tile><square150x150logo src="https://ag-matchday.cn/icons/icon-192-v7.png"/><TileColor>#fff8f2</TileColor></tile></msapplication></browserconfig>\n`,
);
await writeFile(join(outdir, "icons/icon.svg"), iconSvg(0.98));
await writeFile(join(outdir, "icons/icon-maskable.svg"), iconSvg(0.8));
await writeFile(
  join(outdir, "manifest.webmanifest"),
  JSON.stringify(manifest, null, 2) + "\n",
);
await writeFile(join(outdir, "sw.js"), serviceWorker);
// 自定义域名：GitHub Pages 读产物根目录的 CNAME。
await writeFile(join(outdir, "CNAME"), "ag-matchday.cn\n");
await writeFile(join(outdir, ".nojekyll"), "");

// 自检：除真实图标（png/ico）外产物全是 UTF-8 文本，且 JS/CSS 里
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
  if (!/\.(png|ico)$/.test(p) && !Buffer.from(text, "utf8").equals(bytes)) {
    console.error(`产物不是 UTF-8 文本：${p}`);
    process.exit(1);
  }
  if (/\.(js|css)$/.test(p) && /\.\/assets\/[^"']+\.(webp|png|woff2|mp4)["']/.test(text)) {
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
