// GitHub Pages 静态构建：把同一套 React 前端打成纯静态文件到
// dist-static/（index.html + assets/ + CNAME + favicon.png）。
// 与 Muse 面板版共用 client/src/App.tsx 等源码，区别只有入口
// （static/main.tsx，无宿主/widget）和数据层（浏览器直连 KPL
// 官网接口实时拉取，见 client/src/kpl.ts）。
//
// 所有资源引用都是相对路径（./assets/...），所以同一份产物既能
// 挂在 sharkie-heng.github.io/AG-Matchdays/ 下，也能绑自定义域名
// ag-matchday.cn 根目录，不用改 base。
//
// 本地试：bun scripts/build-static.mjs && bunx serve dist-static
// CI 里由 .github/workflows/deploy-pages.yml 调用。

import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindPlugin from "bun-plugin-tailwind";
import { decodeAssets } from "./assets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// AG_SINGLE_FILE=1：整站打成单个 index.html（图片内嵌 data URI），
// 推到 gh-pages 分支即可上线，不依赖 Actions。默认多文件产物
// dist-static/ 给 Actions 部署用。
const SINGLE = process.env.AG_SINGLE_FILE === "1";
const outdir = join(root, SINGLE ? "dist-single" : "dist-static");

// 仓库里图片/字体是 base64 文本（assets-b64/），先还原缺失的。
await decodeAssets();

await rm(outdir, { force: true, recursive: true });
await mkdir(join(outdir, "assets"), { recursive: true });

const spaceSdkShim = {
  name: "space-sdk-shim",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({
      path: join(root, "static/space-sdk-client.ts"),
    }));
  },
};

// 单文件模式：图片内嵌为 data URI（Bun 的 dataurl loader 对
// png/webp 返回空串，实测不可用，故自己读文件拼）。
const inlineImages = {
  name: "inline-images",
  setup(build) {
    build.onLoad({ filter: /\.(webp|png)$/ }, async ({ path }) => {
      const { readFile } = await import("node:fs/promises");
      const mime = path.endsWith(".webp") ? "image/webp" : "image/png";
      const b64 = (await readFile(path)).toString("base64");
      return { contents: `export default "data:${mime};base64,${b64}";`, loader: "js" };
    });
  },
};

const result = await Bun.build({
  entrypoints: [join(root, "static/main.tsx")],
  outdir: join(outdir, "assets"),
  target: "browser",
  minify: true,
  naming: "[name]-[hash].[ext]",
  publicPath: "./assets/",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: SINGLE ? [tailwindPlugin, spaceSdkShim, inlineImages] : [tailwindPlugin, spaceSdkShim],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const js = result.outputs.find((o) => o.path.endsWith(".js"));
const css = result.outputs.find((o) => o.path.endsWith(".css"));
if (!js || !css) {
  console.error("构建产物缺少 JS 或 CSS", result.outputs.map((o) => o.path));
  process.exit(1);
}
const base = (p) => p.split("/").pop();

const { readFile } = await import("node:fs/promises");
// 内嵌进 <script>/<style> 时必须转义结束标签：打包后的 JS 里
// 有 React DOM 的字面量 "<script></script>"，原样内嵌会让浏览器
// 在那里提前结束脚本，剩下的压缩代码全变成页面正文显示。
// "<\/script>" 在 JS 字符串/正则里与原样等价，HTML 解析器则
// 不再把它当结束标签。CSS 同理转义 "</style"。
const escapeInline = (code, tag) =>
  code.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);
const inlineCss = SINGLE ? escapeInline(await readFile(css.path, "utf8"), "style") : null;
const inlineJs = SINGLE ? escapeInline(await readFile(js.path, "utf8"), "script") : null;
const faviconData = SINGLE
  ? `data:image/png;base64,${(await readFile(join(root, "client/src/assets/logos/logo-ag.png"))).toString("base64")}`
  : "./favicon.png";
const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、全部赛程与积分榜，数据来自 KPL 官网接口实时更新。" />
    <meta name="theme-color" content="#0d0508" />
    <link rel="icon" type="image/png" href="${faviconData}" />
    <title>AG Matchday · 成都AG超玩会比赛日程</title>
    ${SINGLE ? `<style>${inlineCss}</style>` : `<link rel="stylesheet" href="./assets/${base(css.path)}" />`}
    ${SINGLE ? `<script type="module">${inlineJs}</script>` : `<script type="module" src="./assets/${base(js.path)}"></script>`}
  </head>
  <body>
    <div data-generated-space-root=""></div>
  </body>
</html>
`;
// 自检：单文件版里 </script> / </style> 只能各出现一次（真正的
// 结束标签），多一次就说明内嵌代码没转义干净，宁可构建失败
// 也不能把会显示成正文代码的 index.html 发出去。
if (SINGLE) {
  for (const tag of ["script", "style"]) {
    const closes = html.match(new RegExp(`</${tag}`, "gi"))?.length ?? 0;
    if (closes !== 1) {
      console.error(`单文件 index.html 里 </${tag}> 出现 ${closes} 次，内嵌代码转义不干净`);
      process.exit(1);
    }
  }
}
await writeFile(join(outdir, "index.html"), html);
if (!SINGLE) {
  await copyFile(
    join(root, "client/src/assets/logos/logo-ag.png"),
    join(outdir, "favicon.png"),
  );
}
// 自定义域名：GitHub Pages 读产物根目录的 CNAME。
await writeFile(join(outdir, "CNAME"), "ag-matchday.cn\n");
await writeFile(join(outdir, ".nojekyll"), "");
if (SINGLE) await rm(join(outdir, "assets"), { force: true, recursive: true });
console.log(
  SINGLE
    ? "单文件静态站已生成到 dist-single/index.html"
    : `静态站已生成到 dist-static/（${base(js.path)} + ${base(css.path)}）`,
);
