# AG Matchday

成都AG超玩会比赛日程：下一场比赛倒计时、相关比赛、每日赛果、
全部赛程安排与一二三组积分榜。赛程与比分来自 KPL 官网数据接口
（`prod.comp.smoba.qq.com/leaguesite`），页面打开期间持续轮询
（直播/临开赛 10 秒、平时 30 秒），比分变化后每日赛果与积分榜
随之更新；积分榜按胜场（积分）→ 净胜局 → 胜负关系的顺序由
官方比赛结果计算。

同一套源码，两个运行形态：

- **GitHub Pages 静态站**（ag-matchday.cn）：浏览器直连 KPL 官网
  接口实时拉取——该接口回显任意 Origin 并允许跨域（2026-12-29
  实测），不需要中转或定时抓取。数据层在 `client/src/kpl.ts`，
  入口 `static/main.tsx`，构建 `scripts/build-static.mjs`
  产出 `dist-static/`（相对路径，挂子路径或绑域名根目录都行），
  `.github/workflows/deploy-pages.yml` 在 push 到 main 时自动部署。
- **Muse 面板版**：服务端 actions（`server/`）拉接口、缓存并算
  积分榜；前端优先走服务端，不可用时自动切到浏览器直连
  （`client/src/data.ts`）。

## 本地构建静态站

```bash
cp package.static.json package.json   # 静态版依赖清单（根 package.json 是面板版的）
bun install
bun scripts/build-static.mjs          # 产物在 dist-static/
```

## 上线（GitHub Pages + 自定义域名）

### 方式一：gh-pages 分支（已上线，当前方式）

多文件静态站推到 `gh-pages` 分支（`index.html` + `assets/`
带哈希的 JS/CSS/图片，根目录带 `CNAME`）。2026-12-29 瘦身：
以前是单个 2MB `index.html`（图片全内嵌），打开慢；现在
首屏只下约 0.5MB（gzip 后），其余图片用到才拉、浏览器缓存，
画面完全一样。图片在产物里是 `.b64.txt` base64 文本（推送
快照只支持 UTF-8），页面内小加载器解码成 Blob URL 显示。
首次上线只需：

1. 仓库 Settings → Pages → Build and deployment → Source 选
   **Deploy from a branch**，Branch 选 **gh-pages** / **(root)**，Save。
2. 等一两分钟，站点在 `https://sharkie-heng.github.io/AG-Matchdays/`
   可达（绑了 CNAME 后会跳转到 ag-matchday.cn，DNS 没配好前
   打不开是正常的，配好下面第 3 步即可）。
3. 域名 ag-matchday.cn 在 DNS 处添加记录（二选一，推荐 A 记录）：
   - A 记录 `@` → `185.199.108.153`、`185.199.109.153`、
     `185.199.110.153`、`185.199.111.153`（四条）
   - 或 CNAME 记录 `@`/`www` → `sharkie-heng.github.io`
     （根域名 CNAME 需要 DNS 服务商支持 ALIAS/ANAME）
4. DNS 生效后在 Settings → Pages 确认 Custom domain 是
   `ag-matchday.cn`，等证书签发后勾选 Enforce HTTPS。

以后改了源码重新发布：`bun scripts/build-static.mjs` 生成
`dist-static/`，把整目录更新到 gh-pages 分支即可（或让
Muse 推）。

### 方式二：GitHub Actions 自动部署（push main 自动发版）

Muse 的 GitHub App 没有写 workflow 文件的权限，所以
`.github/workflows/deploy-pages.yml` 需要在 GitHub 网页上手动建
一次：仓库页 Add file → Create new file，文件名填
`.github/workflows/deploy-pages.yml`，内容粘贴下面这段，提交后
把 Settings → Pages 的 Source 改选 **GitHub Actions**，之后每次
push 到 main 自动构建部署（数据是浏览器实时直连的，不需要
定时任务）。

```yaml
# 部署到 GitHub Pages（自定义域名 ag-matchday.cn，CNAME 由构建脚本写入产物）。
#
# 首次使用前需要在仓库 Settings → Pages 里把 Source 选为
# "GitHub Actions"，之后每次 push 到 main 都会自动构建部署，
# 也可以在 Actions 页手动 Run workflow。
#
# 数据是浏览器直连 KPL 官网接口实时拉的（见 client/src/kpl.ts），
# 不需要定时任务刷新数据；这里只负责发版。

name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.10
      # 根 package.json 是 Muse 面板版（含本地 file: 依赖），
      # 静态构建用 package.static.json 的依赖清单。
      - name: Use static dependency manifest
        run: cp package.static.json package.json
      - name: Install dependencies
        run: bun install
      - name: Build static site
        run: bun scripts/build-static.mjs
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist-static

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

## 二进制资源

队标、海报、子集字体在 `client/src/assets/`，但仓库里以 base64
文本存在 `assets-b64/`（源码快照推送只支持 UTF-8 文本），构建前
由 `scripts/assets.mjs decode` 自动还原。换了图片/字体后跑
`bun scripts/assets.mjs encode` 更新 `.b64` 并一起提交。

## 目录

- `client/` — React 前端（`src/App.tsx` 主界面，`src/theme.css`
  整套样式，`src/teams.tsx` 各战队队色、口号与官方队标映射，
  `src/kpl.ts` 浏览器直连数据层，`src/data.ts` 数据入口）
- `server/`、`drizzle/`、`space.json` — Muse 面板版服务端与元信息
- `static/` — GitHub Pages 静态版入口与宿主垫片
- `scripts/` — 静态构建与资源编解码
- `.github/workflows/deploy-pages.yml` — GitHub Pages 部署
