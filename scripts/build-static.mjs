// GitHub Pages 静态构建：把同一套 React 前端打成纯静态文件到
// dist-static/（index.html + assets/ + CNAME + favicon.png）。
// 与 Muse 面板版共用 client/src/App.tsx 等源码，区别只有入口
// （main.static.tsx，无宿主/widget）和数据层（浏览器直连 KPL
// 官网接口实时拉取，见 client/src/kpl.ts）。
//
// 所有资源引用都是相对路径（./assets/...），所以同一份产物既能
// 挂在 wh12334.github.io/AG-Matchdays/ 下，也能绑自定义域名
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
const outdir = join(root, "dist-static");

// 仓库里图片/字体是 base64 文本（assets-b64/），先还原缺失的。
await decodeAssets();

await rm(outdir, { force: true, recursive: true });
await mkdir(join(outdir, "assets"), { recursive: true });

const spaceSdkShim = {
  name: "space-sdk-shim",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk\/client$/ }, () => ({
      path: join(root, "client/src/static/space-sdk-client.ts"),
    }));
  },
};

const result = await Bun.build({
  entrypoints: [join(root, "client/src/main.static.tsx")],
  outdir: join(outdir, "assets"),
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

const js = result.outputs.find((o) => o.path.endsWith(".js"));
const css = result.outputs.find((o) => o.path.endsWith(".css"));
if (!js || !css) {
  console.error("构建产物缺少 JS 或 CSS", result.outputs.map((o) => o.path));
  process.exit(1);
}
const base = (p) => p.split("/").pop();

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、全部赛程与积分榜，数据来自 KPL 官网接口实时更新。" />
    <meta name="theme-color" content="#0d0508" />
    <link rel="icon" type="image/png" href="./favicon.png" />
    <title>AG Matchday · 成都AG超玩会比赛日程</title>
    <link rel="stylesheet" href="./assets/${base(css.path)}" />
    <script type="module" src="./assets/${base(js.path)}"></script>
  </head>
  <body>
    <div data-generated-space-root=""></div>
  </body>
</html>
`;
await writeFile(join(outdir, "index.html"), html);
await copyFile(
  join(root, "client/src/assets/logos/logo-ag.png"),
  join(outdir, "favicon.png"),
);
// 自定义域名：GitHub Pages 读产物根目录的 CNAME。
await writeFile(join(outdir, "CNAME"), "ag-matchday.cn\n");
await writeFile(join(outdir, ".nojekyll"), "");
console.log(`静态站已生成到 dist-static/（${base(js.path)} + ${base(css.path)}）`);
