# AG Matchday

成都AG超玩会比赛日程面板：下一场比赛倒计时、相关比赛、每日赛果、
全部赛程安排与一二三组积分榜。赛程与比分来自 KPL 官网数据接口
（`prod.comp.smoba.qq.com/leaguesite`），打开页面期间持续轮询，
比分变化后每日赛果与积分榜随之更新；积分榜按胜场（积分）→
净胜局 → 胜负关系的顺序由官方比赛结果计算。

这是 Muse 网页应用（TypeScript Space）的源码快照：

- `client/` — React 前端（`client/src/App.tsx` 为主界面，
  `client/src/theme.css` 为整套样式，`client/src/teams.tsx`
  为各战队队色、口号与官方队标映射）
- `server/` — 服务端 actions（拉取 KPL 接口、计算积分榜）与数据库 schema
- `drizzle/` — 数据库迁移
- `space.json` — 应用元信息

注：本次快照推送只包含文本源码。二进制资源（战队队标、海报图、
子集字体，位于 `client/src/assets/`）以及本地数据库、
`node_modules` 和构建产物未包含在内；直接克隆后需补齐
`client/src/assets/` 下的图片与字体文件才能完整构建。
