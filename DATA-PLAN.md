# Data Plan

## Context provenance
- `好，做一个AG比赛日程小面板` (verbatim request; a small Chinese schedule panel for Chengdu AG)
- `已知赛程（2027 KPL春季赛第一轮，Asia/Shanghai，已核实）：2026-12-30 17:00 成都AG vs 长沙TES.A；2027-01-02 20:00 北京JDG vs 成都AG；2027-01-09 20:00 成都AG vs 广州TTG；2027-01-15 20:00 成都AG vs 武汉eStarPro；2027-01-17 20:00 成都AG vs 上海RNG.M。每场赛前30分钟已设聊天提醒。面板中文，突出下一场和倒计时。` (parent-agent handoff with verified first-round fixtures; these exact five matches seed the panel once, and the 30-minute chat reminder is shown as already set)
- Refresh trigger handed off: `cron: weekly` (install one weekly scheduled refresh of the schedule)

## Tested sources
### ctx.tool.web_search (runtime refresh channel)
**Used by**: `refreshSchedule` action (manual button + weekly cron)
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-ag.ts` with `ctx.tool.web_search("2027 KPL春季赛 成都AG超玩会 赛程 12月30日 TES.A", { language_code: "zh" })`
**Sample output**: 11 results; zh.wikipedia 2027 KPL春季赛 page (season 2026-12-30 to 2027-04-03, first round Dec 30–Jan 17, AG vs 长沙TES.A on Dec 30); blog.opinion.trade confirms Dec 30 17:00 Beijing AG vs TES.A; clutchscore lists Jan 2 12:00 UTC JD Gaming vs AG Super Play (= 20:00 Beijing), matching the handed-off fixtures.
**Processing**: refresh runs 2 Chinese web searches (AG upcoming fixtures; AG recent results), pipes snippets through `ctx.inference.complete` with a strict schema (only matches explicitly stated in snippets, Asia/Shanghai times, score only if stated), then upserts by match date+opponent through the SDK `refreshData` helper so a failed/empty fetch keeps stored rows. Existing seeded fixtures are never deleted by a refresh.

## Long-term data behavior
- **Refresh policy**: weekly cron (`cron.add_artifact_action`) calling `refreshSchedule`, plus a manual 刷新赛程 button; read path serves stored rows immediately.
- **Growth**: matches table grows as later rounds (第二轮 from Jan 21, playoffs) are announced and picked up by refresh; results/scores fill in after matches.
- **Ordering**: by start time ascending; next match = first future match, hero with live countdown.
- **Time semantics**: all match times stored as UTC instants derived from Asia/Shanghai wall times; displayed in Asia/Shanghai with weekday; countdown computed client-side each second.

## Team identity elements (2026-12-29 visual edit)
User asked for richer team elements/icons and to search the web; parent handoff: use team-color badges with abbreviation lettering, do not reuse official logo images. Searched 2026-12-29:
- 成都AG: 应援色「AG红」红黑配色，吉祥物「银小满」（熊猫）、向日葵、队宠西瓜 — https://bbs.hupu.com/631832409.html
- 长沙TES.A: 应援色红色（滔搏，Top Esports Armor）— https://news.17173.com/content/01202026/215223463.shtml
- 北京JDG: Dresscode 红色/黑色，「所信 京刃破晓」— https://news.17173.com/content/11142026/134820916.shtml
- 广州TTG: 昵称「甜甜糕」，吉祥物咩咩，配色以蓝色为主 — https://new.233leyuan.com/post-detail/1780531672872910848
- 武汉eStarPro: 「星辰蓝」/e星蓝，星星元素，主场灵感黄鹤楼 — https://game.xiaomi.com/viewpoint/1182132099_1602177325292_100
- 上海RNG.M: RNG 皇冠+剑、黑金配色 — https://www.cbljj.cn/guankatongguan/yxzddhgzmsj-gnwjdzdb/
- 第一组六队即以上六队 — https://news.qq.com/rain/a/20261217A0F4LY00
Processing: `client/src/teams.tsx` holds each team's colors/motif/element. Header panda art is a generated illustration (`client/src/assets/ag-panda.webp`, red-black jersey panda holding a sunflower, evoking 银小满/向日葵, no text/logo).

### Official team logos (user explicitly requested 2026-12-29: 直接用各队官方logo)
Sourced via image-search skill, preflighted with cross-origin referer, bytes owned under `client/src/assets/logos/` (resized ≤640px; TES source text row was clipped, so cropped to the helmet mark):
- 成都AG: https://shp.qpic.cn/cfwebcap/0/97635980524cd5e0e886f3089d6e41d6/0?width=2000&height=2000
- 长沙TES.A: https://assets.maisesports.com.br/pandascore/cdn-api/images/team/image/129644/600px_top_esports_armor_2025_allmode.png
- 北京JDG: https://img.cmvideo.cn/sports/uploadImages/2025/6/4/160000054473104428b9.png
- 广州TTG: https://www.haowen37.com/upload/baike/2024/0626/9d318151.jpg
- 武汉eStarPro: https://esports-cdn.namitiyu.com/kog/team/be1de67e51eed5a09b12c58f2451010a.png
- 上海RNG.M: https://m.ccynice.com/upload/1/cms/content/1e6383d6-eaf9-405d-99d9-fd98f485d120.jpg
Displayed on white logo plates (black for RNG) in the next-match hero, 六队图鉴, and match rows; unknown future opponents fall back to the team-color shield.

## Rejected approaches
- **Tried**: relying on web search alone for first load.
  **Why rejected**: the five verified fixtures were handed off exactly; seeding them once guarantees a correct first paint, with search only extending/updating.
- **Tried**: official team logo images (first pass).
  **Why rejected**: initial parent handoff said team-color badges instead; superseded the same day when the user explicitly asked for official logos, which are now used (see above).

### Logo fixes + post-match scores (2026-12-29 edit)
- 上海RNG.M: previous file was the wide LoL-style RNG lockup (content filled only ~52% of its frame, no .M). Replaced with the KPL RNG.M mark — gold dragon-ouroboros circle with R monogram, same style as AG/JDG/TTG/eStar — center-cropped square from https://wap.cnweb-xingkongtiyu.com/zb_users/upload/broadcast/2026-01-06/695d02a1c4b2f.jpeg (media_url host refused the fetch; bytes taken from the image-search thumbnail of that same result, watermark corner cropped out), stored as `logo-rng.jpg` 640×640 on a black plate.
- 广州TTG: artwork filled only ~64% of its file width, so it looked smaller than the other teams. Cropped tight to the emblem, padded square (640×640), plus a 1.22 display scale in `TeamBadge` so its circle matches JDG/eStar size in rows, hero, and atlas.
- Scores: `refreshSchedule` now adds a targeted result search for each finished match still missing a score (last 21 days), the extraction prompt only accepts final series scores (BO5 3:x / BO7 4:x, validated in code), and opponent matching uses the Latin core (TES.A = 长沙TES.A) so result reports land on the stored row. The page auto-checks once on open when a finished match has no score (throttled to one attempt per 3h), a daily 23:45 Asia/Shanghai artifact-action cron runs the same refresh, finished rows show score + AG胜/负 (「比分待更新」 until then), and the hero/widget show the final score.
- Layout (iPad feedback same day): content area full width (max 1600px), banner and next-match card compressed ~40%, stats/reminder side by side on wide screens, match list before the team atlas so the list starts on the first screen.

### Full team name + slogans instead of mascots (2026-12-29 edit)
User: layout is fine, but the team is 成都AG超玩会 (not 成都AG), and mascot labels should be replaced with each team's slogan (AG: 心怀荣耀勇往直前). All six 第一组 slogans verified from the 2027 KPL春季赛第一组集体定妆照 release (2026-12-28), which lists them together:
- 成都AG超玩会：心怀荣耀，勇往直前
- 长沙TES.A（长沙滔搏）：搏至无憾
- 北京JDG：坚定所信，京刃破晓
- 广州TTG：破浪乘风，粤上巅峰
- 武汉eStarPro：永恒荣耀，不灭星辰
- 上海RNG.M：心怀荣耀，永不言弃
- Source: https://bbs.hupu.com/644983271.html
Processing: `TeamTheme.element` renamed to `slogan` in `client/src/teams.tsx`; AG_TEAM name is now 成都AG超玩会 everywhere it renders (hero, atlas, logo alt text), banner chips/ticker show the AG slogan instead of 吉祥物银小满/向日葵， and match rows / hero sides / atlas cards show each opponent's slogan. Layout unchanged.
- Same edit, user-directed: 北京JDG team color changed from red/black to 大红色/深红色 (primary #d40000, deep #5c0000, label 京东红）.

### Banner restore + esports title font (2026-12-29 edit)
User rejected the taller banner (big empty middle, buttons stacked); restored the previous compact banner height/layout: title block left, AG红 / 心怀荣耀，勇往直前 / 刷新赛程 in one compact row beside it, panda art widened on large screens so the middle is not blank, only vertical centering micro-adjusted. 「比赛日程」 now uses ZCOOL QingKe HuangYou （站酷庆科黄油体， OFL, via Google Fonts), subset to those four glyphs and owned locally at `client/src/assets/fonts/zcool-qingke-title.woff2` (~4KB, fetched from the Google Fonts css2 subset endpoint for family=ZCOOL+QingKe+HuangYou&text=比赛日程）.

### Slogan tags in team colors + refresh button placement (2026-12-29 edit)
User: top banner keeps only the 刷新赛程 button (AG红 / slogan chips already removed there); the slogan tags in the banner below should change style/background color. Each team's 口号 tag is now a slanted ribbon in that team's colors (deep→primary gradient, accent edge, team ink) in the next-match hero and match rows, and a full-width team-color strip in the 六队图鉴； the hero 应援色 chip became an accent-outline chip so it no longer duplicates the slogan tag. On sm+ widths the refresh button sits at the right of the banner text area, just left of the panda art, instead of floating beside the title with empty space after it; on phones it stays under the title.

### Banner 银妹 + translucent row colors (2026-12-29 edit)
User: banner right side is the panda; add AG mascot 银妹 on the left, symmetric; match-row backgrounds keep team colors but translucent, not too solid/deep. Identity checked: 银妹 is the silver-haired personified mascot (AG娘/阿银 — silver hair because Ag is silver, panda/hotpot Chengdu elements; https://fanwen.7139.com/453/15/567012.html), distinct from 银小满 the panda mascot. Reference image of the chibi form (silver-white hair, animal ears, big bow with gold G, pink star eyes) from image search: page https://www.52jingu.cn/2025/11/66369.html , media https://www.52jingu.cn/wp-content/uploads/2025/11/4d1446dca72f4a7.png (origin host returned 523 on preflight, so the staged reference was used to generate a matching red-black esports illustration, owned at `client/src/assets/ag-yinmei.webp`, mirroring the generated panda art on the right). Row backgrounds: team primary now a 16%→6% translucent wash (color-mix with transparent) over the surface, accent glow softened.
- Correction same day (user: 不要自己画，用官方图，左右都官方): generated 银妹/panda art replaced with official images, faces fully visible, no blur/overlay. 银妹 cropped from AG's official match poster （成都AG超玩会 VS KSG, 2026-04-05; silver hair + AG hairclip): media https://image.uczzd.cn/1112830476390488476.jpg?id=0 (page https://www.njhaofan.com/tag/ksg), preflighted with cross-origin referer, cropped to head/upper body, owned as `ag-yinmei.webp`. 银小满 panda: official plush in ALL GAMERS jersey before the AG crest, from AG official weibo mirror https://www.sina.cn/news/detail/5327873951925481.html , media https://wx3.sinaimg.cn/middle/006pR37Qgy1ifqpyrvwd2j329n29nnpd.jpg (sinaimg/gtimg/hoopchina hosts 403 on cross-origin referer preflight; bytes taken from the image-search thumbnail of that same result, as with the RNG.M logo), cropped and owned as `ag-panda.webp`. 六队图鉴 background panels enriched per team color: scalloped lace trim top/bottom, dashed inner frame, corner diamonds, abbreviation watermark, layered team-color gradients/stripes/glows.
- Atlas lace/background enrichment was then reverted at the user's request （六队图鉴背景不改了，还原之前）: cards are back to the original single team-color gradient; only the banner official mascots and translucent row colors remain from this edit.
- 银妹 then cut out to a transparent background (background removed from the official poster crop via solid-color keying; character unchanged), placed on the banner left; panda kept as the official plush photo. TES team color changed to orange-red (#f04e14, 滔搏橙红） to distinguish from JDG's big red (#d40000, 京东大红）.
- Banner mascots swapped at the user's request: panda back to the previous red-black jersey + sunflower illustration (the official-plush photo was rejected; the original generated file had been overwritten, so it was recreated with media.image_gen from a crop of the earlier audit screenshot showing that exact panda, flipped so the raised fist faces the title) on the LEFT; 银妹 cutout moved to the RIGHT.

### Banner blend + official banner candidates (2026-12-29 edit)
User: mascots looked pasted-on; blend panda + 银妹 into the banner (feathering, unified light), pull them toward the center, add sunflower/light/texture dressing, panda faces right toward the center, both mascots gently float facing each other (subtle motion only). Panda art flipped horizontally (`ag-panda-right.webp`) so its face/sunflower turn toward the title; feathered masks, blurred glow copies, screen-blended panda backdrop, shared light wash, brush rings, beams, sunflowers, petals and sparkles added in CSS/SVG.
User then asked to find official AG banner material to replace the whole banner, but explicitly: do not replace yet — prepare a comparison for them to choose. Four official-art candidates (image-search skill, preflighted with cross-origin referer, bytes owned under `client/src/assets/banner-candidates/`, resized ≤1400px webp) are shown as banner previews with the title overlaid; current banner unchanged until the user picks A/B/C/D:
- A 红卫衣全员海报： https://n.sinaimg.cn/sinakd20123/600/w1920h1080/20211023/4d19-464523a59ded182444815a5b9c7c398f.png (page https://ecywang.com/pic/AG%e8%b6%85%e7%8e%a9%e4%bc%9a%e5%85%a8%e4%bd%93%e6%88%90%e5%91%98/)
- B 黑红队服水墨海报： https://pica.zhimg.com/v2-f454fde76fd864b810dcd5160836ad8d_r.jpg
- C 银妹官方比赛海报 (2026-04-05 vs KSG): https://image.uczzd.cn/1112830476390488476.jpg?id=0 (page https://www.njhaofan.com/tag/ksg)
- D 舞台大屏 ALL GAMERS: https://image.uczzd.cn/18005791970748041249.jpg (page https://www.mscqmir.com/news/7469.html)
Rejected during search: hoopchina/gtimg/hdslb/icxgame hosts 403 on cross-origin referer preflight; a 2026 PEL （和平精英） AG stage photo (wrong division); low-res 主场 building photo.

### Latest banner candidates + KPL official API + tinted background (2026-12-29 edit)
User: previous four candidates were too old — replace with the latest/recent
official art, labeled with date and source; connect the KPL official API for
team schedule/score data with real-time updates; optimize the page
background to coordinate with the banner; no pure-white areas, slight tint.
Candidates now (bytes owned under `client/src/assets/banner-candidates/`,
resized webp; current banner unchanged until the user picks):
- A 第一组集体定妆照 AG全员海报， 2026-12-28, KPL官方发布 (第一组战队集体定妆照),
  via 虎扑转载 https://bbs.hupu.com/644983271.html , media
  https://i1.hoopchina.com.cn/news-editor/bbafbc15e5add63273bc00d075cf2a78_w_1920_h_1080_.png
- B 春季赛定妆照第一弹红白队服单人， 2026-12-24 AG官微/KPL官微发布
  (#2027KPL春季赛定妆照# 第一弹成都AG超玩会 / 集合，春天见）, via 17173
  2026-12-25 转载 https://news.17173.com/content/12252026/102933692.shtml ,
  media https://i.17173cdn.com/2fhnvk/YWxqaGBf/cms3/FycSlhbukvqqnud.jpg
  (image-search result; preflight 200 cross-origin referer)
- C 五人组合照「再进一步」, 2026-09-02 AG官微发布， via 虎扑转载
  https://bbs.hupu.com/642233385.html , media
  https://i3.hoopchina.com.cn/news-editor/2faf77b18a0dc7bfebbab90208cbf7b0_w_2000_h_1334_.png
  (image-search result)
- D 2026KPL夏季赛定妆照单人， 2026-06-16, via 新浪转载
  https://k.sina.cn/article_5878848794_15e681d1a04002njv8.html , media
  https://n.sinaimg.cn/sinakd/sni/320/w2048h3072/20260616/859f-6bea9be9e5f86d4556686c5a68d96b3f.jpg
  (image-search result; preflight 200)
KPL official API (declared runtime host: prod.comp.smoba.qq.com):
- Tested 2026-12-29 with curl: GET https://prod.comp.smoba.qq.com/leaguesite/leagues/open
  → 2027年KPL春季赛 league_id=20260005, 2026-12-30–2027-04-03, status 0;
  GET .../leaguesite/matches/open?league_id=20260005 → 45 第一轮 matches,
  AG's five fixtures exactly matching the seeded ones (Dec 30 17:00 vs
  长沙TES.A 成都， Jan 2 20:00 @北京JDG, Jan 9 vs 广州TTG, Jan 15 vs
  武汉eStarPro, Jan 17 vs 上海RNG.M); past league 20260004 verified
  status 2 + final scores + win_camp. Status: 0 upcoming / 1 live /
  2 finished; start_time is Asia/Shanghai wall time. Same endpoints the
  official match-data site calls (https://pvp.qq.com/matchdata/schedule.html?league_id=20260005).
- Processing: `refreshSchedule` now fetches leagues → current league
  (in-progress, else next upcoming, else latest finished) → all matches,
  mirrored wholesale into `league_matches` (migration 0003). AG matches and
  the new 全部赛程 section (all 18 teams, grouped by match day, AG rows
  highlighted) read from that mirror; seeded rows remain the offline
  fallback. `listMatches` refreshes inline when stale (30s around
  live/imminent matches, 5min within 48h of a match, else 6h) and the
  client polls every 30s, so live scores update in near-real-time;
  manual refresh button and existing crons call the same action. The old
  web-search + inference extraction path was removed.
Background: page ground is now a warm tinted gradient coordinated with the
arena-black/red/gold banner (blush stone light / plum-black dark); surfaces
and logo plates are warm cream (#fff8f2 / #fff6ee), no pure white areas.

### Banner = candidate A + atlas removed (2026-12-29 edit)
User picked candidate A (2026-12-28 第一组集体定妆照， source above): it is now
the banner backdrop (`client/src/assets/ag-banner-2027-spring.webp`, title over
the darkened foot, ticker kept), the 官方横幅候选 comparison section and the
other candidate files are deleted, and the 第一组 · 六队图鉴 section is removed
at the user's request.

### Soft red transparency reverted (2026-12-29 edit)
User asked for a soft translucent red glass look, then immediately asked to
restore the look from before it （还原透明感之前）. Reverted: opaque warm-cream
surfaces (#fff8f2 / dark #2a1821), no backdrop-blur glass, solid black ticker,
opaque deep hero center (#121014) with team-color edges, solid refresh
button/chips/slogan tags, page ground back to the blush gradient without the
extra pink center/bottom glows, match-row team wash back to 16%→6% over an
opaque surface. Banner A, centered title, API in-site entry and schedule
background tint from earlier edits are unchanged.

### Next-match poster background (2026-12-29 edit)
User: the second banner （下一场） background looked bad; optimize it like the
official pre-match posters clubs release before each match. Checked for an
official AG vs 长沙TES.A poster for 2026-12-30 (image search + web search):
none published/indexed yet, only 定妆照 and guest announcements. So the
next-match card now uses official-poster composition that adapts to any
opponent: generated arena backdrop art (crossing spotlights, red/amber brush
ribbons, skyline, no people/text/logos; `client/src/assets/ag-arena-poster-bg.webp`,
1600×900) under diagonal team-color washes per side, vertical city names at
the edges, giant outlined abbreviations in team accent, gold slash divider,
big gold-to-red VS, glowing logo plates, glass countdown tiles.

### 积分榜 + next-match mascots (2026-12-29 edit)
User: connect the standings table too; update it daily, only when there
are matches （有比赛才更新，没比赛不更新）; standings at the back,
第一组/第二组/第三组， collapsible. Then: next-match card gets the two
teams' mascots left/right, lively animated, no official poster.
- Standings endpoint probe 2026-12-29: prod.comp.smoba.qq.com/leaguesite
  has no standings/rank/teams/groups endpoint (all 404; the matchdata
  site's league/team/settle_list is team stats). So 积分榜 is computed
  server-side from the official API match results already mirrored in
  league_matches, by the KPL ranking rule 胜场（积分）→ 净胜局 →
  胜负关系 (rule text: https://www.xitongcity.com/jcgl/09205777.html).
- Groups: round-robin components inside the current 常规赛 stage,
  labeled from the 2027 draw for 第一轮 — 第一组：武汉eStarPro、上海RNG.M、
  成都AG超玩会、长沙TES.A、广州TTG、北京JDG；第二组：常山UUG、济南RW侠、
  重庆狼队、上海EDG.M、杭州LGD.NBW、北京WB；第三组：桐乡情久、西安WE、
  佛山DRG.TCG、南通Hero久竞、深圳DYG、KSG (official draw 2026-12-05,
  https://news.17173.com/content/12192026/104038551.shtml and
  https://news.qq.com/rain/a/20261217A0F4LY00). 第二轮 labels S/A/B and
  第三轮 S/A are inferred from the previous round's ranks. 第一轮 zone
  colors: 1–2名 S组， 3–4名 A组， 5–6名 B组.
- Update gate: standings snapshot table (migration 0004) recomputed only
  on match days (Asia/Shanghai), for a new league, or to catch up a
  result finished since the snapshot; content-unchanged match-day polls
  keep the old snapshot/更新于 time. The existing daily 23:45
  Asia/Shanghai refreshSchedule cron (ag-score-nightly-refresh) rides
  the same gate, so tables land on match nights and stay put otherwise.
  UI: collapsible section after 全部赛程， default collapsed like it.
- Mascots: generated plush-style chibi illustrations (media.image_gen,
  black background, cut out to transparency locally, owned under
  client/src/assets/mascots/): AG panda with sunflower （银小满 motif),
  长沙TES.A orange knight, 北京JDG puppy with toy sword, 广州TTG blue
  sheep （咩咩）, 武汉eStarPro blue star, 上海RNG.M black-gold crowned
  dragon. Next-match card: mascots stand left/right of the VS beside
  each logo, squash-and-stretch hop + sway toward center, out of sync,
  sparkles + ground shadow, reduced-motion safe. The generated arena
  poster backdrop from the previous edit is removed （不用官方海报）;
  diagonal team-color washes, city verticals and outlined abbreviations
  remain.

### Official logos everywhere + mascot confrontation poster (2026-12-29 edit)
User emphasized: logos/mascots must come from the official sites, no invented
ones; 积分榜 logos also official; next-match mascots removed as separate
figures — instead find the two clubs' official mascots and self-create a
confrontation poster as the next-match background; 积分榜/全部赛程 layout
optimized.
- Logos: all 18 current KPL teams now use the official `team_icon` from the
  KPL官网接口 itself (GET https://prod.comp.smoba.qq.com/leaguesite/matches/open?league_id=20260005,
  camp1/camp2.team_icon on smhtv-pic.tga.qq.com / smobatv-pic.tga.qq.com,
  150×150 transparent PNG, preflighted 200 with cross-origin referer,
  bytes owned under `client/src/assets/logos/logo-*.png`). Previous
  image-search logo files (AG/TES/JDG/TTG/eStar/RNG from third-party sites)
  are deleted. `teamTheme()` maps every current team name to its official
  icon, so hero, 相关比赛， 全部赛程 (new logo chips both sides) and 积分榜
  all show the official mark; only a future team without an official icon
  falls back to the shield.
- Mascots (official): AG = 银小满 panda （俱乐部吉祥物； official plush in
  white/red ALL GAMERS jacket, brown ears/eye patches — AG官微 via
  https://www.sina.cn/news/detail/5327873951925481.html , media
  https://wx3.sinaimg.cn/middle/006pR37Qgy1ifqpyrvwd2j329n29nnpd.jpg ,
  staged as generation reference); TES = 滔小桃 (TES俱乐部吉祥物， new IP
  image released 2026-12-21 for the club's 9th anniversary — pink
  peach-shaped hood/body, cream face, mint leaf scarf, peach belly emblem;
  official release via https://bbs.hupu.com/644815975.html , media
  https://i11.hoopchina.com.cn/news-editor/1281b43b2a86fb54cb61ba0c304afd64_w_1280_h_2876_.jpeg?x-oss-process=image/resize,w_800/format,webp).
- Poster: self-created with media.image_gen from those official mascot
  designs (AG reference image + 滔小桃 design description), 2048×1152,
  owned at `client/src/assets/ag-vs-tes-poster.webp`, no baked text/logos
  (official logos overlay in UI). Shown only for AG vs 长沙TES.A (flipped
  if AG is away); other opponents keep the team-color wash with no mascot
  figures. The six generated chibi mascot files under assets/mascots/ and
  their hop animation are deleted.
- Layout: 全部赛程 rows are now a fixed grid (time | name+official logo |
  score/VS chip | official logo+name | status pill) with stage·venue·BO
  centered under the matchup, day headers show 场数 and a 今天 marker;
  积分榜 stat columns tightened (team name gets the width), 26px official
  logos, zebra rows with AG row highlighted.

### Date numerals + 每日赛果 (2026-12-29 edit)
User: dates in Arabic numerals; 相关比赛 month in English; 全部赛程
dates Arabic numerals; connect a daily-results API display.
- Dates: zh-CN long month renders 一月 on the user's iPad, so
  `format.ts` now assembles dates from numeric Beijing-time parts:
  相关比赛 rows show English month abbreviation over Arabic day
  (Jan / 2), 全部赛程 day headings and hero/standings dates show
  Arabic numerals (1月2日). Weekday stays 周六 style.
- 每日赛果 API probe 2026-12-29: prod.comp.smoba.qq.com/leaguesite has
  no daily/today/results endpoint (matches/today, matches/daily,
  matches/results, daily/open, results/open all 404). The official
  matches/open payload itself carries per-match status (0 upcoming /
  1 live / 2 finished), camp scores, win_camp and end_time, so 每日赛果
  groups the mirrored league_matches by Beijing match day: default
  today, else the most recent played day, else the next match day
  (pre-season it shows 12月30日 fixtures as 还没开打）, with prev/next
  match-day navigation. Live scores ride the existing 30s poll and
  server staleness budget (30s near a live/imminent match).

### 方案改版 (2026-12-29 edit, user confirmed the inspection plan)
- Banner height compressed (188/240/300 → 150/186/224, title 40/50/60 → 34/42/50).
- Next-match poster team names get a dark translucent backdrop plate with team-accent edge.
- 每日赛果 shows 更新于 HH:MM:SS（北京时间） from the refresh status.
- 相关比赛 two columns on lg+ (iPad landscape/desktop), one column on phone.
- Jan 2 poster prepared ahead: 北京JDG vs 成都AG超玩会. JDG's recurring official
  match-poster character is the red-and-white armored robot with cyan glowing
  eyes/accents (e.g. official 北京JDG vs UP poster 2023-03-25, image-search
  result media http://www.honghanda.com/Public/img/2023-04-10/PC_1681131608VHHE36t07Y.jpg ,
  page http://www.honghanda.com/zh/42770.html ; also 北京JDG vs IG 2023-02-18).
  Self-created confrontation poster generated with media.image_gen from the
  existing 银小满 poster (style/panda) + that official JDG robot poster
  (staged reference), chibi robot with cyan energy blade, no text/logos,
  owned at `client/src/assets/ag-vs-jdg-poster.webp` (2048×1152). Drawn
  AG-left like the TES poster; the existing flip puts JDG (home) on the left.

### 队标相框色 (2026-12-29 edit)
User: 积分榜队标 logo 外面的相框颜色要跟队伍/logo 的颜色一样。
Previously the plate rim used theme.accent (AG gold, TTG pale blue) and
the 12 teams without a full theme got hash-palette rims. Now
`TeamTheme.frame` holds each official logo's dominant color sampled
from the owned icon files in `client/src/assets/logos/` (AG #e80000,
TES.A #db432e, JDG #c8102e, TTG #3e41e1, eStarPro #1c2d65,
RNG.M #b7916c, KSG #ff4f00, EDG.M black, DRG #2e60f9, LGD #014195,
DYG #0c1f3d, WE #dd262a, RW侠 #c8243f, UUG #a88e60, 情久 #d94f0e,
WB/Hero/狼队 gold deepened slightly for cream-plate contrast), and
TeamBadge uses it as the plate border everywhere the badge renders.

### 口号签名体 + 奶油金小牌 (2026-12-29 edit)
User: circled count/nav chips （相关比赛「4 场」、每日赛果「昨天/明天」)
should not be that pink-red — change color/effect; and the next-match
poster slogans should be handwritten signature-style art lettering,
the two sides in different hands, larger, with the label frame/bottom
strip removed so the signature sits directly on the poster.
- Count/button chips （标题计数牌、昨天/明天翻页、往日赛果） now use
  `.ag-soft-chip`: soft cream-gold to warm-gray gradient, fine gold
  border, top highlight, faint diagonal texture (dark-mode variant
  included). Team-tinted chips elsewhere keep their team colors.
- Poster slogans: AG in Ma Shan Zheng （马善政毛笔体）, opponent in
  Zhi Mang Xing （之芒行书） — both OFL via Google Fonts, subset to the
  six 第一组 slogans +「KPL 战队」glyphs via the css2 `text=` endpoint,
  owned locally at `client/src/assets/fonts/ma-shan-zheng-slogan.woff2`
  (~17KB) and `zhi-mang-xing-slogan.woff2` (~13KB); glyph coverage
  verified for every slogan character before adopting. No strip/frame:
  enlarged clamp() type, slight rotate, team-accent-tinted ink with
  dark shadow + team-color glow directly on the poster art. 相关比赛
  row slogans sync to the same signature hand (enlarged, team ribbon
  kept for contrast on the light row).

### AG 口号换龙藏体 + 签名笔色按队色 (2026-12-29 edit)
User: TES （滔搏） slogan signature is fine to keep, but AG's does not
feel like a signature; the signature pen color should follow each
team's color, and both slogan signatures should sit a little lower.
- AG hand: Ma Shan Zheng （马善政毛笔体） replaced with Long Cang
  （龙藏体， OFL via Google Fonts) — thin-pen connected 行草， compared
  side by side with Liu Jian Mao Cao （刘建毛草， true 草书 but too
  illegible for an 8-char slogan); Long Cang keeps the signature flow
  while staying readable, and reads clearly different from the
  opponent's bold Zhi Mang Xing. Subset to the six 第一组 slogans +
  「KPL 战队」 via the css2 `text=` endpoint, glyph coverage verified,
  owned locally at `client/src/assets/fonts/long-cang-slogan.woff2`
  (~15KB); the Ma Shan Zheng subset was removed. 相关比赛 row slogans
  sync to the same hand (light ink kept on the team ribbon).
- Poster signature pen color now follows team color
  (`venueTextColor(theme, 0.2)`: primary lightly whitened so AG red /
  TES orange read on the dark poster; near-black primaries use the
  accent, e.g. RNG gold) instead of the previous ink+accent tint.
- Both poster signatures moved down a little (extra top margin under
  the nameplate: mt-1.5, sm:mt-2).

### 每日赛果/赛程安排行背景按 logo 色分明晕染 (2026-12-29 edit)
User: 每日赛果 and 赛程安排 rows should have two different colors,
left and right, each decided by that team's logo color, in exactly
the 相关比赛 wash style — the previous wash was too faint/muddy.
Root cause found: LeagueRow fed `--team1/--team2` from
primary/accent, which for the 12 non-第一组 teams are hash-picked
fallback palettes unrelated to their logos. Now both sides use
`frame` (the dominant color sampled from each official logo), glow
included, and the wash is strengthened to read as distinctly as
相关比赛： light edge 34% / shoulder 21% / center blend 11% / glow
30% (AG row 40/25/13/34, live 38/24/12), dark edge 42/27/14/34
(AG 48/31/16/38, live 46/30/15). Also fixed the phone-width AG
poster signature clipping its first glyph (clamp min 18px→16px,
4.8vw→4.4vw; desktop size unchanged).

### AG 口号再换刘建毛草绕笔行草 (2026-12-29 edit)
User: AG slogan signature should have the winding, looping
connected-stroke signature feel （行草绕笔）; TES keeps Zhi Mang Xing.
Long Cang （龙藏体） was too straight, so AG switched to Liu Jian Mao
Cao （刘建毛草， OFL via Google Fonts, subset to the six 第一组
slogans +「KPL 战队」, glyph coverage verified, owned locally at
`client/src/assets/fonts/liu-jian-mao-cao-slogan.woff2` ~14KB; Long
Cang subset removed). AG poster size up a step (clamp 18px/5vw/38px)
since 毛草 glyphs sit smaller; team-color pen and lowered position
unchanged. 相关比赛 row slogans sync to the same hand.

### 昨天/明天箭头钮 + 展开钮深红字浅底 (2026-12-29 edit)
User (final word after a few rounds): 每日赛果 昨天/明天 no longer
carry text — just ‹ › arrows in round red-gradient buttons with
white arrows (the expand button's original red/white scheme, aria
labels kept); 展开/收起 chips switch to deep-red text (#a8001a) on
a light pink-cream gradient (`.ag-expand-chip`) so they sit softly
in their entry bars. AG poster signature also sized down a touch
(clamp 16px/4.4vw/33px), which cleared the phone-width clipping.

### Real-time scores/standings + icon jitter fix (2026-12-29 edit)
User: scores and standings must update in real time, not on a timer —
while the page is open it keeps polling the KPL official API at a short
interval, and a new score updates 每日赛果 and 积分榜 immediately, not
at 23:45. This supersedes the match-day standings gate above.
- Client polls listMatches every 10s while a match is live/imminent
  (starts within 2h), else every 30s, plus on focus/reconnect. Server
  re-pulls the official API inline when the mirror is older than ~8s
  (live/imminent), ~25s (next match within 48h), else ~55s.
- Standings recomputed from mirrored results on every read; snapshot
  rewritten only when the table content changes, so a finished match
  moves 积分榜 on the next poll and 更新于 only moves with real changes.
  The 23:45 cron remains only as a backstop.
- Same edit, team-icon jitter （鬼畜） in 每日赛果/赛程安排： page-level
  clock slowed to 1min (second tick isolated in NextMatch countdown),
  LeagueRow memoized by field equality, drop-shadow filter wrappers
  replaced by plate box-shadow (--badge-glow), .ag-rise fill both ->
  backwards (no permanent transform layer), league-row hover filter
  removed, AG-row sweep mix-blend removed, logos eager-loaded.

## GitHub Pages 上线（2026-12-29）

- 目标：仓库 wh12334/AG-Matchdays，GitHub Pages + 自定义域名
  ag-matchday.cn。视觉样式未动，只加静态构建与数据层。
- KPL API 跨域实测（2026-12-29 curl）：GET
  https://prod.comp.smoba.qq.com/leaguesite/leagues/open 与
  /matches/open?league_id=20260005 带 Origin:
  https://ag-matchday.cn 及 https://wh12334.github.io 时，响应均回显
  Access-Control-Allow-Origin 为该 Origin（Allow-Methods
  PUT,POST,GET,OPTIONS），浏览器可直连实时拉取，无需中转/定时抓取。
  前端直连层 client/src/kpl.ts 与服务端同一套积分榜规则；
  Muse 面板版仍优先服务端，失败自动切直连（client/src/data.ts）。
- 静态构建 scripts/build-static.mjs（Bun.build + bun-plugin-tailwind，
  @hatch/space-sdk/client 别名到 client/src/static/space-sdk-client.ts
  垫片），产物 dist-static/ 相对路径（base 不敏感）+ CNAME
  （ag-matchday.cn）+ favicon（AG 队标）。CI 依赖清单
  package.static.json（根 package.json 含本地 file: 依赖装不了），
  .github/workflows/deploy-pages.yml push main 自动部署。
- 二进制资源（18 队标、横幅、2 海报、3 子集字体）以 base64 文本
  存 assets-b64/（快照推送只支持 UTF-8），构建前 scripts/assets.mjs
  decode 还原；干净目录模拟 CI（装依赖+解码+构建）已验证通过，
  产物哈希与本地一致。
- 还差用户：仓库 Settings→Pages Source 选 GitHub Actions；域名
  DNS 加四条 A 记录（185.199.108–111.153）或 CNAME 到
  wh12334.github.io；Pages 里填 Custom domain 并开 Enforce HTTPS。
- 推送结果（2026-12-29）：main 已推（3c0e513 → d438a3a）。
  .github/workflows/deploy-pages.yml 被 GitHub App 权限拒绝
  （403 Resource not accessible by integration，App 无 workflows
  权限），工作流全文已写入 README 供用户在网页手动建一次；
  同时整站单文件版（AG_SINGLE_FILE=1，图片/字体内嵌，1.68MB）
  已推 gh-pages 分支（ce3ca23，含 CNAME），用户在 Settings→Pages
  选 Deploy from a branch / gh-pages 即可上线，不依赖 Actions。
- 修复（2026-12-29）：域名上线后正文显示大段压缩 JS——单文件版
  把打包 JS 原样内嵌进 `<script>`，而 JS 里有 React DOM 的字面量
  `"<script></script>"`，浏览器在该处提前结束脚本，剩余代码变成
  正文文本。`scripts/build-static.mjs` 现在内嵌前把 `</script` /
  `</style` 转义为 `<\/script` / `<\/style`（JS/CSS 语义等价），
  并自检单文件 index.html 里结束标签各只能出现一次，否则构建
  失败。修复版重新推 gh-pages 分支部署，构建脚本同步推 main。

### 页脚两侧元素（2026-12-29 edit）
- 用户：二维码两边太空，补充自己的元素。页脚改三栏：左 Sharkie Heng
  红围巾小鲨鱼贴纸图（本机生成，assets/sharkie-heng.webp）+ 夏花 motto +
  时间给的答案 chip；中二维码中心放鲨鱼×银小满融合 logo 裁切
  （imagine_media/media-generation-cute-chibi-logo-mascot-combini-0-a952aefc…
  → assets/ag-shark-cat-logo.webp，纠错 H）；右银妹抱鲨鱼双 IP 图
  （imagine_media/media-generation-cute-chibi-logo-ag-mascot-yin-0-994adf91…
  → assets/yinmei-shark-duo.webp，裁掉底部横幅）+ 银小满奶牛猫贴纸小徽章
  （本机生成 assets/yin-xiaoman-cat.webp）+ AG 官方队标 + 口号。
- 新图已加入 scripts/assets.mjs USED 并 encode 到 assets-b64/；
  按用户要求不推送 GitHub，最后一次性上线。

### 二维码 logo 换阿银吉祥物（2026-12-29 edit）
- 用户拍板：二维码 logo 用阿银吉祥物图（奶牛猫抱小鲨鱼贴纸，
  imagine_media/media-generation-q-logo-chengdu-ag-mascot-a-yin-0-120b2f43-0ecc-4182-9d4d-d4298906e381.webp）。
  裁出猫脸+鲨鱼部分（去掉底部「成都AG」字样，30px 下看不清）
  → assets/ag-a-yin-logo.webp（512px），替换原鲨鱼×银小满融合 logo，
  旧图与旧 .b64 删除；scripts/assets.mjs USED 同步更新并重新 encode。
  二维码下小字改「阿银 × 小鲨鱼 · 一起为 AG 加油」。
- 按用户要求不推送 GitHub。

### 二维码与页脚换银发阿银 + Q 版鲨鱼（2026-12-29 edit）
- 用户确认银发阿银图（参考其提供的中秋海报：银白长发、红色贝雷帽、
  AG 发卡；生成图 imagine_media/media-generation-ag-q-logo-a-yin-sharkie-heng-0-cd0f745c-0fd4-4cf5-bfc9-ffd96a8bb001.webp，
  下方先 A Yin 后 Sharkie Heng）。完整贴纸裁切为
  assets/a-yin-sharkie-heng.webp 用于页脚右侧；人物部分裁切为
  assets/a-yin-qr-logo.webp 用于二维码中心（40px）与页脚左侧阿银小徽章，
  页脚两边都出现银发阿银，右侧奶牛猫徽章与「银小满」文案移除。
- 页脚左侧用户鲨鱼 IP 按同一 Q 版贴纸画风重绘（蓝灰小鲨鱼、红围巾、
  向日葵、无文字），裁切为 assets/sharkie-heng-q.webp。
- 旧页脚图（sharkie-heng / yinmei-shark-duo / yin-xiaoman-cat /
  ag-a-yin-logo）及对应 .b64 删除；scripts/assets.mjs USED 同步更新并
  重新 encode。独立二维码图片生成到
  workspace/your_files/ag-matchday-qr-a-yin.png（1480px，指向
  https://ag-matchday.cn/，纠错 H，中心银发阿银）。
- 按用户要求不推送 GitHub，最后一次性上线。

## 2026-12-29 页脚左右卡改版

- 左卡：用户要求不要静态贴纸、不要真人，要 Q 版两个 IP 动态互动（微微动）。以已确认的阿银贴纸（`a-yin-sharkie-heng.webp`）与红围巾小鲨鱼（`sharkie-heng-q.webp`）为参考图，用 media.image_gen 生成整框 Q 版互动场景（阿银贴脸抱小鲨鱼、暖粉房间背景、无贴纸白边、无文字），存为 `client/src/assets/a-yin-sharkie-q-scene.webp`（1024×1024）；CSS 微微呼吸晃动 + 爱心飘起。原两张贴纸图不再被界面引用（文件保留，可回退）。
- 右卡：AG 官方队标（`logos/logo-ag.png`，既有官方素材）放进液态玻璃球，配玻璃水滴、红金折射光晕；文案成都AG超玩会 / 心怀荣耀，勇往直前 / ALL GAMERS。
- 本次未推送 GitHub（用户明确要求）。

### 页脚定稿 + GitHub 最终上线（2026-12-29 晚）
- 用户 GitHub 改名 sharkie-heng（仓库 sharkie-heng/AG-Matchdays），
  README / 构建脚本 / kpl.ts 注释里的 wh12334.github.io 同步更新。
- 页脚定稿：三张卡一样大并加高（md 450px / xl 490px，防文字挡图）；
  左 AG 官方队标液态玻璃球 + 成都AG超玩会 / 心怀荣耀，勇往直前 /
  ALL GAMERS；中二维码（阿银中心图）下只放网址 ag-matchday.cn；
  右阿银 × Sharkie Heng Q 版互动场景整框铺满，名字下「联系我」+
  GitHub：sharkie-heng / 微信：Sharkie_Heng（冒号，不用点）；
  夏花名言已删。筛选/展开等玻璃控件统一苹果液态玻璃感。
- 用户确认「可以了，你看着推GitHub最终上线」：源码全量快照推
  main，单文件静态站（AG_SINGLE_FILE=1）推 gh-pages，
  ag-matchday.cn 上线最新版。
- 推送结果：main cb07ecf（71 文件全量快照），gh-pages 4b641f8
  （单文件 index.html 2.0MB + CNAME + .nojekyll）。ag-matchday.cn
  已部署并实测与本地构建逐字节一致（sha256 d14a0ab6…），页脚含
  GitHub：sharkie-heng / 微信：Sharkie_Heng，名言与 wh12334 均无。

### 手机版页脚顺序与电脑一致（2026-12-29 晚 edit）
- 用户手机上看到页脚顺序是二维码、AG、吉祥物（手机版原设计把
  二维码放第一），要求改成和电脑版一样：AG、二维码、吉祥物。
  App.tsx 页脚 AG 卡 order-2→order-1、二维码卡 order-1→order-2，
  去掉 md:order 覆盖，三端统一 AG / 二维码 / 阿银×Sharkie Heng。
- 按用户要求推送：源码推 main，单文件静态站推 gh-pages，
  ag-matchday.cn 同步更新。
- 追加：二维码码点改粉红色 #d61c4e（参考阿银红贝雷帽/粉色调，
  白底对比度约 5.2:1 保证可扫），重新推送 main + gh-pages。

### 页脚前两张填满 + 推送（2026-12-29 晚 edit）
- 用户：前面两张填充一下像第三张一样太空了，并推送；随便加装饰或放大图片。
- 左卡（AG）：液态玻璃球放大到 min(80%,316px)、队标占球 70%，标题/口号/
  ALL GAMERS 放大，加「2027 KPL春季赛」「第一组」标签；整卡铺红金光晕
  （.ag-footer-fill，深浅两套）+ 大队标水印 + 同心光环/虚线金环 +
  更多更大的玻璃水滴、星点、飘心。
- 中卡（二维码）：码放大到 min(84%,340px)（原 168/200px），中心阿银图
  按 20% 比例放大，网址改大号胶囊牌；整卡铺粉金光晕
  （.ag-footer-qr-fill）+ 光环 + 水滴星点飘心 + 码上方 ♥✦♥。
  粉红码点 #d61c4e 与白底不变，扫码对比度不受影响。
- 按用户要求推送：源码（App.tsx / theme.css / DATA-PLAN.md）推 main，
  单文件静态站（AG_SINGLE_FILE=1）推 gh-pages，ag-matchday.cn 同步。

### 菜单改版 + 鲨银小屋展开收起（2026-12-29 晚 edit）
- 用户：最后三张加展开收起，菜单改为 首页 / 每日赛果 / 赛程安排 /
  积分榜 / 鲨银小屋（相关比赛保留在首页内）。
- 顶部菜单去掉「相关比赛」（区块仍在首页），末位加「鲨银小屋」，
  点击先展开页脚三张卡再滚动到该区。
- 页脚三张卡归为「鲨银小屋」板块，顶部入口条与赛程安排/积分榜
  同款展开/收起，默认收起（用户后改）；收起时三张整组收走只留入口条。
- 按用户要求推送 main + gh-pages，ag-matchday.cn 同步。
- 站尾（鲨银小屋下方，收起时也保留）：感谢 Sharkie Muse · 版权
  © 2026 AG-Matchday.cn / 数据来源：KPL 官网 · 非官方粉丝站。

### 积分榜 S/A/B 组标题恢复 + 全面检查推送（2026-12-29 晚 edit）
- 用户：SAB 组标题没了，恢复并推送；全面查问题一起推送。
- 原因：S/A/B 只是行内小标，且 lg 三列（iPad 横屏）时被隐藏。
  改为每组每段上方一行标题「S组 1–2名 / A组 3–4名 / B组 5–6名」
  （金/蓝/绿小牌 + 同色细线），所有宽度都显示；行内小标移除，
  队名宽度不受影响。深色模式同套标题可读。
- 全面检查：审计通过（无控制台错误/破图/手机溢出），探针实测
  手机与桌面展开积分榜、赛程安排、鲨银小屋、深色切换、菜单
  跳转均正常，页脚 AG-Matchday.cn 大小写与版权行无误。
- 按用户要求推送：源码（App.tsx / theme.css / DATA-PLAN.md）推
  main，单文件静态站推 gh-pages，ag-matchday.cn 同步。

### 压缩瘦身 + 多文件静态站（2026-12-29 晚 edit）
- 用户：手机浏览器有时加载很久（单文件 2MB）；确认压缩后看到的
  效果一样后要求瘦身并推送。
- 图片（画面不变）：TES 海报同尺寸 2048×1152 重压 q86
  380KB→170KB（裁切对比看不出区别，海报上还有暗色渐变层）；
  18 个官方队标 PNG→WebP 无损 194KB→107KB（可见像素逐像素
  一致，差异只在全透明像素的 RGB）；二维码中心阿银图显示
  ≤68px，512→320px q88，50KB→20KB。横幅/JDG 海报/页脚场景
  本已约 q86，未动。队标引用改 .webp，assets-b64 重新 encode
  （旧 logo-*.png.b64 本地已删，快照推送不能删远程文件，main
  上残留的旧 .b64 解码出未引用的 PNG，不影响构建）。
- 静态站改多文件：以前单个 index.html 2.0MB（gzip 1.32MB，
  连未显示的 JDG 海报、鲨银小屋图也内嵌首屏）；现在
  dist-static/ 多文件并行加载，index.html 2KB，JS/CSS 带哈希
  （gzip 87/49KB，浏览器缓存、改版只下变的文件），图片独立
  文件按需拉（当前海报/横幅/队标先到，另一张海报与页脚图
  用到才下），首屏约 0.52MB gzip。推送快照只支持 UTF-8，
  故图片以 .b64.txt base64 文本发布（Pages gzip 后约等于
  原图大小），index.html 内小加载器解码为 Blob URL 换上
  <img src="asset:...">；字体子集 data URI 内嵌 CSS；
  预连接 KPL 接口。构建脚本自检产物全 UTF-8 且无二进制残留
  引用。单文件模式（AG_SINGLE_FILE）已移除。
- 按用户要求推送：源码推 main，dist-static/ 整目录推
  gh-pages，ag-matchday.cn 同步。
