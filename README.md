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
  入口 `client/src/main.static.tsx`，构建 `scripts/build-static.mjs`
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

1. 仓库 Settings → Pages → Build and deployment → Source 选
   **GitHub Actions**。
2. push 到 main（或在 Actions 页手动 Run workflow），等
   "Deploy to GitHub Pages" 跑完，站点先在
   `https://wh12334.github.io/AG-Matchdays/` 可达。
3. 域名 ag-matchday.cn 在 DNS 处添加记录（二选一，推荐 A 记录）：
   - A 记录 `@` → `185.199.108.153`、`185.199.109.153`、
     `185.199.110.153`、`185.199.111.153`（四条）
   - 或 CNAME 记录 `@`/`www` → `wh12334.github.io`
     （根域名 CNAME 需要 DNS 服务商支持 ALIAS/ANAME）
4. DNS 生效后在 Settings → Pages 填 Custom domain
   `ag-matchday.cn`（产物里已带 CNAME 文件），等证书签发后
   勾选 Enforce HTTPS。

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
- `scripts/` — 静态构建与资源编解码
- `.github/workflows/deploy-pages.yml` — GitHub Pages 部署
