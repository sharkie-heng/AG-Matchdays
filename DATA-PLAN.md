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

### 后台统计（仅空间）+ 提醒单按钮（2026-12-30 edit）
- 用户：空间里单独加后台统计入口，看 ag-matchday.cn 访问人数/
  地区/设备，只有自己能看；绝不同步/推送到公开网站。其他功能
  （菜单展开、提醒按钮等）照常同步上线——只有后台统计例外。
- 数据源：Cloudflare 官方分析 GraphQL `httpRequestsAdaptiveGroups`
  （zone ag-matchday.cn，Free 计划；2026-12-30 实测可取），filter
  限定 host ag-matchday.cn/www，口径：近24小时/7天/30天访问次数
  （visits）+ 请求数（count），近7天国家（clientCountryName）/
  设备（clientDeviceType）/系统（userAgentOS）分布与每日访问。
  请求数含爬虫灌水（如 BE 1968 请求 1 访问），面板以访问次数为主。
- 接法：空间服务端无 Cloudflare 凭据，由主人的 agent 经
  Cloudflare 连接器只读拉取，`saveSiteAnalytics` 写快照表
  `site_analytics`；进统计视图时数据超 6 小时自动刷新，也可手动
  刷新；每日定时刷新。`getSiteAnalytics`/`refreshSiteAnalytics`
  只对主人（ctx.viewer.isOwner）放行，分享访客连入口都看不到。
- 入口在首页底部，点开整页跳到单独的后台统计视图（带返回，
  不在当前页展开）。隔离：统计组件 `client/src/AnalyticsPanel.tsx`
  只被空间入口 `client/src/main.tsx` 引用（SpaceRoot 切换视图、
  入口注入 App 槽位）；静态入口
  `static/main.tsx` 不传，静态产物不含统计代码/数据（构建后
  grep 验证）。theme.css 不加统计专用样式，避免进静态 CSS。
- 提醒：每场只留一个小铃铛图标按钮（无文字），浮在比赛卡片右上角，
  点击下载 .ics 加入日历（赛前 30 分钟闹钟）；浏览器通知按钮
  与其 localStorage/计时逻辑全部删除。此改动在共享源码里，
  随其他功能同步公开站。
- 访客明细（2026-12-30 用户追加）：单独统计页加表格，前 50 个
  IP（近7天按访问降序），列：IP 地址 / 所在地国家 / 设备 /
  系统·浏览器 / 访问 / 请求。Cloudflare Free 计划不给城市/地区
  （clientCityName/clientRegionCode 字段不存在，ASN/Referer 无
  权限，2026-12-30 实测），所在地只能到国家。明细同快照存储，
  同样仅主人可见、不进公开站。
- 城市精确（2026-12-30 用户追加）：访客明细所在地显示
  国家 · 省/州 · 城市。城市由服务端保存快照时按 IP 批量定位
  补齐（ip-api.com batch，lang=zh-CN，2026-12-30 实测返回
  中文省市；只查新 IP，旧快照沿用，失败留空只显示国家）。
  访客 IP 会发给该定位接口查询，这是城市显示的必要一步。

## 2026-12-30 后台统计 + 提醒/状态图标（本轮收尾记录）

- 后台统计只在 Muse 空间内、仅主人可见（数据库图标在顶部菜单深浅切换旁，
  点击跳单独页面）：Cloudflare GraphQL httpRequestsAdaptiveGroups
  （ag-matchday.cn + www，人数/地区/设备/系统/每日 + 近7天访客明细
  IP/国家/设备/系统/浏览器）；免费版无城市字段，城市由服务端保存时经
  ip-api.com 按 IP 定位补齐（访客 IP 会发给该服务做定位，页面脚注已注明
  「城市为 IP 定位」）。刷新由主人 agent 经 Cloudflare 连接器拉取、
  一次性令牌回写；每日约 09:39 自动刷新一次。
- 公开静态产物（dist-static）不含后台统计代码/数据：推送前 grep
  后台统计/AnalyticsPanel/getSiteAnalytics/访客明细/Cloudflare 均无命中。
  源码 main 本轮未推（内含空间专属后台代码），只推 gh-pages 静态站。
- 公开版同步：菜单展开、铃铛日历提醒（.ics 赛前30分钟、右上角圆按钮、
  无文字）、状态圆图标无文字（未开始=时钟/比赛中=播放/已结束=对勾）、
  「今天」AG 红标签（每日赛果+赛程安排两处）。
- gh-pages 推送：daa63b1、4a618f5、384288b（前期授权时）、
  de89703、e10871e（全部做完后）。线上生效有 Pages/Cloudflare 传播延迟。

## 2026-12-30 提醒按钮 + 后台访客筛选/九列（本轮记录）

- 提醒铃铛按钮稍放大并左移（手机 h-6→h-7、right-1.5→right-2.5；
  sm h-7→h-8、right-2.5→right-3.5，图标同步放大）；点后提示
  小牌「已下载，打开加入日历 · 开赛30分钟前会提醒你」，6 秒
  自动收起。公开站同步推送 gh-pages：3a50b30（按钮）、
  fcd9ca0（提示文案），ag-matchday.cn 线上 JS 已核含新版且
  grep 无后台统计/AnalyticsPanel/getSiteAnalytics/访客明细。
- 后台访客明细（仅空间、仅主人，不推公开站）：表上方加国家+
  设备两个下拉筛选（选项从实际访客数据动态生成、带条数，可
  组合、可清除，筛后显示剩余条数；无系统/浏览器筛选、无搜索
  框）。表头拆细九列并按用户要求调序：国家、省份、城市、
  设备、系统、浏览器、IP地址、访问、请求（IP 紧挨访问前）；
  缺失字段显示 —，列宽按内容分配、长 IP/长地名换行、数字右
  对齐、斑马纹，iPad 横屏与深色模式截图验证不拥挤。手机窄屏
  仍合并一行小字显示。

### 邮件提醒（2026-12-30 edit）
- 用户：所有比赛铃铛都能邮件提醒（不只是 AG）。点铃铛弹出填邮箱，
  填完提示「开赛30分钟前会提醒你」；提交到服务器接口保存；邮件
  内容有感情、按实时赛程自动填队伍时间，赛前 30 分钟发一次；
  同步推送公开网站（公开版无后台统计）。
- 前端（共享源码，空间+公开站一致）：铃铛改打开弹窗（邮箱校验、
  本机记住邮箱与已订阅比赛、订好铃铛实心红、可换邮箱/取消、
  「加入日历」.ics 兜底保留），POST https://api.ag-matchday.cn/reminders
  {email, matchId}；服务器确认保存后才显示成功提示，连不上时
  明确报错并引导用日历兜底，不假装订好。
- 服务器程序 reminder-server/（零依赖 Python 标准库，跑主人阿里云
  ECS 杭州 2核2G + 宝塔反代）：SQLite 存订阅（只存 matchId，
  发信前重拉 KPL 官网实时赛程填队伍/时间/阶段/城市/BO，改期
  跟随）；赛前 30 分钟发一次（晚醒补发写明剩余分钟、开赛 15
  分钟后不发、失败重试 6 次、原子认领防重复）；AG 场次主题
  「AG要开打啦」+ 心怀荣耀，勇往直前，其他场次「你关注的比赛
  要开打啦」暖心文案；发件人 remind@ag-matchday.cn（SMTP 环境
  变量配置）；退订令牌只存哈希、邮件带退订链接；按 IP/邮箱限流。
  本地自测 6 项 + 真实赛程接口实测（订阅/重复/取消/退订页）通过。
- DNS：Cloudflare 已加 api.ag-matchday.cn A 记录 → ECS 公网 IP
  （DNS only，方便宝塔签证书）。
- 还差主人侧上线步骤（本环境无 ECS 登录凭据、发件邮箱未开通）：
  ECS 上部署 reminder-server（systemd + 宝塔站点反代 + Let's
  Encrypt），开通 remind@ag-matchday.cn 发信（阿里云邮件推送/
  企业邮箱，配 SPF/DKIM）并填 SMTP 配置。在此之前公开站弹窗
  提交会报错走日历兜底；服务器上线后无需再改前端。
- 公开站已推送 gh-pages 9861390 并线上验证：ag-matchday.cn 已切
  main-255qpcph.js，含 api.ag-matchday.cn 与「开赛30分钟前会提醒你」，
  grep 无后台统计/getSiteAnalytics/访客明细。源码 main 未推
  （内含空间专属后台代码，与此前一致）。

### 开赛提醒弹窗文案简洁化（2026-12-30 edit）
- 用户嫌弹窗文案太 AI：删「只提醒这一场，开赛前30分钟发一次，
  不会拿去发别的」说明行；标题「邮件提醒」→「开赛提醒」，标题与
  队名间距拉开（队名 mt-1→mt-2.5）；按钮「开赛前30分钟提醒我」
  →「提醒我」、「也可以加入日历」→「加入日历」、成功态「已记下
  啦/好，一起等开赛」→「已订阅/完成」，错误/取消文案同步收简洁。
- 邮件正文按用户同日定稿改正式口径（所有比赛同一套、无口号）：
  主题「比赛即将开始 | X vs Y」，正文「您订阅的比赛将于HH:MM
  正式开赛，距开赛还有N分钟。」+ 赛程信息行 + 查看赛程/取消
  提醒链接；reminder-server 自测 6 项已更新并通过。服务器程序
  部署上线时带上这版（本环境无 ECS 凭据，未直接部署）。
- 公开站已推送 gh-pages a946811（index.html + main-vr2cvc99.js），
  产物 grep 无旧文案、无后台统计/getSiteAnalytics/访客明细。
- 续：用户要求删「加入日历」按钮，弹窗只留邮件提醒确定
  （「提醒我」）；.ics 兜底代码一并移除，服务器连不上时报错
  「服务器暂时连不上，请稍后再试」。公开站再推 gh-pages
  4b4684c（main-e7qzgxbw.js）。
- 续：「今天」标签改 AG 红——每日赛果日期头那枚原是 ag-gold-chip
  （金色），改 ag-today-chip 与赛程安排统一（.ag-today-chip 本就是
  AG 红渐变白字，深色版同步）。公开站再推 gh-pages f7725eb
  （main-w5j7j4qb.js）。
- 续：弹窗加宽（420→480px、内边距加大，标题/队名/时间行距再
  拉开）；新增提前量选择 10/30/60 分钟（默认 30，分段按钮），
  前端 POST leadMinutes、本机记住选择、成功态按所选显示；服务
  端 subscriptions 加 lead_minutes 列（老库自动迁移，默认 30，
  非法值回落 30），调度按所选提前量发信，重复订阅可改提前量；
  自测增至 7 项通过。公开站再推 gh-pages 43ad461
  （main-19dkb0p0.js）。服务器程序需随部署带上新版才生效。
- 续：「开赛提醒」弹窗标题改居中大字艺术字——铃铛图标居中在上，
  标题 40px 站酷庆科黄油体（子集扩到「比赛日程开赛提醒」，
  Google Fonts css2 text 子集端点，OFL，本地
  client/src/assets/fonts/zcool-qingke-title.woff2 + assets-b64
  同步）AG 红渐变 + 金色错位影 + 轻微倾斜，红金小横线下接
  居中队名与时间行；关闭按钮改右上角绝对定位，标题在组件
  正中。公开站再推 gh-pages 2337477（index.html +
  main-3z7vq3dk.js + main-7hvkp28s.css），产物 grep 无后台
  统计/getSiteAnalytics/访客明细；推送时线上仍为旧版
  （Pages/Cloudflare 传播延迟）。
- 续（同日改定稿）：用户不要艺术字——「开赛提醒」改普通粗黑体
  40px 居中大字，AG 主体柔和粉红液态透明色（上浅下深半透明
  粉红渐变 + 粉色柔光影，深色版提亮一档）；站酷字体子集还原
  为「比赛日程」四字（横幅专用）。同轮接入 Cloudflare
  Turnstile 人机验证（managed，sitekey
  0x4AAAAAAHI4yrAy27Gud53R，域名 ag-matchday.cn）：弹窗内
  邮箱/提前提醒与「提醒我」之间 flexible 尺寸 widget，无
  说明文字，token 未就绪/过期/出错时禁用按钮，提交以
  turnstile_token 字段 POST api.ag-matchday.cn/reminders，
  失败后 reset widget；服务器端校验随后开启，前端先上线。
  公开站再推 gh-pages 4da264d（index.html + main-naqy8ypv.js
  + main-ttx4wpe4.css），产物 grep 无后台统计/
  getSiteAnalytics/访客明细，含 turnstile_token 与 sitekey。
- 续（同日）：用户自己访问弹窗也被人机验证挡住（Cloudflare 无法
  连接），要求去掉人机验证、别挡真人，并同步公开站；弹窗标题
  改就 AG 红色字（--accent，浅 #e60023 / 深 #ff2b47），不要粉红
  液态。前端 Turnstile 组件/脚本/token 全部移除，填完邮箱直接
  提交。公开站推 gh-pages f925902，线上已切新版 JS/CSS。
- 续：公开网站支持 PWA，可添加到主屏幕、图标名称齐全。manifest
  （name AG Matchday · 成都AG超玩会比赛日程 / short_name
  AG Matchday，standalone），图标为官方 AG 队标落奶油底
  #fff8f2：icons/icon.svg + icon-maskable.svg（文本，内嵌队标
  base64）+ manifest 内 192/512 PNG data URI + apple-touch-icon
  180 PNG data URI（推送快照只支持 UTF-8、传不了 PNG 二进制，
  故三路齐发；PNG base64 源文件在 static/pwa/）；sw.js 只缓存
  本站静态文件（页面网络优先、哈希资源缓存优先），KPL 与提醒
  接口跨域直连不缓存。构建在 scripts/build-static.mjs 生成
  manifest/icons/sw.js 并注入 index.html。推 gh-pages aad3c6d。
  站尾加 PWA 说明小牌（仅公开域名显示）：「添加到主屏幕，像
  App 一样打开 · 开赛前邮件推送提醒」——提醒走邮件，未做
  Web Push 系统推送，文案不冒充。
- 续：订阅报「服务器暂时连不上」。实测定位两处：①线上提醒接口
  实际合同是 POST /reminders {email, match_time, home, away,
  lead_minutes}（与仓库 reminder-server/ 的 {matchId,
  leadMinutes} 版不一致，线上是另一版实现），前端旧字段被回
  400「缺少比赛时间 match_time」；②接口只放行 ag-matchday.cn
  来源，Muse 空间来源被 403 origin not allowed，浏览器拦截
  后前端报连不上。修复：前端按线上合同发字段，公开站直连；
  其他来源走新增服务端 action subscribeReminder 转发到同一
  接口。接口暂无取消订阅路径（/reminders/cancel 等均 not
  found / WAF 挡），弹窗移除「取消提醒」按钮，只留更换邮箱；
  待服务器侧补取消接口并把线上实现同步回仓库。实测：经空间
  action 为主人 QQ 邮箱订阅 2026-12-30 17:00 成都AG超玩会 vs
  长沙TES.A、提前 30 分钟，接口回 ok 成功。
- 续：用户说 PWA 说明看不到（旧版是站尾小字牌且仅公开域名显示，
  空间里被隐藏）。改到鲨银小屋正下方一整条 AG 红牌、白字粗体、
  空间与公开站都显示，简短一句「PWA：添加到主屏幕，像 App
  一样打开」。公开站推 gh-pages 377c65b（index.html +
  main-q56b3jqj.js + main-wc5zyb29.css），线上已切新版并验证
  含该句，产物 grep 无后台统计/getSiteAnalytics/访客明细。
- 续：用户在空间里点 PWA 红牌没反应，要求做成可点链接跳
  ag-matchday.cn 并同步推送。红牌由 <p> 改 <a
  href="https://ag-matchday.cn/" target="_blank">，样式/文案
  不变，整条可点（空间里点过去才能在 Safari 添加主屏幕；
  公开站上点则新开本站）。dist-static 已重建（index.html +
  main-dc4nedfa.js，旧 main-q56b3jqj.js 已被替换删除），
  产物含新链接、grep 无后台统计/getSiteAnalytics/访客明细；
  gh-pages 同步推送由主 agent 执行（本轮 builder 无连接器）。
- 续：用户改主意，PWA 红牌不用链接到网站，恢复纯说明，并同步
  推送。红牌由 <a> 改回 <p>（样式/文案不变，去掉 href 与
  点击动效）。dist-static 重建后产物哈希回到链接版之前的
  main-q56b3jqj.js / main-wc5zyb29.css，与 gh-pages 现头
  377c65b 逐字节一致（index.html 与 JS 的 git blob SHA 均
  相同，线上 ag-matchday.cn 实际下发的 JS sha256 也与本地
  一致）——链接版从未推上 gh-pages，公开站本就是纯说明版，
  故无需再推新提交，同步已达成。
- 续：PWA 红牌文案写清在哪点，改「PWA：Safari 点分享 →
  添加到主屏幕，像 App 一样打开」，推 gh-pages e804471
  （index.html + main-1dxt7ack.js），线上验证切新版。
- 续：用户再改，红牌加链接跳单独说明页，说明页带图片/示意
  讲 iPad/iPhone/手机怎么添加，简洁。红牌改 <button>，
  点开 PwaGuide 单独一页（返回回主页）：iPhone/iPad
  （Safari）三步 + 主人 iPad 分享菜单截图（红圈标
  「添加到主屏幕」，转 webp 存 client/src/assets/
  pwa-add-home-ipad.webp 并登记 assets.mjs USED、encode
  进 assets-b64/）；安卓手机（Chrome）三步 + ⋮→添加到
  主屏幕菜单示意。推 gh-pages 191431d（index.html +
  main-cff2vptj.js + main-2ag8nz15.css + 截图 b64.txt），
  线上验证切新版、JS 与本地一致、截图文件 200，产物
  grep 无后台统计/getSiteAnalytics/访客明细。
- 续：红牌文案只写「PWA：像App一样打开 ›」，点进说明页；
  多端多系统图标适配（鸿蒙添加到桌面没图标）：favicon 原是
  加载器伪路径 asset:...、manifest PNG 图标是 data URI，
  鸿蒙/安卓添加桌面抓不到。改为真实文件路径齐发：favicon/
  shortcut icon/apple-touch-icon-precomposed 指向
  icons/icon.svg，manifest 图标补 192/512 明确尺寸 SVG
  条目（any 条目会被部分浏览器按 sizes 跳过），保留 PNG
  data URI 与 apple-touch-icon 180 PNG 给认光栅图/旧 iOS。
  说明页加鸿蒙（华为浏览器）三步卡。推 gh-pages 4e8141c
  （index.html + manifest.webmanifest + main-n2qawy4p.js），
  线上验证切新版、manifest 图标条目齐全、icon.svg 200。
- 续：PWA 说明页删多余注释（页首说明、图注、页尾注释全删，
  步骤缩短）；不用用户截图，苹果/安卓/鸿蒙三端均为自制模拟图
  （鸿蒙按用户截图样子模拟：浏览器底部栏右下角四个点红圈 +
  菜单「添加至桌面」红框，用户原图不进站，旧 iPad 截图资产
  pwa-add-home-ipad.webp 已删）；标题步骤统一写「浏览器」，
  不写 Safari/Chrome/华为浏览器。鸿蒙桌面图标仍不显示：manifest
  PNG 原为 data URI、只有 SVG 是真实文件，鸿蒙不认。改真实
  PNG 文件 icons/icon-192.png、icon-512.png、apple-touch-icon.png
  （180），manifest 192/512 与 index.html icon/apple-touch-icon
  全指向真实 PNG 路径并带 ?v=2，manifest 链接 ?v=2，SW 缓存
  ag-matchday-v2。PNG 二进制推不上 GitHub 快照（push_files 只收
  UTF-8，实测被拒），故同域名 Cloudflare Worker
  ag-matchday-icons 路由 ag-matchday.cn/icons/*（含 www）直接
  下发三张 PNG 字节，其余 icons 路径回源。文本产物推 gh-pages
  76ca09e（index.html + manifest + sw.js + main-r4pfbdx7.js +
  main-jfvfs0bw.css；中间版 4eb8035 已被覆盖）。线上验证：
  首页切新 JS 且与本地 sha256 一致，manifest 200
  application/manifest+json 且图标为 PNG 真实路径，三张 PNG
  均 200 image/png 且与本地文件 sha256 一致。用户需删旧的
  无图标快捷方式、刷新页面后重新「添加至桌面」。
- 续：说明页三端统一各两张自制模拟图、菜单统一五行：iPhone
  （标题只写 iPhone，底部栏分享按钮红圈 + 五行菜单「添加到
  主屏幕」红框）；安卓按主流样子（顶部栏右上角竖三点红圈 +
  五行菜单「添加到主屏幕」红框，文字「浏览器菜单」，不写
  品牌；用户 OPPO 工具箱路径经他确认不用管）；鸿蒙（底部栏
  右下角四个点红圈 + 五行菜单：添加书签/添加至桌面红框/
  分享/翻译/全屏浏览）。推 gh-pages 311bc7d，线上切新 JS
  且 sha256 与本地一致，manifest 与三张 PNG 仍 200。
- 续：鸿蒙真机删掉重加仍只有首字母占位图标。图标全面换
  RGBA 真彩色 PNG（原 8-bit colormap 调色板，鸿蒙可能不认；
  由队标重新合成，static/pwa/*.b64.txt 已更新），根目录加
  favicon.ico（16/32/48/64 多尺寸）+ apple-touch-icon.png
  （180，鸿蒙可能只抓默认路径），icons 下改干净新文件名
  icon-192-v3.png / icon-512-v3.png / apple-touch-icon-v3.png，
  manifest 与 index.html 图标链接全部去掉 ?v=2 查询串指向
  新路径，SW 缓存 bump ag-matchday-v3。Cloudflare Worker
  ag-matchday-icons 更新下发全部图标路径，新增路由
  ag-matchday.cn/favicon.ico、/apple-touch-icon.png（含 www），
  原 icons/* 路由保留。文本推 gh-pages 99bd664。线上逐个
  验证：index 图标链接为新路径，manifest 200 且图标为
  icon-*-v3.png，/favicon.ico 200 image/x-icon，
  /apple-touch-icon.png 与 icons 三张 PNG 均 200 image/png、
  RGBA 真彩色、sha256 与本地一致，sw.js 为 v3。用户需删旧
  快捷方式、刷新页面、重新添加至桌面。
- 续：华为浏览器删掉重加仍只有 A 占位，深挖 Cloudflare 日志：
  华为浏览器（CN、UA 未识别）抓的是苹果式默认路径
  /favicon.ico、/apple-touch-icon.png、
  /apple-touch-icon-precomposed.png，其中 precomposed 一直
  404（其余两个在 Worker 路由补齐前也 404 过，负缓存可能
  还在）；安全事件里没有 Bot Fight/WAF 拦华为图标请求的
  记录（Bot Fight 免费版无法按路径放行，未关，保留安全
  设置），但国家 managed challenge 原先覆盖全部路径，
  图标若由境外服务代抓会被挑战页挡。修复：Worker
  ag-matchday-icons 扩路径表（precomposed/180x180/favicon.png
  等默认名 + icons 下 v4 新文件名，响应带 ETag/CORS/
  max-age=86400），新增 8 条 Worker 路由（apex+www）；
  WAF 国家挑战规则放行 favicon/apple-touch/manifest/
  browserconfig/sw.js 与 /icons/*；index 图标链接改根绝对
  路径指向 v4 新文件名（绕负缓存），补
  apple-touch-icon-precomposed/mask-icon/og:image/
  twitter:image/msapplication-TileImage/browserconfig.xml，
  manifest id/start_url/scope 改 /、图标根绝对 v4 路径，
  SW 缓存 bump v4。说明页三卡标题改 iPhone 手机/安卓手机/
  华为手机（不再写鸿蒙），安卓步骤写右上角竖三点；三端
  模拟图本就各按真实界面（iPhone 底栏分享按钮、安卓顶栏
  竖三点、华为底栏右下角四点），每端两张、菜单五行不变。
  文本推 gh-pages e4976d9（index.html + manifest + sw.js +
  browserconfig.xml + main-w495zg79.js）。线上验证：首页
  切新 JS 且 sha256 与本地一致、图标链接 v4 绝对路径、
  og/Tile 齐全，manifest 200 且图标 /icons/icon-*-v4.png，
  全部图标路径（含 precomposed、www）200 且 content-type
  正确，browserconfig.xml 200，sw.js v4。用户需在华为
  浏览器删旧 A 快捷方式、清浏览器缓存或至少刷新页面、
  重新右下角四点「添加至桌面」。
- 续：用户说桌面图标不用 AG 队标、用网站自己的 logo，且
  华为浏览器加别的网站图标正常、只有本站是 A。图标全换
  阿银 × Sharkie Heng logo（a-yin-sharkie-heng.webp 正方形
  裁切主体、白底，static/pwa/*.b64.txt 已更新，RGBA PNG
  512/192/180 + favicon.ico 多尺寸），文件名升 v5
  （icons/favicon-v5.ico、apple-touch-icon-v5.png、
  icon-192-v5.png、icon-512-v5.png），SVG 图标内嵌图也换
  a-yin-qr-logo。阿银图标文件大塞不进 Worker 脚本参数，
  改为图标 b64 文本（icons/*.b64.txt）随 gh-pages 推送、
  Worker ag-matchday-icons 回源抓取解码下发（ETag v5、
  CORS、max-age=86400）。对比正常站点：百度 shortcut icon
  与 apple-touch-icon 均为全绝对 URL（CDN）、无 manifest，
  apple 图 1024 调色板 PNG 11.6KB、长缓存+CORS+ETag；
  B站只有 /favicon.ico；QQ shortcut icon 全绝对 URL。
  本站差异逐项修：precomposed 等默认路径补齐（原 404）、
  国家 managed challenge 放行图标/manifest 路径、图标
  链接与 manifest 图标改全绝对 URL、Cloudflare 边缘缓存
  清理（曾缓存旧图标与 icon-192-v5 的 404）。Bot Fight
  免费版无法按路径放行且日志无拦华为图标记录，未关。
  说明页三卡标题 iPhone 手机/安卓手机/华为手机已先上线
  （e4976d9）。推 gh-pages db89f6b（图标 v5+b64+SVG）、
  b6680ff（全绝对 URL）。线上验证：全部图标路径 200 且
  sha256 与本地一致、manifest 图标全绝对 URL、标题三卡
  在线上 JS。用户需删旧 A、刷新、重新添加至桌面。
- 续：华为手机删旧重加仍黄圆圈蓝字 A（桌面截图三个 A），
  深挖 Cloudflare 日志：手机（OpenHarmony 7.0，华为浏览器
  ArkWeb/7.0.0.117 HuaweiBrowser/6.11.2.300，CN）每版都把
  favicon/apple-touch/manifest 图标下载成功（200 全字节），
  无后台代抓被拦、无图标 403，问题在下载后本地拒绝。逐个
  核对线上图标内容：全部阿银 × Sharkie Heng 网站 logo，
  无 AG 队标残留（各路径同尺寸 md5 一致，SVG 内嵌图与
  a-yin-qr-logo 一致）。与正常站对比（百度/B站/OKX 图标
  0.3–12KB、favicon BMP 条目、声明仅 shortcut icon +
  apple-touch + 极简 manifest），本站原图标 47/53/254KB、
  ICO 为 PNG 条目、7 条 icon 链接 + manifest SVG 条目。
  v6 一次性对齐：图标量化瘦身（180 约 11KB、192 约 12KB、
  512 约 60KB 调色板 PNG）、favicon.ico 改 BMP 条目
  （16/32/48/64）、head 只留 shortcut icon + 192 PNG +
  apple-touch-icon + manifest、manifest 极简（name/
  short_name 均为 AG Matchday，图标 192/512/maskable），
  人物居中（主体缩至 93% 右移，重心对齐画布中心），
  SW 缓存 v6。Worker ag-matchday-icons 同步 v6 路径表
  （含 /icons/apple-touch-icon.png、/icons/favicon.ico、
  apple-touch-icon-120/144/152/167 等原 404 默认路径，
  新增 apple-touch-icon*/favicon* 通配路由 apex+www，
  响应带 content-length，HEAD 正常），推 gh-pages
  bac0d6d 并清 Cloudflare 缓存。线上验证：index/manifest/
  sw.js 为 v6，全部图标路径 200 且 md5 与本地一致。
  图标预览图 workspace/your_files/ag-matchday-icon-v6-preview.png。
  用户需删旧 A、刷新网站、重新添加至桌面验证。

## 2026-12-30 华为大 A 复查、v7 图标、邮箱双重确认与意见反馈

- 华为手机添加桌面仍显示黄色圆圈蓝字 A。逐个用 GET 复查线上
  v6 图标与根目录默认路径，全部 200、图片 content-type、哈希与
  本地一致；进一步检查 v6 ICO 内部结构发现目录条目 `planes=0`
  且 BMP 条目缺少 AND 掩码，与百度/B站/淘宝等正常 favicon
  （`planes=1`、带完整 AND 掩码）不一致，判断华为图标解析器
  可能因此整图拒绝并回退首字母 A。此为格式对照结论，仍需真机
  删除旧 A、刷新后重新添加至桌面验证。
- v7 图标全部使用网站自己的阿银 logo，不用 AG 队标；人物主体
  重新居中（512 画布非白边界中心与画布中心一致）。PNG 为白底
  调色板图；ICO 按规范重做 16/32/48/64 四档，`planes=1`、
  XOR 位图 + AND 掩码齐全。index/manifest/browserconfig/SW
  全部引用 v7；SW 安装改逐个缓存容错，单个图标失败不拖垮安装。
- 上线顺序：先推 gh-pages 四份 v7 图标 b64 文本
  （commit e102aafdf3d13c83a925977c958225d262dc4eb0），再更新
  Cloudflare Worker `ag-matchday-icons` 到 v7（v3–v7 与根目录
  默认路径统一映射新居中 logo，校验 PNG/ICO magic，回源 404/5xx
  不缓存），WAF API allowlist 加入 `/confirm`、`/feedback`，
  最后推前端静态文件
  （commit a4fe927ebff5880244f929dc011493b990f355ad）。
  上线后逐个 GET 验证 v6/v7 与根目录默认图标路径，全部 200、
  图片 content-type、哈希与本地 v7 一致。
- 开赛提醒改为邮箱双重确认：填邮箱后先发简洁正式确认邮件
  （说明比赛、时间、阶段、城市、BO 与提前量），邮箱主人点
  确认链接并在确认页提交后订阅才生效；未确认绝不发提醒。
  确认邮件与提醒邮件都带取消订阅链接，另有
  `POST /reminders/cancel`。双重确认上线前已有订阅迁移时
  直接记为已确认——2026-12-30 17:00 比赛已订阅的 QQ 邮箱
  提醒（16:30 发送）保留有效，不被新验证挡掉。
- 确认邮件限频防刷：同邮箱每小时 3 封、每天 5 封，同 IP
  每小时 10 封，同订阅重发冷却 60 秒。意见反馈同样限频：
  同 IP 每小时 5 条、同联系邮箱每天 5 条、全站每小时 60 条。
- 新增右下角悬浮信封意见反馈入口：简洁弹窗写意见，联系邮箱
  选填；提交经提醒服务器发到站长 QQ 邮箱，发件人
  `reminder@ag-matchday.cn`，主题「AG Matchday 意见反馈」。
  收件地址只放提醒服务器环境变量 `FEEDBACK_TO`，不进前端
  代码与公开站产物（已 grep 验证）。
- 提醒服务器新版代码在 `reminder-server/server.py`（兼容线上
  `match_time/home/away/lead_minutes` 合同与旧库字段迁移），
  自测 13 项覆盖双重确认、未确认不发、已有订阅保留、限频、
  退订与意见反馈。部署到 ECS 时须先备份 SQLite，在
  `/etc/ag-remind.env` 设置 `FEEDBACK_TO` 与正确
  `SMTP_FROM=reminder@ag-matchday.cn`，重启后核对
  `GET /health` 的 `double_opt_in/feedback_configured`、
  已有订阅、确认流程与反馈发送。

## 2026-12-30 比分实时更新修复（直播小分）

- 用户反馈每日赛果、赛程安排比分没有实时更新。实测根源：
  KPL 官网 `matches/open` 的 camp `score` 在直播中恒为 0:0，
  整场打完才回填（2026-12-30 14:00 西安WE vs 深圳DYG 已打到
  第 3 局、实际 0:2 时接口仍 0:0，虎扑赛后帖与对局时间戳
  互证）。轮询本身没问题，是数据源直播中不给小分。
- 修复：直播中（及已结束但 score 未回填的 0:0 场次）改从官网
  同域接口逐局数小分——`GET /leaguesite/match/battles/open?match_id=`
  给每局状态，`GET /leaguesite/battle/open?battle_id=` 给每局
  胜方战队（红蓝方逐局轮换，`win_camp` 不能直接当队序，必须
  按 `camp.is_win` + `team_name` 归队）。两接口均回显 Origin、
  允许 ag-matchday.cn 跨域（实测 200 + ACAO）。已结束对局胜方
  缓存（battle_id → 战队名），每轮轮询每场直播只多 1 个对局
  列表请求，新打完的局才补拉详情；失败保留原比分不拖垮整页。
- 落点：公开站 `client/src/kpl.ts` 的 `enrichLiveScores` 与
  Muse 面板服务端 `server/src/actions.ts` 同名逻辑各一份；
  每日赛果、赛程安排、AG 相关比赛/下一场共用同一份
  leagueMatches，一处修好三处一起实时（直播 10 秒轮询）。
  积分榜仍只按已结束场次计，不受直播小分影响。
- 验证：修复后直连拉取 WE vs DYG 显示 0:2，数分钟后第 3 局
  WE 获胜即变 1:2；服务端 refreshSchedule + listMatches
  同样返回实时小分。静态站重构建（main-w55kkpja.js，含此前
  未上线的轮询后台加固与 no-store 防缓存）推 gh-pages
  cf2326a，ag-matchday.cn 已切新 JS 且 sha256 与本地一致。

## 2026-12-30 直播中播放按钮跳官网直播间

- 用户要求：比赛正在进行时，点行里的播放按钮直接跳官网的
  比赛入口。官网入口地址不写死猜测——KPL 官网接口
  `GET https://prod.comp.smoba.qq.com/leaguesite/leagues/open`
  每条联赛自带 `live_room_address`，2026-12-30 实测当前联赛
  20260005（2027年KPL春季赛）返回 `https://kpl.qq.com`。
- 落点：`live_room_address` 随赛程刷新存进 league_matches 新列
  `live_room_url`（迁移 0007），`listMatches` 的 league 对象
  新增 `liveRoomUrl`；公开站直连路径 `client/src/kpl.ts`
  同步从 leagues/open 读取。服务端 listMatches 实测返回
  `liveRoomUrl: "https://kpl.qq.com"`。
- UI：每日赛果 / 赛程安排行里直播中（status=1）的播放牌从
  静态 span 换成真链接（新开页跳 liveRoomUrl，带呼吸光晕
  提示可点，无障碍名「比赛中，去官网看直播：X 对 Y」）；
  地址为空时退回原来的静态牌。下一场卡直播中在实时比分
  下面多一个「去官网看直播」红按钮（AG 那场直播时不用翻
  列表找播放牌）。未开始 / 已结束的牌子不变。
- 注意：静态站（ag-matchday.cn）需重跑 build-static 并推
  gh-pages 才生效，Muse 面板版随本次构建即生效。
- 2026-12-30 晚修正（主人指出）：接口的 `live_room_address`
  `https://kpl.qq.com` 是官网首页、打开是回放，不是实时直播。
  播放按钮改固定跳主人给的实时直播入口
  `https://kpl.qq.com/#/Schedule`（常量 `KPL_LIVE_URL`，在
  `server/src/actions.ts` 与 `client/src/kpl.ts` 各一份）：
  `saveKplSchedule` 存该常量、`listMatches` 直接返回该常量
  （不读库里旧值，存量行无需等刷新）、客户端直连路径同样
  返回该常量。`live_room_address` 字段仍解析但不再使用。
- 2026-12-30 再修正（主人指出）：`#/Schedule` 只是赛程列表，
  还要点里面的「观看直播」才进播放器。查官网前端包
  （kpl.qq.com/static/Schedule-*.js）核实：赛程页「观看直播」
  的处理函数就是 `resolve("/LiveBuild")` 无参数新开页——直播
  播放页不带场次参数、自动播当前进行中的比赛；接口
  matches/open 的比赛字段里也没有按场次的直播地址（只有
  cc_match_id / match_battle_video_list）。故 `KPL_LIVE_URL`
  改为 `https://kpl.qq.com/#/LiveBuild` 直达播放页（服务端与
  客户端直连两份常量同步改，schema.ts 注释同步）。

## 2026-12-30 后台统计：访客明细保最近 + 数据截至显著显示

- 用户反馈：朋友点开过却没出现在访客明细里。根源：刷新任务
  只按访问次数取近 7 天前 50 条（快照上限 60），只来一次的
  访客被高频 IP 挤掉；且主人已加每 30 分钟自动刷新，明细
  口径要跟上。
- 刷新口径（analyticsTaskMessage）：访客明细改为按天拉——
  dimensions 加 `date`，limit 1000，orderBy
  [date_DESC, sum_visits_DESC]，每行带 lastSeen=date 原样传，
  不再只取访问次数前 50。
- 服务端（saveSiteAnalytics）：新增 mergeVisitors——按
  IP+设备+系统+浏览器合并按天行（visits/requests 求和、
  lastSeen 取最晚），按最近访问优先（同日按访问次数）排序，
  截断上限 200（VISITOR_KEEP_LIMIT）；快照 visitors 上限
  60→1000（收按天原行）、visitor 新增 lastSeen 字段（旧
  快照默认空、兼容）。enrichVisitorCities 的 ip-api 批量
  定位按 100 个 IP 分片（原单次上限）。
- 面板（AnalyticsPanel）：顶部小字「数据更新于」换成显著
  横幅——「数据截至」大字显示北京时间月/日 时：分 + 相对
  时间（刚刚/X 分钟前/X 小时前更新）；访客明细加「最近」
  列（M/D），小标题改「近7天 · N 个 IP · 最近访问优先」，
  列表顺序即服务端排好的最近优先序。

## 2026-12-30 后台统计：访客明细筛机器人（仅空间版）

- 用户：「把完全明显是人机的筛掉，只筛访客明细表」——范围
  明确：只筛访客明细，访问/请求总数与国家/设备/系统汇总
  不动。不推公开站。
- 判定（保守，只认明确特征）：浏览器字段（userAgentBrowser）
  是或包含 Curl、Wget、AppleBot、bot/crawler/spider、Python、
  Go-http-client、Headless、httpclient、okhttp、axios、
  node-fetch 等爬虫/脚本/工具标识（不区分大小写、子串匹配，
  BOT_BROWSER_MARKERS）。浏览器/系统为 Unknown 不筛，不误伤
  真人。
- 两处落实（server/src/actions.ts）：① getSiteAnalytics 返回
  前 dropBotVisitors 过滤——现有快照里的机器人行立刻消失，
  标题「N 个 IP」按过滤后行数算；② saveSiteAnalytics 在
  mergeVisitors 之前先 dropBotVisitors，过滤后再排序截断
  200 条；刷新任务口径（analyticsTaskMessage）同步注明筛除
  规则与 Unknown 照常传。国家/设备筛选、清除筛选、最近时间
  列与排序保持不变。

## 2026-12-30 推送公开站（播放直达 + 按钮对齐 + 直播动画）

- 用户：「现在推送到公开站」。此前已在面板生效、未上公开站的
  三处改动一次同步：播放按钮直达官网直播播放页
  （`https://kpl.qq.com/#/LiveBuild`，kpl.ts/actions.ts 常量）、
  每日赛果行播放按钮左移与下方时钟对齐、直播中播放按钮动画
  加强（双圈扩散 ag-live-pulse 1.5s）。
- 静态站重构建：`bun scripts/build-static.mjs` 产出
  index.html + assets/main-9fwc1aq8.js + assets/main-a7trpjt2.css；
  推送前 grep 确认公开产物不含后台统计代码
  （getSiteAnalytics/AnalyticsPanel 无命中）。
- 推送前核对：gh-pages 头 = cf2326a，与同步记录一致；远程
  index.html 仍引用 main-w55kkpja.js + main-v0c0fkd1.css，
  新哈希文件远程不存在，无分叉。
- 推送结果：gh-pages 1f78977（index.html + 新 JS/CSS 三件），
  同步记录已追加。线上验证：ag-matchday.cn 已切新版
  index.html，线上 JS/CSS 的 sha256 与本地构建逐字节一致，
  线上 JS 含 LiveBuild 直达链接。

## 2026-12-30 结束状态兜底（matches/open status 滞后）

- 用户反馈：WE vs DYG 应该打完了，面板还显示比赛中。实测官方
  接口（17:22 CST 直查 prod.comp.smoba.qq.com/leaguesite）：
  matches/open 对该场（match_id 2026123001，14:00 开赛）仍返回
  status=1、比分 0:0、win_camp=0，但 end_time 已回填
  17:04:59；match/battles/open 五局全部 status=2；逐局
  battle/open 胜方为 DYG、DYG、WE、WE、DYG，最终 WE 2:3 DYG。
  即比赛早已结束，是 matches/open 的 status 回填滞后（至少
  18 分钟未翻），不是面板缓存问题。
- 修复：client/src/kpl.ts 与 server/src/actions.ts 两处
  enrichLiveScores 在数完逐局比分后加结束判定——status 仍为
  1 时，逐局比分或接口比分任一显示一队达到胜场门槛
  （floor(bo/2)+1，BO5 为 3）即本地升 status 为 2。积分榜、
  每日赛果、赛程安排共用同一 status，一处修好三处生效；接口
  之后自己翻成 2 与本地判定不冲突。其他逻辑未动。
- 注意：公开站 ag-matchday.cn 用的是静态构建产物，本次修复只
  进 Muse 面板构建；公开站要等下次「推送到公开站」才同步。

## 2026-12-30 开赛状态兜底（matches/open status 0→1 同样滞后）

- 用户反馈：AG vs 长沙TES.A 17:00 已开赛，首页大卡片还停在
  下一场/倒计时、每日赛果行该场仍是未开始时钟图标。实测官方
  接口（17:35 CST 直查）：该场（match_id 2026123002）
  matches/open 仍返回 status=0、比分 0:0；match/battles/open
  仍为空、battle/open 对第 1 局回 404「数据更新中」。但
  matches/open 自带的 match_battle_video_list 已有第 1 局
  条目（battle_seq=1），同批全部未开赛场次（含当晚 20:00
  场）该清单均为空、已打完的 WE 场有 5 条。即 status 0→1
  的回填同样滞后（与 1→2 滞后是同一个毛病），清单条目是
  同一份响应里现成的开赛信号。
- 修复：client/src/kpl.ts 与 server/src/actions.ts 两处
  enrichLiveScores 开头加开赛判定——status 仍为 0、
  match_battle_video_list 非空、且已过开赛时间，即本地升
  status 为 1（直播中）；升完再走原有逐局小分/结束判定，
  小分接口随后跟上时无缝接上。大卡片（下一场选择认
  status=1）、每日赛果行状态图标、赛程安排共用同一
  status，一处修好三处生效。其他逻辑未动。
- 注意：同前，公开站要等下次「推送到公开站」才同步。
- 积分榜连带核查（用户说积分榜也有问题）：积分榜只统计
  status=2 的场次，WE 那场 status 卡在 1 时结果进不了榜，
  是同一滞后的连带表现；AG 这场若 status 一直停在 0，
  打完也同样进不了榜。本次开赛兜底把这条链补全：升 1 后
  原有结束兜底能接着升 2，积分榜随之入账。实测调用
  listMatches 验证：第三组 DYG 1 胜（小局 3:2、净 +1、
  积分 1）列第 1，WE 1 负（2:3、净 −1）列第 6；AG 直播中
  未计入（只计已结束场次，正确）。积分榜计算与渲染本身
  无问题，未动。

## 2026-12-30 推送公开站（今日全部改动一次同步）

- 用户：「你推上线了吗？让我手机刷。」此前只在面板生效、
  未上公开站的今日改动一次同步：官方状态双向兜底
  （开赛 0→1 与结束 1→2，kpl.ts/actions.ts）、每日赛果对勾
  对齐、比分拆分到两队口号下按队色大数字 + 呼吸动画
  （ag-score-breathe）、播放按钮椭圆放大重排（日期上方、
  间距拉开）+ 光圈动画（ag-watch-live-pulse）、手机端
  积分榜表头与数据行放宽。
- 静态站重构建：`bun scripts/build-static.mjs` 产出
  index.html + assets/main-5xdm5qb0.js +
  assets/main-zvt9x9gg.css；推送前 grep 确认公开产物不含
  后台统计代码（getSiteAnalytics/AnalyticsPanel 无命中），
  且含 ag-score-breathe / ag-watch-live-pulse / LiveBuild /
  状态兜底逻辑。
- 推送前核对：gh-pages 头 = 1f78977，与同步记录一致；
  远程 index.html 仍引用 main-9fwc1aq8.js +
  main-a7trpjt2.css，新哈希文件远程不存在，无分叉。
- 推送结果：gh-pages da3a1ae（index.html + 新 JS/CSS
  三件），同步记录已追加（第 26 条）。线上验证：
  ag-matchday.cn 已切新版 index.html，线上 JS/CSS 的
  sha256 与本地构建逐字节一致。

## 2026-12-30 推送公开站（三端独立版本整轮同步）

- 用户：「你不推我也看不到其他的呀」——本轮全部改动一次推
  ag-matchday.cn：三端独立版本（deviceKind 判定 phone/tablet/
  desktop，挂根节点 data-device，CSS 按端取值、互不影响）、
  海报比分数字正对各自队标正下方（--score-shift 归零、三端
  一致）、左右两整列（队标+队名+口号+比分）整体下移（手机
  mt-14、平板/电脑 mt-20）、VS 特别大钉在整张海报正中 +
  电光闪烁动画（ag-vs-electric，字号按端：手机 ≤96px、平板
  ≤128px、电脑 136px；手机版 VS 层降到内容之下防压字）、
  电脑端去 PWA（页面内入口/说明页不渲染；静态产物 index.html
  内联脚本在电脑 UA 上摘 manifest 链接且不注册 SW，手机/
  iPad 照常）、电脑浅色模式每日赛果行背景加深（仅
  [data-device=desktop] + 非深色 + #ag-daily）、手机版下一场
  播放按钮再小一档（.ag-watch-live 手机档 padding/图标）。
- 每日赛果行排松（用户圈注中间一团太挤）：LeagueRow 列间
  gap（sm 4→6）、比分牌列加宽（sm 80→92px）、队名↔队标
  间距（sm 3.5→5）、比分牌内边距加大、行上下 padding 与
  行距（gap-y、ul space-y）各放一档；赛程安排共用同一
  LeagueRow 同步生效。
- 静态站重构建：index.html + assets/main-0wrb28vh.js +
  assets/main-7a48tks7.css；推送前 grep 确认产物不含后台
  统计代码（getSiteAnalytics/AnalyticsPanel 无命中），含
  ag-vs-electric / data-device / maxTouchPoints（电脑 PWA 闸）。
- 推送前核对：gh-pages 头 = da3a1ae，与同步记录一致，无分叉。
- 推送结果：gh-pages 513ff10（index.html + 新 JS/CSS 三件），
  同步记录已追加（第 27 条）。线上验证：ag-matchday.cn 已切
  新版 index.html，线上 JS/CSS 的 sha256 与本地构建逐字节
  一致，线上 index 含电脑 PWA 闸门脚本、CSS 含 data-device
  与 ag-vs-electric。

## 2026-12-30 推送公开站（播放按钮/倒计时二选一）

- 用户：「你先把那刚才那个二选一的上线了」。二选一规则
  （主人 2026-12-30 定，面板已生效）：下一场大卡片底部，
  未开始只显示倒计时玻璃牌（原格式：天/时/分/秒四段）、
  直播中只显示播放按钮（直达 KPL 官网直播播放页）、已结束
  两个都不显示（NextMatch：播放按钮仅 liveNow && liveUrl
  渲染，倒计时牌仅 !showScore 渲染）。每日赛果/赛程行同理：
  未开始是时钟图标、比赛中才是播放牌。
- 静态站重构建：index.html + assets/main-f54why3a.js（CSS
  无变化，仍 main-7a48tks7.css，未重推）；推送前 grep 确认
  产物不含后台统计代码（getSiteAnalytics/AnalyticsPanel
  无命中），含 LiveBuild 与 ag-count-plate。
- 推送前核对：gh-pages 头 = 513ff10，与同步记录一致；远程
  index.html 仍引用 main-0wrb28vh.js + main-7a48tks7.css，
  无分叉。
- 推送结果：gh-pages 99ae96d（index.html + 新 JS 两件），
  同步记录已追加（第 28 条）。线上验证：ag-matchday.cn 已
  切新版 index.html（引用 main-f54why3a.js），线上 JS 的
  sha256 与本地构建逐字节一致；index 哈希差异仅为
  Cloudflare 注入的挑战脚本，属正常改写。

## 2026-12-30 手机端排松 + 已打完单标签（定版文案）

- 用户连发三条：①手机端下一场海报太挤，队标/队名/口号/
  比分/VS/播放按钮/倒计时之间拉开排松，只改手机端；
  ②手机端「已打完/相关比赛」区同样排松，只改手机端；
  ③已打完比赛只保留一个标签（三端都改），底色用对手队色
  （不是文字颜色），文案按比分定版：3:0 完胜 / 3:1 大胜 /
  3:2 小胜 / 2:3 小败 / 1:3 大败 / 0:3 惨败，不写比分
  数字、不写「AG 胜」。
- 手机排松（仅 device==="phone"，iPad/电脑的 sm: 与原值
  不动）：海报 section 上下内边距 pt-4/pb-5→pt-5/pb-7、
  顶行 gap-y 1.5→2.5、两列下移 mt-14→4.25rem 且列距
  gap-1→2.5、TeamSide 队名 mt-3→1.125rem、口号
  mt-1.5→2.5、比分 mt-2.5→4、播放按钮 mt-3→6、日期胶囊
  各态 +2 档、比分块 mt-5→7、倒计时牌 mt-3.5→6 且
  pb-2.5→3.5。MatchRow（相关比赛+已打完共用）手机档：
  行 py-3.5→5、列距 gap-2.5→3.5、内边距放一档、元信息
  行 mt-1.5→2.5/gap-y 2→2.5、结果标签 mt-1.5→2。
- 已打完单标签（MatchRow，played 时三端生效）：元信息行
  只留时间（口号/主场客场/轮次/城市标签全撤），右侧比分
  下只留一个标签——底色 teamChipStyle（对手主色→深色
  渐变 + 该队 ink 字），文案按净胜局映射（margin>=3
  完胜、2 大胜、1 小胜、-1 小败、-2 大败、其余惨败）。
  直播中仍是红「进行中」标签，不受影响。
- 推送公开站：静态重构建 index.html + main-nrtrqh9n.js +
  main-65gk8fkz.css；推送前 grep 确认无后台统计代码、含
  完胜/惨败新文案；gh-pages 头核对 = 99ae96d 无分叉。
  推送结果：gh-pages 69ab9d5（三件），同步记录已追加
  （第 29 条）。

## 2026-12-30 推送公开站（手机排松后续 + 标签恢复，补推）

- 用户回来确认这批是否已上公开站。核查结论：源码与本地
  dist-static 都已含本批改动（手机端海报排松、手机端去掉
  红色圆形意见反馈悬浮钮、相关比赛标签手机档重排、已打完
  行中间标签恢复显示 + 右侧只留一个与「还有X天」同大小同
  位置的完胜类标签、字色用对手队色），但 gh-pages 与线上
  ag-matchday.cn 仍停在上一批 main-nrtrqh9n.js /
  main-65gk8fkz.css（第 29 条），本批未推。
- 静态站重构建：`bun scripts/build-static.mjs` 产出
  index.html + assets/main-f247b1bf.js +
  assets/main-vq1q58b4.css（与补推前本地产物哈希一致，确认
  产物即当前源码）；推送前 grep 确认无后台统计代码、含
  完胜文案；gh-pages 头核对 = 69ab9d5、远程 index.html
  仍引用旧哈希，无分叉。
- 推送结果：gh-pages 6463be5（三件），同步记录已追加
  （第 30 条）。线上验证：ag-matchday.cn 已切新版
  index.html（引用 main-f247b1bf.js / main-vq1q58b4.css），
  线上 JS/CSS 的 sha256 与本地构建逐字节一致。

## 2026-12-30 推送公开站（完胜标签与「还有X天」同宽高）

- 用户看 iPad 截图纠正：「完胜」标签比「还有 18 天」小
  一圈，要两个标签完全一样大、一样长度。此前两牌共用
  同一份 px/py class，但宽度按文字自适应，「完胜」两字
  天然比「还有 18 天」窄。
- 改法（MatchRow，三端同一规格）：新增 sideChipClass
  固定宽高——手机 h-7 w-[84px]、平板/电脑 sm:h-8
  sm:w-[92px]，flex 居中、去掉 px/py 自适应；「还有X天」
  牌与已打完结果标签共用这一份 class，同一端上两牌宽高
  逐像素一致，文字在牌内居中。颜色逻辑不变（结果标签仍
  字色对手队色、倒计时牌仍队色实底/金牌）。
- 静态站重构建：index.html + main-fvheb5fe.js +
  main-36s5r8n6.css；推送前 grep 确认无后台统计代码；
  gh-pages 头核对 = 6463be5 无分叉。
- 推送结果：gh-pages 6367a62（三件），同步记录已追加
  （第 31 条）。线上验证：ag-matchday.cn 已切新版
  index.html（main-fvheb5fe.js / main-36s5r8n6.css）。

## 2026-12-30 推送公开站（手机端吉祥物底层图相对放大）

- 用户澄清：不是整张下一场海报太小，是海报里吉祥物底层
  图占比太小——只放大这张底层图在海报里的比重、铺得更
  满，海报外框、队标、队名、VS、倒计时牌全部不动；iPad/
  电脑不动。
- 改法（theme.css，仅 [data-device="phone"]）：海报图
  .ag-poster-drift 的漂移缩放从基础档 1.03–1.11 抬到手机
  专用档 1.10–1.16（新 keyframes ag-poster-drift-phone），
  缩放锚点 50% 40% 对准画面带。第一版 1.18–1.26 实测把
  左侧机器人脸裁出框，已回退；1.16 峰值每边只裁约 7%，
  落在花/剑尖/耳缘等最外侧边角，脸和主体完整（审计手机
  截图核对：机器人脸、熊猫脸均完整在框内）。
- 静态站重构建：index.html + main-ncqw7dtm.css（JS 无变
  化，仍 main-fvheb5fe.js）；推送前 grep 确认无后台统计
  代码、含 ag-poster-drift-phone；gh-pages 头核对 =
  6367a62 无分叉。
- 推送结果：gh-pages 85c204d（两件），同步记录已追加
  （第 32 条）。线上验证：ag-matchday.cn 已切新版
  index.html（引用 main-ncqw7dtm.css）。

## 2026-12-30 后台统计：访客明细「最近」升级为「最近时间」（精确到分钟）

- 用户要求：访客明细把原来的「最近」（只有日期）与时间合并
  为一列「最近时间」，放在「IP 地址」列前面，显示北京时间
  「几月几号，几点几分」（如 12/30 21:57）；排版一起考虑。
  只改 Muse 空间版后台统计，不推送公开站。
- 桌面列序：国家、省份、城市、设备、系统、浏览器、最近时间、
  IP 地址、访问、请求。最近时间列 minmax(96px,1fr) 单行不
  换行；IP 列保持 minmax(104px,1.35fr)、换行不截断。手机窄屏
  合并行同步显示「最近时间 月/日 时:分」。
- 刷新口径（analyticsTaskMessage）：访客明细维度由 date 改为
  datetimeMinute（orderBy datetimeMinute_DESC），lastSeen 存
  该行 datetimeMinute 完整 ISO 时间，不截成日期。
- 服务端：lastSeen 校验 max(10)→max(40)；mergeVisitors 合并
  取最晚分钟、排序用完整时间字符串（旧纯日期行是新格式的
  前缀，字典序兼容）。前端 lastSeenLabel：含 "T" 的按北京
  时间显示月/日 时:分；只有日期的旧行只显示月/日，不编造
  时分。国家/设备筛选、清除筛选、近7天口径、200 条保留不变。

## 2026-12-30 后台统计：访客「最近时间」精度改版——只到小时（覆盖上一版按分钟口径）

- 用户拍板：只要具体到小时，不要分钟（按分钟拉数据太慢）。
  只改 Muse 空间版后台统计，不推送公开站。
- 刷新口径（analyticsTaskMessage）：访客明细时间维度由
  datetimeMinute 改为 datetimeHour（orderBy
  datetimeHour_DESC），lastSeen 存该行 datetimeHour 完整
  ISO 时间（小时整点，分钟秒为 00）。合并键
  （IP+设备+系统+浏览器）、求和、最近优先排序、机器人
  过滤、200 条保留全部不变。
- 前端 lastSeenLabel：含 "T" 的按北京时间只显示「月/日
  小时」（如 12/30 21时，formatToParts 取月/日/时，
  hourCycle h23）；存量带分钟的数据同样只取小时、舍去分钟；
  只有日期的旧行仍只显示月/日，不编造时间。手机窄屏合并行
  共用同一函数，同步只到小时。列序不变（最近时间仍在 IP
  前面），最近时间列宽微调为 minmax(88px,0.95fr)。国家/
  设备筛选与总数口径不动。顶部「数据截至」横幅仍是
  beijingLabel 精确到分钟（本次未要求改）。

## 2026-12-31 后台统计入口从本空间移除（dashboard 抽出为独立空间）

- 用户拍板：把私有后台统计 dashboard 从 AG Matchday 空间抽出，
  单独做成一个新空间；本空间去掉入口。公开站本来就没有统计，
  本次不动 `static/`、`scripts/build-static.mjs` 与 `dist-static/`。
- 本次改动（仅空间客户端）：
  - 删除 `client/src/AnalyticsPanel.tsx`（统计页 + 菜单按钮 +
    SpaceRoot 视图切换）。
  - `client/src/main.tsx` 改为直接渲染 `App`（与静态入口一致）。
  - `client/src/App.tsx` 删除 `analyticsButton` 注入槽位
    （App/TopMenu 的 prop 与菜单里的渲染点），菜单其余排版不变。
- 服务端暂留：`getSiteAnalytics`/`saveSiteAnalytics`/
  `refreshSiteAnalytics` 三个动作、`site_analytics` /
  `analytics_refresh_token` 两张表及已有快照数据、每小时/每日
  两个统计刷新定时任务（owner 为本空间）全部原样保留，供新
  空间抽取数据与刷新流程时接续；新空间接管后再由后续任务清理。

## 2026-12-31 大卡片播放按钮改三平台选择（仅空间/iPad 端，未推送公开站）

- 主人定：大卡片（下一场卡）比赛进行中时的播放按钮不再直跳
  KPL 官网直播间，点开先弹选择：哔哩哔哩 / 虎牙 / 抖音，访客
  选哪个就新开页去 KPL 官方在该平台的直播间。未开始只显示
  倒计时、已结束都不显示的规则不变；赛程行里的小播放牌不在
  本次范围，仍直跳官网 LiveBuild。
- 本次改动（仅空间客户端）：`client/src/App.tsx` 的 NextMatch
  播放按钮由 `<a>` 改为打开新组件 `LivePlatformChooser` 的
  按钮（外观、呼吸光圈、显隐条件 `liveNow && liveUrl` 全不变，
  liveUrl 只作开关）；弹窗沿用站内弹窗样式，三项各是新开页
  链接，点选后自动关弹窗。地址常量在 `client/src/kpl.ts` 的
  `LIVE_PLATFORM_LINKS`。**未动 `static/`、`scripts/`、
  `dist-static/`，未推送公开站，等主人确认。**
- 三个地址的核实记录（2026-12-31 逐一打开核实，不凭记忆）：
  - 哔哩哔哩 `https://live.bilibili.com/55`：打开为官方赛事
    直播间，主播「哔哩哔哩王者荣耀赛事」，页面是 KPL 赛事页
    （当时标题 2026KPL年总）。注意房号 6 是「哔哩哔哩英雄
    联盟赛事」，不要混。
  - 虎牙 `https://www.huya.com/kpl`：打开即「王者荣耀赛事」
    官方赛事直播间（房号 660002，1193.8 万关注），当时正预告
    当天 14:00 KPL 春季赛上海 EDG.M vs 常山 UUG。
  - 抖音 `https://www.douyin.com/user/MS4wLjABAAAAJlcKdauqGCW8o73qnQ57jsxU7T3SQaRAafRQvQzoqfA`：
    KPL 官方账号「KPL王者荣耀职业联赛」主页（蓝 V 认证、
    抖音号 45865776、粉丝约 609 万），经其视频页作者链接与
    官方短链 v.douyin.com/sFgHkeHhxCc 跳转双重核实。抖音网页
    直播间房号（live.douyin.com/<房号>）只在开播时从主页露
    出，核实时账号未开播、无从取得，故抖音项先用官方主页：
    比赛进行中时主页顶部即直播入口。若日后要换成直播间直达
    地址，须在比赛直播时段打开主页取得房号再替换，不要猜。

## 2026-12-31 PWA 推送提醒渠道（仅空间版，未推送公开站）

- 主人定：订阅提醒加 PWA 推送作为新渠道，与邮箱并行；访客把
  网站装成 PWA（手机/平板）并授权通知后可订阅，到点 Web Push
  推送；订阅弹窗里多一个「PWA 通知」开关，邮箱渠道不变；推送
  后端沿用现有 ECS 提醒服务扩展；不要人机验证、不要登录注册；
  先在 Muse 空间版做好给主人看，不直接推公开站。
- 前端（共享源码，本次只进空间构建）：`client/src/App.tsx`
  提醒弹窗（ReminderDialog）在邮箱表单/完成态下方加「PWA
  通知」开关区块（独立于邮箱阶段），开→授权通知+订阅+提交，
  关→取消这场推送；铃铛实心红改为任一渠道已订即亮，本机记
  录存 localStorage `ag-push-subs`。`client/src/reminders.ts`
  新增推送一组：支持检测（无 SW 注册时明确提示先装 PWA）、
  取 VAPID 公钥、PushManager 订阅、提交/取消；提交通道与邮箱
  同规：公开站直连 api.ag-matchday.cn，空间走 action 转发。
- 空间服务端 `server/src/actions.ts` 新增三个转发 action：
  `getPushConfig`（取 VAPID 公钥）、`subscribePushReminder`、
  `cancelPushReminder`，均转发 api.ag-matchday.cn 并带
  origin 头，与 subscribeReminder 同模式。
- 推送后端 `reminder-server/server.py` 扩展（代码已就绪，
  **尚未部署到 ECS**）：新增 `push_subscriptions`/
  `push_events` 表与 `GET /push/vapid-public-key`、
  `POST /push/subscribe`、`POST /push/cancel`；调度
  `tick_push` 与邮件同口径（实时赛程、10/30/60 分钟提前量、
  只发一次、晚醒补发、开赛 15 分钟后不发、失败重试 6 次、
  404/410 清端点）。无双重确认（端点只在访客自己浏览器里，
  授权通知即本人确认），按 IP 限频每小时 60 次。Web Push
  加密与 VAPID 签名保持零依赖手写（P-256/ECDSA/AES-128-GCM/
  HKDF），已与 Node crypto 参考实现逐字节校验（密文一致、
  JWT 验签通过、Node 可解出加密载荷）；`test_server.py`
  新增 7 项推送测试，全套 20 项通过。VAPID 密钥：环境变量
  优先，否则首次启动生成存 DB 旁 vapid.json（0600），私钥
  不出服务器、不进仓库。
- 静态站 SW 源码（`scripts/build-static.mjs` 的 sw 模板）已加
  `push` 展示通知 + `notificationclick` 打开站点；
  **dist-static 未重新生成、未推送公开站**。推送真正送达还差
  两步主人侧动作：① 把 reminder-server 新版部署到 ECS；
  ② 公开站发布带新 sw 的版本。在此之前：空间预览里没有
  Service Worker，点开关会提示先装 PWA（属预期）；已装 PWA
  里点开关则会走到旧版 ECS 接口拿到「推送未配置」类提示，
  不会假装已订。

### PWA 引导页介绍框（2026-12-31 追加，仅空间版）

- 主人定：PWA 引导页（「添加到主屏幕」页）在安装步骤框上方
  单独加一个介绍框，不把介绍塞进步骤里。文案按主人定稿话术
  润色（不改意、不缩水）：标题「什么是 PWA？」+ 一句总述
  （装到主屏幕一点就开、像小程序/App 一样顺手、不用输网址）
  + 四条编号好处（红圈序号，与步骤同款）：1 通知推送不怕
  错过；2 打开快能缓存、网络差也能看；3 不用下载安装、不占
  空间、不用商店审核；4 安卓苹果华为同一套全覆盖；末尾小
  提醒：苹果先添加到主屏幕才能收通知。实现在
  `client/src/App.tsx` 的 PwaGuide，介绍框与步骤卡是两个
  独立 section。随 PWA 推送一版进空间，未推公开站。

### PWA 推送文案改邮箱话术口径（2026-12-31 追加，仅空间版）

- 主人定：PWA 推送通知正文改成邮箱提醒的话术口径——
  「您订阅的比赛将于 HH:MM 正式开打，距离比赛还有 N 分钟，
  点击一起来观看直播吧。」（开打时间与分钟数自动填入）。
  只改 `reminder-server/server.py` 的 `build_push_payload`
  正文三分支：赛前 ≥2 分钟用完整句；赛前不足 2 分钟省分钟数；
  已开赛改「已于 HH:MM 开打，点击一起来观看直播吧。」。
  标题「比赛即将开始 | X vs Y」、赛程信息行、跳转与图标不变；
  邮件正文口径（正式开赛/距开赛还有）不动。自测全套 20 项
  通过，三分支实测输出正确。未重新生成 dist-static、未推送
  公开站；推送送达仍差服务器部署新版 + 公开站发新版两步
  （待主人点头）。

### 直播选择弹窗收尾一组（2026-12-31 追加，仅空间版）

- 邮件 HTML 里唯一的「查看赛程」按钮改「观看直播」（主人
  定；`reminder-server/server.py` build_email 按钮，链接仍指
  站点首页不变）；站内客户端本就没有「查看赛程」字样。
- 三选项点开优先唤起 App、失败回退网页（主人定）：
  `openLivePlatform`（App.tsx）先跳 appUrl scheme，页面切
  后台（visibilitychange）即取消回退；1.6 秒后页面还可见就
  新开网页版。scheme 格式均查证过：B 站
  `bilibili://live/55`（scheme 汇总记载的直播间新协议格式）、
  抖音 `snssdk1128://user/profile/{sec_uid}`（用户主页格式，
  sec_uid 取自已核实的网页主页地址）。虎牙例外：公开渠道
  只核实到 App 本体 scheme `yykiwi://`（只能开 App 首页、
  进不了直播间），无可核实的房间级格式；用它会把装了 App
  的访客搁在 App 首页且回退不再触发，故虎牙不设 appUrl、
  直接开网页版（网页直达 KPL 直播间）——已在 kpl.ts 注释与
  本条记录里写明，等主人如需再改。
- 虎牙翻案（2026-12-31 晚，主人真机实测）：虎牙网页版「打开
  APP观看」按钮背后的唤起格式被挖出——`yykiwi://homepage/
  index.html?banneraction=<urlencoded 的 diy-front.cdn.huya.com
  update.html，带 hyaction=live 与 channelid/subid/liveuid>`。
  关键编号是子频道号而非网页房号：先填 660002 实测能唤起
  App 但落到别的频道；改填「王者荣耀赛事」官方间子频道号
  1571877666 后，主人在装了虎牙 App 的手机上实测点开直接
  进官方直播间。故虎牙条目补上 appUrl（完整链接见 kpl.ts
  LIVE_PLATFORM_LINKS，逐字采用主人实测通过的那条），与
  B 站/抖音一致走 openLivePlatform：先试 scheme，约 1.6 秒
  没切走回退 `https://www.huya.com/kpl`。选择器样式、其他
  平台、其他元素未动。
- 弹窗顶部播放按钮改与大卡片原直播播放按钮同款（主人定）：
  `.ag-watch-live` 红渐变胶囊 + 呼吸光圈 + 同尺寸内边距与
  白色三角，不再是红色圆圈。
- 三选项图标换各平台官方图标（主人定，不自绘）：哔哩哔哩
  标准版粉色电视 App 图标；虎牙、抖音用 App Store 商店图标
  （iTunes lookup 取 artwork：虎牙 id871095743、抖音
  id1142110895，开发者提交的正式图标；B 站商店图标当时是
  跨年晚会临时版，故 B 站用标准版图标）。均已逐个看图核对，
  存 `client/src/assets/platform-{bilibili,huya,douyin}.webp`
  （160px），assets.mjs 的 USED 已加三项、.b64 已同步。
- 抖音项副文案去掉「开播时主页进直播间」（主人定），只留
  「KPL官方账号」。
- 弹窗标题改「选择您心怡的平台比赛直播」（主人原话用字
  「心怡」），原引导小字一行删去。
- 最终版弹窗截图（手机 + 桌面各一张）已截好，存在
  `~/workspace/your_files/live-chooser-final-mobile.png` 与
  `live-chooser-final-desktop.png`，由主聊天发给主人看；
  截图用的临时无条件渲染分支已删除、未进最终源码。
  未重新生成 dist-static、未推送公开站。

## 2026-12-31 一次性上线：公开站新版已发布 + WAF 放行 /push（ECS 换版待浏览器会话执行）

- 主人拍板「你全都开始做吧」：把只在空间版的东西一次性上线。
  本轮完成情况分三块，如实记录：
- ① 公开站已发布（gh-pages 7896262，同步记录第 33 条）：静态站
  重构建 index.html + main-wawpjbsd.js + main-jffxsz71.css +
  sw.js + 三个平台图标 b64（platform-bilibili/douyin/huya）。
  内容即此前空间版定稿：直播三选一弹窗（标题「选择您心怡的
  平台比赛直播」、官方图标、B站/抖音先唤起 App 回退网页、
  虎牙直接网页版）、提醒弹窗「PWA 通知」开关、PWA 介绍框
  （定稿话术 + 1. 2. 3. 编号）、新版 Service Worker
  （ag-matchday-v7，含 push 展示 + notificationclick）。
  线上验证：ag-matchday.cn 已切新版 index，线上 JS/CSS 的
  sha256 与本地构建逐字节一致，线上 sw.js 含 push 处理。
- ② Cloudflare WAF 已放行 /push：api 域名原有路径白名单规则
  （ruleset d1214ab1、rule 36902328「API host path allowlist」）
  只放行 /health、/reminders 等旧路径，/push/* 会被 CF 403。
  本轮经 Cloudflare 连接器把 /push/vapid-public-key、
  /push/subscribe、/push/cancel 三条加入白名单并回读确认；
  实测三条路径已穿过 CF 到达源站应用（旧版应用回 JSON 404，
  属预期）。这一步不做，ECS 换版后推送接口照样被拦。
- ③ ECS 换版未执行（环境限制，非未准备）：本构建环境明确
  禁止对外 SSH（连接尝试被运行时拦截，历次 ECS 部署都是主
  agent 经主人浏览器会话进阿里云/宝塔做的）。新版
  reminder-server/server.py 已就绪并全套 20 项自测通过，
  与现行部署完全兼容（env 驱动 PORT/DB_PATH，push 表
  CREATE TABLE IF NOT EXISTS 原地升级，health 新增
  push_configured 字段）；一键脚本 reminder-server/
  deploy-ecs.sh 已备好：先备份 /opt/ag-remind/app.py 与
  SQLite 库（带时间戳）→ 替换 app.py → 重启 ag-remind →
  验证 health（push_configured: true）与 /push/vapid-public-key
  → 复查 campus-sharkshare-whub.cn / whshark.cn 仍 200，
  失败打印回滚命令。待主 agent 在浏览器会话里把新版
  server.py 上传到 ECS /tmp/ag-server-new.py 并执行该脚本，
  推送渠道即全线打通；在此之前线上点「PWA 通知」开关会走到
  旧版接口回「未就绪」类提示，不会假装已订（前端既定行为）。

## 2026-12-31 上线后 bug 排查批（推送/直播弹窗/PWA 介绍/公开站）

主人要求全面检查刚上线这批并直接修，另加两件：相关比赛行加
提醒铃铛；手机 PWA 里「PWA 通知」开关点了一点反应都没有
（重点 bug）。结论与修复：

- 【重点 bug·已修】开关「没反应」的根源：浏览器不支持 Web
  Push 时开关被 disabled（点 disabled 按钮不触发任何事），
  只剩一行 12px 小灰字，主人实测以为坏了。华为/鸿蒙浏览器
  （ArkWeb）等环境在 PWA 里没有 PushManager，正是这一类。
  修法（client/src/reminders.ts + App.tsx ReminderDialog）：
  新增 pushSupportIssue() 逐项查（Service Worker /
  PushManager / Notification 缺哪个说哪个，给对得上设备的
  一句话与替代路径）；开关不再因不支持而 disabled，点了一
  定把原因红字摆到眼前；权限已被 denied 时先拦下给去系统
  设置改的指引；pushManager.subscribe 等可能永不返回的调
  用加超时兜底（无谷歌服务设备会挂死，超时后给明确说法，
  不再冻在忙碌态装没反应）；已有订阅若是旧 VAPID 公钥订的
  先退订再用当前公钥重订（服务器换密钥后旧订阅推不过去）。
  主人在手机上要做的：华为/鸿蒙浏览器装的 PWA 本身收不到
  网页推送（系统层不支持），需用 Chrome（安卓机）打开
  ag-matchday.cn 添加到主屏幕后开启，或先用邮箱提醒；曾在
  系统里拒过通知的，要去系统设置给该应用/浏览器打开通知。
- 【已修】提醒服务器 sending 卡死：发送途中进程重启/被杀
  （部署换版最常见），被认领的行永远卡 sending、调度只捞
  pending，提醒静默丢失。tick()/tick_push() 入口一律把
  sending 退回 pending 重发（调度单线程串行，入口的
  sending 只可能是上个进程残局）；新增 2 条回归测试，全套
  22 项通过。reminder-server/server.py 待随下次部署上 ECS
  （deploy-ecs.sh 现成）；线上现版无此问题数据（刚换版时
  无在途发送）但下次重启前应换上。
- 【已修】直播弹窗回退被弹窗拦截：唤起 App 失败后 1.6 秒
  的 window.open 在 iOS Safari 等浏览器会被弹窗拦截返回
  null，访客卡住。改为不用 noopener 打开以便判断返回值
  （打开后手动断 opener），被拦时改本页跳转网页版直播间
  兜底。
- 【新增】相关比赛行提醒铃铛：MatchRow 未开始分支右侧排
  一列——铃铛在上、「还有X天」牌在下、gap-2.5 留间距
  （主人定：右上角但别和原有标签挤；绝对定位贴角在窄行
  会压到右侧牌，故排成一列）。铃铛订的联赛行由 App 按开
  赛时刻 + 对手从 leagueMatches 对回（带真 matchId，与赛
  程安排里的铃铛状态互通），对不上不挂。点开同一个订阅
  弹窗（邮箱 + PWA 通知）。
- 【实测通过·未改】ECS 接口全流程：health push_configured
  为 true；用真实 P-256 订阅对线上 POST /push/subscribe
  （新订 ok、重复订 already_subscribed=true）→ /push/cancel
  删除成功；坏 Origin 回 403；OPTIONS 预检放行
  ag-matchday.cn。注意沙箱脚本 UA 会被 Cloudflare 1010
  拦，要用浏览器 UA 测。公开站：线上 index/sw 与本地
  dist-static 一致（差异仅 CF 注入脚本），线上 JS 含三选
  一/PWA 通知/介绍框全部新文案。提醒服务器自测 20→22 项
  全过。dist-static 已用修复后源码重构建（main-26yeg3x1.js），
  待随本批发布公开站；ECS 的 server.py 同批待部署。

## 2026-12-31 bug 修复批发布 + PWA 介绍框浏览器推荐（已上线）

- bug 修复批已发布（gh-pages 7432fde，同步记录第 34 条）：index.html +
  main-26yeg3x1.js + main-4en9km7s.css，即 PWA 开关必有反馈、直播
  回退兜底、相关比赛右上角铃铛三项。线上验证：ag-matchday.cn
  index 已切新版，线上 JS/CSS sha256 与本地 dist-static 逐字节
  一致（JS e98c2e55…、CSS ef57e35d…）。
- 追加一条：PWA 说明页介绍框内、原「小提醒」下方新增一行——
  「想收通知推送，推荐用 Chrome、Safari 或三星浏览器打开本站
  再添加到主屏幕。」主人明确：只写推荐浏览器，不点名任何用
  不了的浏览器（原稿里的华为句已删）。随 dist-static 重构建
  发布（gh-pages ad6fb99，同步记录第 35 条）：index.html +
  main-bcthd06g.js（CSS 未变未重推）。线上验证：index 已切
  main-bcthd06g.js，线上 JS sha256 742a240b… 与本地逐字节一致，
  新文案在线上 JS 中可检出、无点名句。
- reminder-server 的 sending 卡死恢复版 server.py 按主人安排
  另走浏览器部署 ECS，不在本批内。

## 2026-12-31 相关比赛铃铛与「还有X天」牌间距拉开（已上线）

- 主人看截图指出：相关比赛条目右上角铃铛提醒按钮和它下面的
  「还有X天」牌上下离得太近、显得挤。改法只动间距：MatchRow
  右上一列（铃铛在上、牌在下）的 gap 从 gap-2.5 拉到 gap-5
  （10px→20px），铃铛往上、牌往下各留够空隙；铃铛与牌的
  位置、大小、样式一律不动。
- 已发布公开站（gh-pages 6bcdf47，同步记录第 36 条）：
  index.html + main-15h51pjj.js（CSS 未变未重推）。线上验证：
  ag-matchday.cn 已切 main-15h51pjj.js，线上 JS sha256
  6c41ce6c… 与本地 dist-static 逐字节一致。空间版随同源码
  同步生效。

## 2026-12-31 「还有X天」改「X天」+ 牌/铃铛位置定版 + 苹果推送提示分流（已上线）

- 文案：daysUntilLabel 改为直接返回「X 天」（去掉「还有」），
  牌的大小、颜色、样式不动（format.ts）。
- 位置（主人三轮看图定版，三端一致）：铃铛不再排在牌上方一
  列，改为绝对定位钉在条目（li）右上角角落（right-1.5/top-1.5，
  sm:right-2/top-2）；「X天」牌落在整行竖直居中，并靠容器
  pr-7 / sm:pr-11 往左让出明显一档、不贴最右边。两者彻底分
  开，不靠加大上下间距（上一版 gap-5 方案作废）。
- 苹果推送提示分流：pushSupportIssue() 新增 isIosDevice() /
  isStandaloneMode() 判断——iOS/iPadOS 且未以独立模式打开时
  先于其他分项返回「请先把本站添加到主屏幕，再从桌面图标打
  开，就能开启通知」，不再让苹果用户落到「华为/鸿蒙/换
  Chrome」那句；其他设备维持原分项提示。起因：主人 iPad
  Safari 标签页里点开关看到华为文案，与苹果实际机制不符
  （iOS Safari 标签页本就不给 PushManager，须添加到主屏幕
  后从图标打开）。
- 发布三步（gh-pages 同步记录第 37/38/39 条）：ce21d65（文
  案+居中偏左第一版）、4f5d048（铃铛钉角落）、a481a68（牌再
  左移 + 苹果提示分流，index.html + main-j1wfx0x9.js +
  main-3v48qj8f.css）。线上验证：ag-matchday.cn 已切
  main-j1wfx0x9.js，线上 JS sha256 e22322ce… 与本地逐字节一
  致，新苹果提示文案在线上 JS 中可检出。
- 追加两件（同步记录第 40/41 条）：14add2c——「X天」牌先改
  回自适应小牌（px-3 py-1.5 text-xs）+ 页脚第三行小字「当
  前网站平板适配效果最佳」（text-xs、dim 色，与数据来源行
  同规格，非横幅）；a7f6791——主人看图反馈小牌又太小，牌改
  中间档固定尺寸（手机 74×28、平板/电脑 82×30，居中位置不
  动），另恢复手机版意见反馈悬浮按钮（去掉 FeedbackButton
  里 phone 端 return null，平板/电脑原本就有、不动）。线
  上验证：ag-matchday.cn 已切 main-zrjj79kf.js，线上 JS
  sha256 cad46fba… 与本地逐字节一致，页脚小字在线上 JS 中
  可检出。

### 首页海报液态玻璃 + 发布（2026-12-31 晚，主人追加）
主人要求把当前版本（含每日赛果/赛程安排播放按钮三选一）直接发布到
ag-matchday.cn，并追加：首页最上面「比赛日程」海报横幅加苹果液态
玻璃感，照订阅面板主人认可的加强版做法（半透明、边缘高光折射、
通透光泽，要明显）；随后主人确认颜色方向：玻璃带 AG 红色调，融进
海报本身的红色氛围，不是无色透明白玻璃。实现：海报区新增唯一覆盖
层 `.ag-banner-glass`（对角红粉光扫、顶部光穹、底部沉光、四边折射
高光 rim、backdrop saturate/brightness），图片、文字、尺寸、位置
全不动。发布走 GitHub 快照推送到 sharkie-heng/AG-Matchdays 的
gh-pages（同步记录在 dist-static.muse-github-snapshot-sync.json），
推后回读线上 JS/CSS 的 sha256 与本地构建比对一致才算上线。

### 进站欢迎弹窗 + 「更新公告」（2026-12-31 晚，主人追加并定稿）
访客进站弹欢迎弹窗，标题「欢迎来到鲨银小屋」，介绍句：「这
里是鲨银小屋：KPL赛程、赛果、积分榜、观赛，一站看全。」功
能条目（主人定稿）：1) 实时赛程赛果——官方数据同步更新，比
分实时刷新；2) 直播三选一——点播放按钮，哔哩哔哩、虎牙、抖
音任选其一；3) 开赛提醒——邮箱与通知双通道，可选提前 10 /
30 / 60 分钟；4) 实时积分榜——按每场赛果即时重算，三组排名
一目了然；5) 装到主屏幕——手机、平板添加到主屏幕，像 App
一样打开（电脑端直接浏览即可）；6) 意见反馈——右下角红色信
封，建议直达站长。
标题标准（主人定）：大字号视觉主标题，AG 红金渐变字色 + 液
态玻璃高光（.ag-glass-title），不用纯白；以后「更新公告」
弹窗标题同标准。入场动效（主人追加）：KPL 电竞风登场——遮
罩淡入、卡片回弹弹入带红色光晕、一道光斜扫过卡面、微粒上
浮、条目依次入场（theme.css ag-welcome-*，纯 CSS 不到一
秒，减动效系统设置下关闭）；关掉不做退场动画，干脆消失。
样式：深色玻璃 + AG 红点缀，与站内其他弹窗/订阅弹窗统一。
欢迎弹窗机制（主人最终定稿的最简规则）：只有两个选择——
「关闭」只关这一次、什么都不记，下次进站还会弹（X 与点遮
罩同此）；「不再提示」写永久标记（localStorage
ag-matchday-welcome-dismissed），以后都不弹。不做按版本区
分。
公告功能定名「更新公告」，是与欢迎弹窗分开的独立弹窗：
顶部菜单右上角（深色模式切换左边）常驻「更新公告」入口按
钮，随时手动点开，不受已停标记影响。公告规则（主人定，
别和欢迎弹窗搞混）：标题「更新公告」（红金大字号同标
准），只留「不再提示」一个选项；每条新公告一个 ID，发布
时进站强制先弹（不管旧公告关没关过），点「不再提示」把该
条 ID 记进 localStorage（ag-matchday-announce-dismissed）
这条不再弹，X / 点遮罩只关这一次、下次还会弹；公告关掉后
欢迎弹窗再接上。首条公告（ID 2026-12-31）内容是主人先前
给「最近更新」定过的三条功能更新。公告内容更新不自动：
有新公告先备好，等主人说发才发。三端同一套源码（面板版
与静态站共用 App.tsx），随版发布。

### 进站弹窗顺序对调：欢迎优先（2026-12-31 晚，主人追加）
主人定：进站先弹欢迎弹窗「欢迎来到鲨银小屋」，欢迎弹窗关掉
（「关闭」或「不再提示」都一样）之后才接「更新公告」（有没停
过的新公告时）；欢迎已被永久关掉时进站直接弹公告。实现只改
App.tsx 的先后状态机（announcePending 取代 welcomePending），
两个弹窗的文案、样式、入场动画、「不再提示」标记、右上角
「更新公告」常驻按钮全部不变。已发布公开站（gh-pages
4f0e786，同步记录第 45 条：index.html + main-74qc7aj9.js）；
线上验证：ag-matchday.cn 已切 main-74qc7aj9.js，线上 JS
sha256 6ab23a8d… 与本地逐字节一致（index.html 差异仅
Cloudflare 注入的挑战脚本）。

### 弹窗顺序对调 + 滚轮自选提前量 + 公告按钮图标化 + 平板句移入公告（2026-12-31 晚，主人连环追加）
- 进站顺序对调：欢迎弹窗优先，关掉后才接「更新公告」（详见上一节）。
- 右上角「更新公告」入口按钮改为只放喇叭图标、不显示文字
  （三端一致，主人更正）；弹窗标题「更新公告」保留。
- 页脚「当前网站平板适配效果最佳」整行删除，页脚恢复两行；
  该句移入「更新公告」弹窗作第 4 条「适配说明」，并与主人补
  的一句放同一条：「当前网站平板适配效果最佳。后续将持续优
  化手机端与电脑端的适配效果。」公告 ID 不变（不重新强弹）。
- 开赛提醒提前量改时钟式滚轮（主人定，替代打字输入）：订
  阅弹窗内上方保留 10/30/60 快捷档，下方双列滚轮——左列小
  时 0–24、右列分钟 0–59，scroll-snap 吸附、中间行高亮带、
  上下渐隐（theme.css .ag-wheel）；24 时封顶（分钟锁 0），
  0 分钟有「至少提前 1 分钟」校验，邮箱提交与 PWA 开关都拦。
  邮箱与 PWA 共用滚轮值。欢迎弹窗旧文案「可选提前 10 / 30 /
  60 分钟」已改「提前多久滚轮自选」。
- 全链路任意分钟数：client LeadMinutes 改 number（1–1440）；
  Muse 服务端两个转发 action 的 zod 由三档 union 改
  int 1–1440；ECS 提醒服务 server.py 新增 normalize_lead()
  （1–1440 原样、越界/非法回落 30），五处 (10,30,60) 白名单
  全换（邮件订阅、推送订阅、两处调度、旧数据迁移）。自测
  22→26 项全过（新增 normalize 范围、自定义 45/75 邮件调度、
  邮件订阅存 45 且确认信写「开赛前 45 分钟」、推送订阅存
  45/越界回落 30）；另本地实跑新版 server.py：POST
  /push/subscribe lead=45 → 返回 45、库里存 45（已 cancel
  清理）。
- 前端已发布公开站（gh-pages 384167a，同步记录第 46 条：
  index.html + main-1jyj2dv4.js + main-f4dxy5wv.css）；线上
  JS/CSS sha256 与本地逐字节一致（JS 1b216267…、CSS
  2a9b17b7…）。
- ⚠️ ECS 提醒服务新版尚未部署：线上实测 POST /push/subscribe
  lead=45 仍被旧版压回 30（探针订阅已 cancel 清理）。本构建
  环境禁对外 SSH（历次惯例），需主 agent 经主人浏览器会话
  （阿里云/宝塔）把新版 reminder-server/server.py 传到 ECS
  /tmp/ag-server-new.py 并执行 reminder-server/deploy-ecs.sh
  （自动备份+换版+重启+health 验证）。部署前公开站滚轮选
  非三档时间会被旧服务端压回 30 分钟；部署后全链路生效。

### 2026-12-31 晚 手机端专项批 + 喇叭钮放大（同步记录 #50，gh-pages 0e55ddb，已核对线上哈希一致）

- 顶部菜单手机端排松（手机端专聊定）：手机端导航由一行硬挤改为两行整齐排布——
  导航容器 flex-wrap + gap 6px + 圆角 26px + 内边距 8px，每项 flex-basis 约
  31%、上下内边距 12px、字号 14px：第一行 首页/每日赛果/赛程安排，第二行
  积分榜/鲨银小屋 + 喇叭与深浅切换图标（各占一格，点按区不小于旁边文字项）；
  sm 起恢复原单行胶囊导航逐字不变，平板/电脑不动。探针手机截图核对：两行
  整齐、文字不贴不截、图标不挤小（菜单截图 /tmp/phone-menu.png，审计目录
  observe-020/act-009 一带）。
- 更新公告喇叭钮放大（三端一致，主人截图反馈太小）：钮尺寸与旁边深浅切换
  完全同规格——h-9 w-9（sm 起 h-10 w-10）、图标 18px（原 p-2 + 16px）。
- 相关比赛手机端截断修复（手机端专聊定，硬边界：不碰右侧「X天」牌的大小/
  位置/样式，队名与口号只能在左侧自己空间内解决，与 X天 牌留足空隙）：
  ①队名：手机分支由 truncate 改 whitespace-nowrap、字号 15px——探针核对
  「武汉eStarPro」「上海RNG.M」完整显示无省略（长沙TES.A 等同样完整）；
  ②口号牌：SloganTag 加 phone 变体——手机端 max-w-full、允许在牌内整齐
  换行、字号 12px、行高 1.25，不再省略号截断（探针核对 AG 口号两行完整
  读完）；③口号/信息行手机端加 pr-3 + 行距放宽，口号牌与 X天 牌之间留
  约 20px 以上清晰空隙，铃铛与天数牌右上角布局原样。平板/电脑分支逐字
  不变（SloganTag 非 phone 变体与原类名一致）。
- 每日赛果状态牌手机端小幅右移（手机端专聊定）：theme.css 新增
  `.ag-page[data-device="phone"] .ag-status-pill { --tw-translate-x:
  -0.625rem }`——状态牌（直播播放钮/未开始时钟牌/已结束牌共用）原本为让
  开铃铛左移 1rem，手机端收至 0.625rem、整体右移约 6px，不贴卡片边；
  比分、队名、标签位置不变，平板/电脑不改。探针手机截图核对位置。
- 本批静态产物 main-knqfvwm7.js（sha256 1de2247d…）/ main-kkgwb4b0.css
  （sha256 cf43cbb8…），线上同名文件哈希一致。

### 2026-12-31 晚 喇叭等大 + 手机端专项批二 + 已订阅状态（同步记录第 51 条，gh-pages eeba017，已核对线上哈希一致）

- 喇叭图标视觉等大（三端一致，主人看上线截图再报）：根因是喇叭图形在
  24 viewBox 里只占约 15×14、太阳占满约 20×20，同样 18px 盒子视觉小
  一圈。喇叭 SVG viewBox 裁到图形本身（1.4 3.4 18.4 17.2）、描边
  2.1→1.9，图形渲染约 14.9×14.7px，与太阳约 15px、月亮约 13.5px
  同量级；按钮与深浅钮逐字同规格（手机 32px、sm 起 40px）。
- 手机端欢迎弹窗再收一档（只欢迎弹窗，.ag-welcome-dialog 作用域，
  公告弹窗不跟）：卡宽 336→288、圆角 24→20、内边距 20/18/22→
  16/14/18、主标题 29→24、房型徽章 48→40（图标 24→20）、介绍
  14→12.5、条目标题 15→13、描述 14→12.5、序号徽章 24→20、底部
  按钮上下距 12→9、字号 15→13.5。探针实测卡宽 288px（占屏 74%，
  上一版 86%）。平板/电脑不动，顺序/文案/机制/动画不变。
- 手机端顶部菜单改回一行（主人更正，两行版作废）：容器单行胶囊
  nowrap、gap 2px、内边距 6px；文字项 flex-1 均分、字号 12px、
  左右内边距 2px、上下 8px；喇叭/深浅图标钮手机端 32px。探针实
  测一行放下五项+两钮、文字完整不截断。平板/电脑不动。
- 手机端每日赛果状态牌再右移：theme.css phone 档 translate-x
  -0.625rem→-0.125rem（再右移 8px，上次 6px），累计右移 14px；
  探针截图核对不贴边、不压标签。
- 手机端口号标签一行完整（换行版作废）：SloganTag phone 分支改
  nowrap、字号 12→11px、按内容自适应加宽，不截断不省略不换行；
  最长口号 10 字实测一行放下。
- 手机端「X天」牌只改位置（主人改口）：容器 pr-7→pr-0，牌右缘与
  已打完行「完胜」牌右缘对齐；大小/样式/文字/颜色未动，平板/电
  脑仍 pr-11。口号与它之间仍有列间 12px 空隙。
- 手机端「完胜」牌大小看齐「X天」牌：phone 档 84×28 改 74×28、
  字号 12px（resultChipClass），位置/文案/对手队色规则不变，
  X天牌本身不变；平板/电脑仍 sideChipClass 原规格。
- 手机端相关比赛标签排布统一：phone 档在口号后加整行宽零高换行
  点，标签组（主场/第一轮/成都）强制另起一行；同时去掉该行
  pr-3、gap-x-2→1.5（实测三标签一行需约 149px、原可用仅约
  132px），所有行与已打完行同为两行结构：时间+口号一行、三标
  签一行，顺序/间距/对齐/大小一致。探针实测 TTG/eStar/RNG.M/
  TES.A 四行全统一，行高 174→150、147→123。
- 订阅弹窗「已订阅」状态（主人新要求）：以服务端记录为准——
  提醒服务器新增 POST /reminders/status（邮箱+比赛，返回
  subscribed/pending_confirmation/lead_minutes）、POST
  /push/status（endpoint+比赛）、POST /reminders/cancel-by-email
  （弹窗内取消入口，弹窗没有邮件里的退订 token；订阅要邮箱确
  认才生效，取消仅停发这一场）；空间新增 getReminderStatus /
  cancelReminder / getPushReminderStatus 三个转发 action；弹窗
  打开时用记住的邮箱/本机端点核对，服务端有订阅直接进已订
  阅视图（带服务端提前量/待确认态）、服务端明确没有则清本
  机旧记录，接口不通回落本机记录；邮箱输入失焦时也核对；
  已订阅视图新增「取消订阅」（服务端取消+清本机）。服务端
  30 项自测全过（含新增 4 项），本地 HTTP 端到端实测 status/
  cancel/push-status/来源拦截全对。
  ⚠️ ECS 提醒服务器仍需部署新版 server.py 后 status 接口才
  在线上生效（与 normalize_lead 那次部署同一件事，走 deploy-
  ecs.sh）；部署前弹窗核对自动回落本机记录，行为与旧版一致。
- 本批静态产物 main-cqp0xq03.js（sha256 b49fc21a…）/
  main-mxp20j9p.css（sha256 8696370f…），线上同名文件哈希一致。

### 2026-12-31 晚 手机端下一场海报底部上收（同步记录第 52 条，gh-pages f5592a6，已核对线上哈希一致）

- 主人定：手机端下一场海报下方日期+倒计时太占地方、显得吉祥物背景小。
  只动 phone 档：海报下内边距 pb-8→pb-5（下边缘上收）；日期胶囊字号
  16→13px、内边距 px-4 py-1.5→px-3 py-1、上方间距 mt-9→mt-5；倒计时
  牌宽 90%/max-360→82%/max-308、与日期间距 mt-8→mt-4、牌底 pb-4→pb-3，
  牌内数字/冒号/单位格/小字在 theme.css 的 [data-device="phone"] 作用
  域同步收一档（数字 clamp 22–30px、圆角 20→16）。省出的空间让吉祥物
  底层图相对更铺满；吉祥物图本身、队标、队名、VS 的大小位置未动，
  iPad/电脑分支逐字保持原值。探针手机截图核对：吉祥物脸与主体完整、
  无裁切、无重叠（audits/2026-12-31T12-22-09Z-802950736/poster-phone-crop.png）。
- 本批静态产物 main-5ym52az0.js（sha256 b0952dfa…）/ main-9fke6324.css
  （sha256 a1e14acf…），线上同名文件哈希一致，index.html 仅多
  Cloudflare 注入脚本、正文一致。

### 2026-12-31 晚 虎牙按钮改 App 直达（同步记录第 53 条，gh-pages 24ceed6，已核对线上哈希一致）

- 主人定：直播平台选择器里的虎牙按钮改成与 B 站/抖音一样
  「先唤起 App 直达直播间、失败回退网页版」，替换原来直接
  开网页的做法。kpl.ts 虎牙条目补 appUrl（主人手机真机实
  测通过的 yykiwi 完整链接，子频道 1571877666，见上文「虎牙
  翻案」条），openLivePlatform 通用逻辑未动：先试 scheme，
  约 1.6 秒没切走回退 `https://www.huya.com/kpl`。选择器
  样式、其他平台、其他元素均未动；App.tsx 里 openLivePlatform
  的过时注释（称虎牙无 scheme）同步更新。
- 推送前核对：gh-pages 头 = f5592a6，与同步记录一致，无
  分叉；新 JS 路径远程不存在。本批静态产物
  main-wxr90mhw.js（sha256 29e46eb4…），CSS 未变（仍
  main-9fke6324.css）；线上 index.html 已引新 JS、线上 JS
  哈希与本地一致且含 yykiwi 直达链接。

### 2026-12-31 晚 邮箱「已订阅」核对修复 + 手机端 VS 与队标同高（同步记录第 54 条，gh-pages b3046be，已核对线上哈希一致）

- 邮箱核对假阴性反噬修复（诊断 inspection 9f5d62f1，主人手机
  实测：点完确认订阅再打开仍停在订阅表单）：打开弹窗的自动
  核对拿到 subscribed:false 时不再 forgetSubscription 删本机
  记录——本机记录与待确认/已订阅显示原样保留，只在弹窗里摆
  一行可见原因「没查到 X 在这场比赛的订阅记录」；核对失败
  （接口不通）显示「暂时没核对到服务器记录，先按本机记录
  显示」/失焦核对失败显示「核对没成功，请稍后再试」。清除
  本机记录只剩两个入口：用户亲手输入的邮箱失焦核对再次明
  确阴性且与本机记录邮箱一致时、或用户实际退订
  （cancelEmail 原路径未动）。
- 状态口径（主人订正）：待确认与已确认是两个分开的状态，
  不合并包装——核对/失焦查到订阅后按 pendingConfirmation
  分开进「请确认邮箱」(confirmation) 与「已订阅」(done)
  两套现有文案。
- 邮箱身份路径：无本机记录时渠道选择页邮箱卡副文案改为
  「填入订阅时用的邮箱即可核对已订阅状态」，邮箱表单输入
  框下加同义提示（移开输入框自动核对）；失焦核对改为只认
  邮箱格式、格式对就触发（去掉与本机邮箱相同就跳过的旧判
  断，保证主路径可靠触发）。订阅成功后除 localStorage 外
  再写同站 cookie 备份（ag_reminder_email / ag_reminder_subs，
  一年期、SameSite=Lax），读取时 localStorage 优先、cookie
  兜底回填，清缓存/换上下文不再轻易丢邮箱身份。邮箱
  trim+小写、match_key/match_id 双路匹配口径未动；PWA 渠
  道行为逐字未动；ECS 状态语义与双重确认流程未动。
- 探针实测（390px 手机）：弹窗渠道页邮箱卡新提示在位；表
  单填测试邮箱失焦后核对真实触发，沙箱内转发不通时原因行
  「核对没成功，请稍后再试」正确显示（线上浏览器直连接口，
  不走转发）。
- 手机端下一场海报 VS 位置（主人更正标准，覆盖「队标与队
  名之间空当」旧位）：VS 要在两个队标正中间、竖直中心与
  队标中心同高，大小保持缩小档不变。实现：phone 档隐藏海
  报正中的 .ag-vs-layer，改在两列网格内渲染
  .ag-vs-layer-phone（left 50%、top 42px = 队标 84px 的
  半高、translate 自身居中），水平为两队标中心连线中点。
  探针手机截图核对：VS 正落在 JDG/AG 两队标之间、与队标
  同高，不遮队标、不压队名牌（北京JDG/成都AG超玩会完整
  露出）。iPad/电脑 VS 逐字未动。
- 本批静态产物 main-4ttbkzd5.js（sha256 2e81ed34…）/
  main-43h55g1d.css（sha256 b4f5ea98…），线上同名文件哈希
  与本地逐字节一致，线上 index.html 已引新 JS。

## 2026-12-31 抖音按钮换今日直播间直达地址（主人定，仅今天）

- 主人从抖音 App 分享链接解析出 2026-12-31（W1D2，全天三场
  共用一间）直播间号 7725340898334198569，已实测
  `https://live.douyin.com/7725340898334198569` 返回 200。
- `client/src/kpl.ts` LIVE_PLATFORM_LINKS 抖音项 url 由官方
  账号主页改为该直达地址；appUrl（snssdk1128 用户主页
  scheme，先唤起 App、失败回退网页）逐字未动，B 站/虎牙
  两项未动。主人明确：只改今天的，每日换号方案以后再说，
  本次不做任何自动换号机制。

## 2026-12-31 晚 手机端队标下红底根除 + 抖音短链修正（手机端专聊）

- 队标下红底（主人报「又来了」，且有的手机异常、有的正常）：
  根因是 TeamSide 里垫在队标牌后的队色光晕圆盘——112px 的
  primary 色圆盘（55% 不透明）比手机队标（84px）每边多出
  14px，下方探出的一截全靠 blur-2xl（filter: blur(40px)）
  模糊成柔光；部分手机浏览器/WebView 对 blur 的实现弱化、
  丢弃或低分辨率栅格化时，探出的一截就成了硬红底，队标浮
  动（bob 上移 8px、圆盘不动）时更明显。这正是分设备差异
  的来源。另一 compounding 因素：队标牌的奶油晕染底全由
  color-mix() 拼，不支持的浏览器整条丢弃、牌子透明，红盘
  与海报红色透过队标透明区泛出，下边最显。
  修法（只落手机端下一场海报）：① TeamSide 在 phone 档不
  渲染光晕圆盘（平板/电脑逐字保留）；② theme.css 给
  [data-device="phone"] .ag-poster .ag-logo-plate 垫
  #fff6ee 实底兜底（!important 压过内联 shorthand 的
  background-color 位；支持 color-mix 的手机上内联实色渐变
  盖在上面、画面不变）。队标官方图案自带的红圈、牌子的红
  色相框、订阅弹窗邮箱渠道的红色、AG 红标题/标签等其它红
  色一律未动。
- 抖音按钮再修正（主人实测，覆盖上一节）：上一版的网页
  目标（live.douyin.com 房号地址）不是网页房号、点开不是
  官方直播间；且先试的主页方向 appUrl 唤起打开空主页、唤
  起成功又挡住网页回退。改法：抖音项 url 改为今晚官方分
  享短链 https://v.douyin.com/5Dxw9_Vg2oY/（主人已验证解
  析到今晚直播间的 webcast reflow 播放页，手机上唤起抖音
  App 直达直播间），并去掉 appUrl——短链为唯一目标，不再
  单独试主页唤起。B 站/虎牙逐字未动。发布后核对线上 JS
  含 v.douyin.com/5Dxw9_Vg2oY 且不含旧房号地址。
- 发布记录：静态产物 main-x2y9qv76.js（sha256 31926a52…）/
  main-tvnramxd.css（sha256 aa126fcb…）+ index.html 推
  gh-pages（8d61843，同步记录第 54 条）。线上核对：
  ag-matchday.cn 首页已引新 JS/CSS，两文件 sha256 与本地
  逐字节一致；线上 JS 含 v.douyin.com/5Dxw9_Vg2oY、不含
  旧房号地址；线上 CSS 含手机海报队标牌兜底规则。探针
  390px 手机实看（audits/2026-12-31T13-27-07Z-798422759/
  poster-phone-crop.png）：两队标牌干净奶油底、红圈红边
  在位，牌子下方是深色海报底、无红块；「下一场」红牌、
  红色口号、右下角红色信封、订阅弹窗邮箱提醒的红色信封
  图标与粉红卡片均在位。圆盘移除是 phone 分支无条件不
  渲染、与屏宽无关，窄屏同此分支（探针宽度固定 390，未
  单独出窄屏图）。iPad/电脑圆盘与牌底逐字未动，审计桌面
  截图中队标红色光晕仍在。

## 2026-12-31 晚 抖音按钮补「优先打开 App」（主人实测追加）

- 背景：上一节把抖音改成只点短链后，主人实测网页端没问题、
  能进直播间播放页，但没有优先拉起抖音 App。要求与 B 站、
  虎牙完全一致：先试唤起 App 直达今晚直播间，约 1.6 秒没
  切走再回退网页版。只改抖音一项，B 站/虎牙/其他元素不动。
- 唤起方式查证（2026-12-31 浏览器检索，多源一致）：
  抖音直播间 scheme 为 `snssdk1128://live?room_id={真实
  房号}`（可带 user_id/u_code/from/refer 等参数，room_id
  为核心）。来源：GitHub Oct1a/TikTok-Scheme 的抖音
  Schema 表（https://github.com/Oct1a/TikTok-Scheme）记
  `snssdk1128://live?room_id=&user_id=&u_code=&from=
  webview&refer=web` 为「直播间」；joylyboy/douyin-live-
  monitor（https://github.com/joylyboy/douyin-live-monitor）
  实测用 `snssdk1128://live?room_id=...` 唤起抖音进对应
  直播间，并强调 room_id 是 19 位真实房号、每场轮换，与
  live.douyin.com 路径里的 12 位 web_rid 不是一个号。
- 落地：kpl.ts 抖音项新增 appUrl =
  `snssdk1128://live?room_id=7725340898334198569&refer=web`
  （房号来自主人今晚分享短链 https://v.douyin.com/
  5Dxw9_Vg2oY/ 的解析目标 https://webcast.amemv.com/
  douyin/webcast/reflow/7725340898334198569，今晚 W1D2
  直播间）；url 保持短链不变作网页回退。唤起/回退走既有
  openLivePlatform（先试 scheme、页面被切走取消回退、
  1.6 秒没切走开网页版），与 B 站/虎牙同一套逻辑。与上
  一版弃用的账号主页方向 scheme 区分：那是主页方向、开
  空主页且挡回退；本次是直播间方向 live 路由。

## 2026-12-31 晚 手机端海报 VS 的 S 右下补完整 + 唤起回退 2.1 秒（同步记录第 55 条，gh-pages 295fdc3，已核对线上哈希一致）

- 手机端 VS 的 S 右下缺角（主人报，与电脑端同一毛病）：斜体
  粗 S 右下墨迹探出元素盒右界，background-clip:text 渐变盖
  不到盒外那截。照电脑端修法给 phone 档 .ag-vs-big 加
  padding-inline: 0.18em 撑大渐变画布；左右等宽且
  .ag-vs-layer-phone 以 translate(-50%,-50%) 按整盒居中，
  VS 字号（clamp(40px,11.5vw,46px)）与位置（两队标正中、
  与队标中心同高）都不变。只动 phone 档，平板/电脑逐字未
  动。探针 390px 关弹窗实看 + 局部放大图核对（audits/
  2026-12-31T13-43-39Z-354345780/poster-vs-phone-crop.png）：
  S 右下渐变填满、轮廓完整，VS 仍在两队标之间同高居中。
- 直播唤起回退等待 1.6 秒 → 2.1 秒（主人定，先说 2.5 后改
  2.1，按 2.1 执行）：openLivePlatform 三家共用同一定时器，
  一处改 2100 即统一生效。解决 OPPO 等慢唤醒机型系统确认
  弹窗/后台冻结使唤起慢半拍、1.6 秒误判失败多开网页版。
  唤起地址与回退目标逐字未动。
- 顺带落地：上一版抖音 App 唤起（snssdk1128://live?
  room_id=7725340898334198569 + 短链回退）此前只在本地产物、
  线上仍是旧 JS（main-x2y9qv76.js 无该 scheme），本批随版
  发布后线上已含。
- 发布记录：静态产物 main-1z9c3rs4.js（sha256 ff609d35…）/
  main-xaqm4knm.css（sha256 8d48e224…）+ index.html 推
  gh-pages（295fdc3，同步记录第 55 条）。线上核对：
  ag-matchday.cn 已引新 JS/CSS，两文件 sha256 与本地逐字
  节一致（index 仅多 Cloudflare 注入的挑战脚本）；线上 JS
  含抖音唤起 scheme 且回退定时器为 setTimeout(...,2100)；
  线上 CSS phone 档 VS 规则含 padding-inline .18em、字号
  clamp 不变，desktop 规则未动。

## 2026-12-31 晚 抖音按钮改短链顶层导航（同步记录第 56 条，gh-pages a055ab8，已核对线上哈希一致）

- 症状定版（主人实测）：网页版能定位到今晚官方直播间，但
  snssdk1128 scheme 拉起抖音 App 后落不到这间房（落首页/
  主页方向）。iOS 之外同样如此，不是单一平台问题；华为
  此前实测可跳是 scheme 恰好落对，不代表通用可靠。
- 链接有效性实证（主人 21:56 复验）：新短链 WMIkpN-HSwo
  与 21:14 旧短链 5Dxw9_Vg2oY 解析完全一致——同一 reflow
  地址、同一 room_id 7725340898334198569、参数相同，旧短
  链仍 200 可用。「短链每小时过期」不成立：短码每次分享
  新生成、都指向同一间房且旧码不过期。病根在落地方式，
  不在链接，线上短链不换。
- 改法（仅抖音一项）：kpl.ts 抖音条目去掉 appUrl（scheme
  唤起整体移除），新增 topLevel 标记；App.tsx
  openLivePlatform 对 topLevel 在点击手势的同步调用链里
  直接 window.location.href = 短链做顶层导航——装了抖音
  的设备走 universal link（iOS）/ app link（安卓）进 App
  直达直播间，没装或未触发则打开网页版播放页，同样定位
  到这间房。单次导航，抖音不再走 2.1 秒回退定时器；
  Safari 与主屏幕 PWA 两种 iOS 上下文走同一条路（PWA 里
  跨域顶层导航交到 Safari，短链机制照常生效）。B 站
  （bilibili://live/55）、虎牙（yykiwi）scheme + 2.1 秒
  回退逐字未动，其他元素未动。OPPO 按主人要求不做任何
  适配。今晚参数不变：短链 5Dxw9_Vg2oY、room_id
  7725340898334198569。
- 发布记录：静态产物 main-zrt3kwgb.js（sha256 a01af3fd…）
  + index.html 推 gh-pages（a055ab8，同步记录第 56 条），
  CSS 未变（main-xaqm4knm.css）。线上核对：ag-matchday.cn
  首页已引新 JS；线上 JS sha256 与本地逐字节一致；线上
  JS 含 v.douyin.com/5Dxw9_Vg2oY、不含 snssdk（scheme 已
  彻底移除）；bilibili://live/55、yykiwi、,2100) 回退定
  时器均在位未动。

## 2026-12-31 晚 抖音按钮按设备分流（iOS 短链 / 安卓 reflow 顶层导航）

- 症状定版（主人实测钉死）：iPad 点短链顶层导航直达官方直播
  间（已验收）；安卓点抖音能打开抖音 App，但落在 App 首页、
  进不了直播间。此前华为「可以」指的只是 App 被打开，进房明
  确不行；snssdk1128 scheme 同样只是打开 App 落首页，故安卓
  不恢复 scheme。
- 改法（仅抖音一项分流逻辑，B 站 bilibili://live/55、虎牙
  yykiwi scheme + 2.1 秒回退逐字未动，其他元素未动）：
  kpl.ts 抖音条目 url 仍为短链 https://v.douyin.com/
  5Dxw9_Vg2oY/，新增 iosTopLevel 与 androidUrl =
  https://webcast.amemv.com/douyin/webcast/reflow/
  7725340898334198569（短链的解析目标、抖音给这间房的官方落
  地页）；App.tsx openLivePlatform 按 UA 分流（iPadOS 报
  Mac UA 时用 platform + maxTouchPoints 兜底识别）：iOS 在
  点击同步链里对短链顶层导航（与上一版行为一致）；安卓在
  点击同步链里对 reflow 地址顶层导航——系统 app link 交给
  抖音 App 时直达房间，落不到 App 时浏览器打开的也是这间
  房的播放页；电脑/其他直接打开短链网页版（openWeb）。
  今晚参数不变：短链 5Dxw9_Vg2oY、room_id
  7725340898334198569。安卓进房仍需主人华为真机验收。
- 本地产物：main-kecxv9w7.js（sha256 5a0ef2bf…），CSS 未变
  （main-xaqm4knm.css，sha256 8d48e224…）；本地 JS 含短链
  与 reflow 地址、不含 snssdk1128，bilibili/yykiwi/,2100)
  均在位。
- ⚠️ 事故（同日深夜主人指出未解决后核查）：上一版只在本地
  构建了 dist-static，**从未执行 push-files 推送**——同步记
  录（dist-static.muse-github-snapshot-sync.json）里没有
  kecxv9w7 的条目，gh-pages 头仍停在短链版提交 a055ab80
  （main-zrt3kwgb.js），线上自然一直是旧版。不存在「平台会
  自动同步 dist-static 到 gh-pages」这回事，构建完必须显式
  push-files 并回读线上核对后才能报上线。
- 修复（2026-12-31 22:1x）：重新跑 build-static（产物确定性
  一致，仍是 main-kecxv9w7.js / sha256 5a0ef2bf…），用
  push-files 把 index.html + assets/main-kecxv9w7.js 真正推
  上 gh-pages，新提交 3d1af8e6，同步记录已补记。推送后逐
  项回读核对：gh-pages 首页已引 main-kecxv9w7.js、远端 JS
  sha256 与本地逐字节一致；线上 https://ag-matchday.cn 首页
  已切新 JS，线上 JS sha256 同为 5a0ef2bf…，含 reflow/
  7725340898334198569 与短链、不含 snssdk。分流版至此真正
  上线，安卓进房待主人华为真机验收。

## 2026-12-31 深夜 抖音安卓分支改走剪贴板分享机制（同步记录第 58 条，gh-pages ee9eecf2，已回读线上核对）

- 背景：安卓连败三种打开方式——snssdk 暗号落 App 首页、
  短链落首页、reflow 地址顶层导航在主人华为上仍跳不到直
  播间（主人复验「还是跳不到」；当晚已查房间仍在直播，
  非房间关闭问题）。iOS 分支已真机验收进房，逐字不动；
  B 站/虎牙不动。
- 新方案（主人定）：走抖音官方分享机制本身——分享文案
  原话「复制下方链接，打开【抖音】，直接观看」，抖音
  App 启动时读剪贴板里的分享链接直达房间。安卓分支改
  为：点击抖音 → 先把当天分享短链
  https://v.douyin.com/5Dxw9_Vg2oY/ 写入剪贴板
  （navigator.clipboard.writeText，失败用临时 textarea
  + execCommand("copy") 兜底）→ 弹窗保持打开并提示
  「链接已复制，打开抖音即可直达直播间」→ 1.2 秒后用
  snssdk1128:// 只拉起抖音 App 本体（落首页即可，剪贴
  板路由接管进房；此 scheme 只负责开 App，不再承担进
  房）。App 没被拉起（2.1 秒后页面仍可见）则顶层导航
  短链兜底（装 App 的系统接管、没装的落网页版播放页）；
  剪贴板写入彻底失败则直接回退 androidUrl 的 reflow
  网页版播放页，不让访客卡死。
- 落地：kpl.ts 抖音条目新增 androidClipboard: true，
  androidUrl 降为剪贴板失败时的回退目标；App.tsx 新增
  copyTextToClipboard / openDouyinViaClipboard，
  openLivePlatform 改为返回 boolean（true = 异步分支、
  弹窗先别关），LivePlatformChooser 加复制提示条。iOS
  分支代码与行为逐字未动；bilibili://live/55、yykiwi
  scheme 与 ,2100) 回退定时器均在位。
- 本地产物：main-kgxjs9qf.js（sha256 cd0ef5cb…）、
  main-ycp812eg.css（sha256 6414dd2a…，因提示条新类名
  CSS 哈希亦变）。本地 JS 含提示文案、短链、snssdk1128://、
  execCommand、reflow 地址、bilibili/yykiwi。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-kgxjs9qf.js + main-ycp812eg.css），新提交
  ee9eecf2，同步记录补记第 58 条。推送后回读：gh-pages
  分支 index.html 已引 main-kgxjs9qf.js；线上
  https://ag-matchday.cn 首页已切新 JS/CSS，线上 JS
  sha256 与本地逐字节一致（cd0ef5cb…），CSS 同为
  6414dd2a…；线上 JS 含全部关键字符串。安卓进房仍待主
  人华为真机验收（剪贴板路由是否接管进房只能真机验）。

## 2026-12-31 深夜 z.douyin.com 跳板研究（主人华为实测链路引出，结论：网站侧拿不到带房号的 z.douyin.com 地址，剪贴板方案维持）

- 主人华为完整追踪的能进房链路：点抖音 → 落 reflow 网页
  （webcast.amemv.com）→ 浏览器弹的打开请求（上面那个）
  → 跳到 z.douyin.com 的页面 → 在那页再点一次「打开
  APP」→ 真正进直播间；reflow 页自带的「打开APP」（下
  面那个）点了只落抖音首页。主聊天已查 reflow 页静态
  HTML 无 z.douyin.com 字符串，本节查其 JS 运行时来源。
- 查法与实据（2026-12-31 22:27-22:29 实拉）：reflow 页
  （webcast.amemv.com/douyin/webcast/reflow/
  7725340898334198569，华为 UA）引用的全部 JS chunk 逐个
  下载 grep：z.douyin.com 只出现两处固定值，同在平台配
  置 jump.getDownloadLink 里——`https://z.douyin.com/
  RQMU`（穿山甲流量为 tfTX），是唤起失败时的「下载/打
  开 App」兜底落地链接，不是按房间生成的地址。
- 实拉 https://z.douyin.com/RQMU（安卓 UA）：抖音
  zlink 营销落地页，页面数据 zlinkId =
  banner_toutiao_zlink_douyin、zlinkToken = RQMU，且
  scheme 与 schemeUri 均为空字符串——不带任何房号、也
  没有可注入房号的参数位，结构上不可能指向今晚房间。
  z.douyin.com 短码由字节 zlink 平台在服务端按营销活动
  预先签发，没有公开/免签接口能让本站为某个直播间现签
  一个；按房间签发分享链接的是 v.douyin.com 体系（即剪
  贴板方案用的短链）。故按派工口径不硬凑：安卓维持已上
  线的剪贴板方案（gh-pages ee9eecf2）。
- 附带查明：reflow 页自带「打开APP」实际用的进房
  scheme 是 snssdk1128://webcast_room?roomId=<房号>
  &refer=web（liveSchemeMode=douyin 的 LIVE 构造，与早
  前试过的 snssdk1128://live?room_id= 是两回事）——但
  主人实测该入口在华为上只落首页，已被实测否定，不采
  用。主人经 z.douyin.com 页进房成功，不排除是抖音启
  动时读了他当晚早些时候复制过的分享链接（剪贴板路
  由）——与剪贴板方案机制一致，未坐实、仅记录。

## 2026-12-31 深夜 抖音安卓分支改「点一次 = 同步复制 + 立即跳 reflow」（同步记录第 59 条，gh-pages 1d13563a，已回读线上核对）

- 背景：剪贴板方案（ee9eecf2）主人华为实测无效——抖音
  没读剪贴板、没弹卡、没进房；主人复盘指出根因：复制
  走了异步等待（await navigator.clipboard），错过了跳
  转的手势时机（链接复制上了，人却没自动跳走），且它
  拦截了原本能走通的 reflow 路径。
- 新做法（主人定）：安卓点抖音一次完成两件事，全程同
  步、无 await/定时：先用 execCommand("copy") 同步把
  当天短链写进剪贴板（copyTextSync，临时 textarea），
  紧接着在同一次点击里立即顶层导航到 reflow 地址
  https://webcast.amemv.com/douyin/webcast/reflow/
  7725340898334198569（主人亲手验证过的链路起点：浏览
  器上方打开请求 → z.douyin.com → 打开APP → 进官方
  直播间）；剪贴板里的短链留作备用。不加任何提示文案
  阻塞跳转。
- 落地：App.tsx 删除 openDouyinViaClipboard /
  copyTextToClipboard（异步剪贴板全套）、douyinCopied
  提示条与 openLivePlatform 的 hooks/返回值机制，新增
  同步 copyTextSync；kpl.ts 删除 androidClipboard 字
  段。iOS 分支（短链顶层导航）代码逐字未动；B 站
  bilibili://live/55、虎牙 yykiwi 与 2100 回退定时器
  均在位。
- 本地产物：main-awhwv6xz.js（sha256 75358979…）、
  main-xaqm4knm.css（sha256 8d48e224…）。本地 JS 含
  reflow 地址、execCommand、短链；不含 navigator.
  clipboard、writeText、提示文案、snssdk1128（唯一
  clipboard 字样是 React DOM 内部的 clipboardData 事
  件属性，非本站逻辑）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-awhwv6xz.js + main-xaqm4knm.css），新提交
  1d13563a，同步记录补记第 59 条。推送后回读：gh-pages
  分支 index.html 已引新 JS/CSS；线上
  https://ag-matchday.cn 首页已切新 JS，线上 JS sha256
  与本地逐字节一致（75358979…），关键字符串核对同上。
  安卓进房待主人华为真机验收。

## 2026-12-31 深夜 抖音补「没有当天链接时落官方主页」规则（gh-pages b463e2b7，已回读线上核对）

- 规则（主人定）：两个方案都是「优先 App、其次网址」。
  有当天具体分享链接时按现行分流（iOS 短链顶层导航；
  安卓同步复制短链 + 立即跳 reflow）；没有当天链接时，
  跳 KPL 官方账号主页（头像首页），主页上有当天直播
  入口。
- 落地：kpl.ts 的 LivePlatformLink 新增 profileUrl /
  roomDate 两字段；抖音条目设 roomDate=2026-12-31、
  profileUrl=https://www.douyin.com/user/MS4wLjABAAAAJlcKdauqGCW8o73qnQ57jsxU7T3SQaRAafRQvQzoqfA
  （KPL 官方账号主页；该 sec_uid 同时出现在今晚分享链
  接参数与 reflow 房间页数据里。构建时试抓该主页核对
  昵称：页面为 JS 渲染、文本抓取无可读内容，未能渲染
  核对昵称，仅记录此缺口）。App.tsx openLivePlatform 在
  设备分流之前先比对访客本地日期：不等于 roomDate 一律
  顶层导航打开 profileUrl（同步调用链里，装了抖音由系
  统 app/universal link 优先进 App 主页，没装或未触发
  打开网页版主页）；等于 roomDate 走原有分流，逐字不
  动。B 站/虎牙未动。
- 本地产物：main-94fmrcsp.js（sha256 37e44b65…），CSS
  未变（main-xaqm4knm.css，sha256 8d48e224…）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-94fmrcsp.js），新提交 b463e2b7，同步记录已补记。
  推送后回读：线上 https://ag-matchday.cn 首页已引
  main-94fmrcsp.js，线上 JS sha256 与本地逐字节一致
  （37e44b65…），含 profileUrl 全串、roomDate
  2026-12-31 判断、短链与 reflow 地址。

## 2027-01-01 更新公告不再自动弹 + 喇叭未读红点（gh-pages 4c18672，已回读线上核对）

- 规则（主人 2027-01-01 新规 + 两次追加）：更新公告取消一切
  自动弹出——无论新旧公告，进站都不再自动弹；欢迎弹窗
  （欢迎来到鲨银小屋）逻辑逐字不动，仍按原规矩自动弹，
  关掉后不再接弹公告。公告只能点右上角喇叭按钮打开；弹窗
  内容、样式、「不再提示」按钮保留不改。
- 未读红点（同日追加）：喇叭钮右上角小红点，按公告 ID 记
  已读（新键 ag-matchday-announce-read；旧「不再提示」标记
  ag-matchday-announce-dismissed 亦视为已读）——没点开过当
  前公告时红点亮，呼吸式轻闪（.ag-announce-dot，2.4s 脉冲，
  theme.css ag-announce-dot-breathe，reduced-motion 时静
  止）；点开公告即记已读，红点连闪烁一起消失；点「不再提
  示」同时记已读。换新公告（新 ANNOUNCEMENT_ID）红点重新
  出现。红点 8px（sm 起 9px）、贴钮右上角内侧（5px / sm
  7px），带 --surface 描边圈，不遮喇叭图形；三端同规则。
- 落地：App.tsx 删除 announcePending 与欢迎→公告接弹链、
  进站 useEffect 只剩欢迎判断 + 公告已读计算；
  openAnnounceManual 打开时记已读；TopMenu 新增
  announceUnread 入参渲染红点，未读时按钮 aria-label 为
  「更新公告（有未读公告）」。
- 本地产物：main-nmqdg1ad.js（sha256 432f1596…）、
  main-avvdtgkh.css（sha256 9139ae5d…，因红点样式新增
  CSS 哈希亦变）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-nmqdg1ad.js + main-avvdtgkh.css），新提交 4c18672，
  同步记录补记第 60 条。推送后回读：线上
  https://ag-matchday.cn 首页已引新 JS/CSS，线上 JS/CSS
  sha256 与本地逐字节一致（432f1596… / 9139ae5d…）；线
  上 JS 含 ag-matchday-announce-read、已读/不再提示键与
  未读 aria 文案，CSS 含 ag-announce-dot 与 breathe 动画。

## 2027-01-01 全站弹窗可拖动 + 手机端弹窗居中（gh-pages 306182c，已回读线上核对）

- 可拖动（主人定，全站统一）：欢迎 / 更新公告 / 开赛提醒 /
  直播平台选择 / 意见反馈五个弹窗的卡片都能触摸或鼠标拖动
  （useDraggableCard，App.tsx）：标题区/空白区起手；点在
  按钮、链接、输入框、标签或提前量滚轮（.ag-wheel）上不
  起拖，按钮点击不误触、滚轮照常滚；卡片 touch-action:
  none，拖动时页面不跟滚；松手停原地；关掉重开回默认位
  （弹窗卸载即复位，意见反馈常驻组件在关闭时显式 reset）。
  位移走 CSS translate 属性，与欢迎/公告卡的 transform 入
  场动画（ag-welcome-in）互不打架。
- 手机端居中（主人手机端专项，同日）：五个弹窗遮罩层统一
  改 h-dvh + items-center（原手机端 items-end 底部升起 +
  pb-safe），手机首次打开按实际可视区域水平+竖直居中、
  不贴边；拖动从居中位起拖，重开回正中。iPad/电脑（sm 起
  原本居中）位置不动；弹窗大小、内容、触发逻辑不变。
- 本地产物：main-1bm4pw40.js（sha256 8ce81dd1…）、
  main-ghswdx9e.css（sha256 c8d69695…）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-1bm4pw40.js + main-ghswdx9e.css），新提交 306182c，
  同步记录补记第 61 条。推送后回读：线上首页已引新
  JS/CSS，线上 sha256 与本地逐字节一致；线上 JS 含
  setPointerCapture（拖动）与 announce-read 键，CSS 含
  100dvh 与 ag-announce-dot。

## 2027-01-01 PWA 通知口径修正（gh-pages b36a849，已回读线上核对）

- 事实口径（主人定）：国内安卓因谷歌推送通道不可用，收不到
  PWA 通知推送；但「添加到主屏幕当 App 用」在安卓照常可用，
  只有通知推送用不了。两个界面按此修正，其他一律不动。
- 界面一「开赛提醒」弹窗双通道卡片：新增 isAndroidDevice()
  （UA 含 Android）。安卓上 PWA 通知卡保留可见但 disabled
  置灰（opacity-55、cursor-not-allowed、去掉右箭头），标题旁
  加「仅苹果设备可用」小徽标，副文案改「国内安卓收不到推送，
  请用邮箱提醒」（已有订阅时仍显示已开启状态），aria-label
  改「PWA 通知（仅苹果设备可用）」。邮箱卡不变；苹果与电脑
  上 PWA 卡保持原样（仍显示「通知直接推到这台设备」）。
- 界面二「添加到主屏幕」页「什么是 PWA？」：第 1 条改「比赛
  快开始，苹果设备（iPhone / iPad）能直接收到通知推送，不怕
  错过；国内安卓收不到推送，请用邮箱提醒」；第 4 条改「装到
  主屏幕当 App 用，安卓、苹果、华为都能用」（只讲安装、不包
  推送）；第 2、3 条与「苹果先添加到主屏幕才能收通知」小提
  醒不变；底部改「想收通知推送：苹果设备请用 Safari 打开本
  站、添加到主屏幕；安卓用户请用邮箱提醒」，不再点名 Chrome
  /三星浏览器。
- 本地产物：main-vhm74sf0.js（sha256 d3bcc243…）、
  main-m6prw3mb.css（sha256 f9a9f2de…）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-vhm74sf0.js + main-m6prw3mb.css），新提交 b36a849，
  同步记录补记第 62 条。推送后回读：线上首页已引新 JS/CSS，
  线上 JS/CSS sha256 与本地逐字节一致；线上 JS 含「仅苹果
  设备可用」「国内安卓收不到推送，请用邮箱提醒」「装到主
  屏幕当 App 用，安卓、苹果、华为都能用」「苹果设备请用
  Safari 打开本站」，且已无「同一套全覆盖」与「三星浏览器」。

## 2027-01-01 喇叭未读红点改色（gh-pages ea0a9c9，已回读线上核对）

- 规则（主人定）：红点原正红 #e60023 太刺眼、跟顶部菜单一
  带违和。改色以菜单区的 AG 粉红 #ff8fa0（菜单项深色激活
  色、站内 AG 粉统一色值）为基准、同色系，但不要完全同色
  （同色看不出红点），明度/饱和略错开一档：取 #ff6e87（菜
  单深色粉晕同值，略浓略深），一眼认得出是未读红点、又
  与菜单成套。
- 落地：只改 theme.css .ag-announce-dot 的 background 一
  行（#e60023 → #ff6e87）并更新注释；大小（8px / sm 9px）、
  位置（右上内侧 5px / sm 7px）、描边圈、2.4s 呼吸动画
  （ag-announce-dot-breathe）、reduced-motion 静止全不动；
  JS 未变。
- 本地产物：main-at6986ra.css（sha256 51b73bb5…），JS 仍
  main-vhm74sf0.js（d3bcc243…）。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-at6986ra.css），新提交 ea0a9c9，同步记录补记第 63
  条。推送后回读：线上首页已引 main-at6986ra.css，线上
  CSS sha256 与本地逐字节一致（51b73bb5…），.ag-announce-dot
  为 background:#ff6e87，尺寸/位置/动画与旧版逐字相同。

## 2027-01-01 PWA 介绍精简去重（gh-pages 13c9627，已回读线上核对）

- 规则（主人定）：「什么是 PWA？」区块推送的话在第 1 条、
  小提醒、底部「想收通知推送」三处重复，太啰嗦。第 1 条只
  留「比赛快开始，苹果设备能直接收到通知推送，不怕错过」；
  区块下方只保留一行合并说明「通知推送仅苹果设备可用，需
  先添加到主屏幕；安卓收不到推送，请用邮箱提醒。」；原小
  提醒行与「想收通知推送……」整行删掉。第 2、3、4 条和页
  面其他部分不动。
- 本地产物：main-9f7sfxtb.js（sha256 4d5b3c4f…），CSS 仍
  main-at6986ra.css（51b73bb5…）未变。
- 推送与核对：push-files 真推 gh-pages（index.html +
  main-9f7sfxtb.js），新提交 13c9627，同步记录补记第 64
  条。推送后回读：线上首页已引 main-9f7sfxtb.js，线上 JS
  sha256 与本地逐字节一致；线上 JS 含新第 1 条与合并说明
  各 1 处，且已无「小提醒：苹果要先」与「想收通知推送」。

## 2027-01-01 欢迎/公告弹窗文案精简 + 卡片缩小 + 导语定稿（gh-pages a332eea / 65c8cb7，已回读线上核对）

- 文案（主人定稿逐字替换）：欢迎弹窗六条改为「实时赛程赛果 — 官方数据同步，比分实时刷新」「直播三选一 — 哔哩哔哩、虎牙、抖音任选」「开赛提醒 — 邮箱、通知双通道，提前时间自选」「实时积分榜 — 三组排名即时更新」「装到主屏幕 — 像 App 一样打开」「意见反馈 — 右下角红信封，直达站长」；更新公告由四条减为三条「直播三选一 — 播放按钮可以选择平台观看直播」「开赛提醒升级 — 新增通知推送，仅苹果设备可用」「适配说明 — 平板效果最佳，手机、电脑持续优化中」，ANNOUNCEMENT_ID 仍为 "2026-12-31" 未动，已读用户不重冒红点。
- 导语最终定稿（主人三轮更正后）：去掉开头「这里是鲨银小屋」整段、末词用「俱」，全文「KPL赛程、赛果、积分榜、观赛，一站俱全。」（标题「欢迎来到鲨银小屋」不变。）
- 排版（主人定）：两个弹窗卡片整体缩小一圈——宽 480→424px、内边距 p-6 pt-7/sm:p-7 pt-8 → p-5 pt-6/sm:p-6 pt-7、徽章 48→44px、列表与按钮上距 mt-6→mt-5、条目间距 space-y-3.5 保持；手机共用档 336→320px、内边距 20/18/22→18/16/20。说明小字反向加强：14→15px、颜色 rgba(255,255,255,0.68)→0.88、行高 1.75、标题与说明间距 mt-0.5→mt-1；手机欢迎弹窗专属覆盖的说明字号 12.5→13.5px、行高 1.5→1.65。其他三个弹窗未动。
- 本地产物：JS main-a7y8reqh.js（sha256 7fd62307…）、CSS main-7jx5751q.css（sha256 a56d407d…）。
- 推送与核对：分两推——a332eea（index.html + main-728rtswy.js + main-7jx5751q.css，文案+排版，同步记录第 65 条）、65c8cb7（index.html + main-a7y8reqh.js，导语定稿，同步记录第 66 条）。回读线上：ag-matchday.cn 首页已引新 JS/CSS，线上 JS/CSS sha256 与本地逐字节一致；10 条定稿文案在线上 JS 各 1 处，旧导语「这里是鲨银小屋」与旧条目文案均为 0。

## 2027-01-01 更正：排版改动不发布公开站，仅空间预览（gh-pages c4c5c6b，已回读线上核对）

- 主人指示：排版那一轮（弹窗改小、小字提亮、行距）不要直接上线，先只在 AG Matchday 空间里预览，等他点头才许发布。但上一条记录的两推（a332eea / 65c8cb7）已把排版随文案一并推上公开站——如实记录：排版曾短暂上线。
- 纠正动作：临时还原全部排版参数（卡片宽回 480、内边距/间距/说明字样式全回原值，CSS 哈希回到排版改动前的 main-at6986ra.css）+ 保留全部定稿文案，构建推送 gh-pages c4c5c6b（index.html + main-wgcad8tg.js + main-at6986ra.css，同步记录第 67 条）。回读线上：首页已引回退版，JS sha256 与本地逐字节一致，导语定稿在、424px 为 0、480px 恢复 5 处——公开站现为「定稿文案 + 原排版」。
- 空间源码已恢复排版版并重建：主人打开 AG Matchday 空间即可预览新排版（欢迎弹窗截图 welcome-dialog-2027-01-01.png）。排版发布等主人点头后，再用空间源码构建静态站推送即可。

## 2027-01-01 欢迎弹窗从头重做：动画片片头 × AG 主场（仅空间预览，未发布公开站）

- 主人定调（多轮补充后的最终版）：旧欢迎弹窗动画丑、排版丑，整版推翻重做；不要高级玻璃质感路线，要「动画片的感觉」——卡通、活泼、挤压拉伸（squash & stretch）弹跳入场；同时必须带 AG 身份：红黑金队色、队徽、球衣条纹，一看是 AG 的地盘，不做通用卡通弹窗。只做空间版供主人预览，未经点头不推公开站。
- 文案：只保留标题「欢迎来到鲨银小屋」与导语「KPL赛程、赛果、积分榜、观赛，一站俱全。」（词不变，字体/字距/排版重做：标题逐字弹跳入场、红金渐变卡通贴纸字、每字小倾斜）；旧六条编号列表整体撤掉（WELCOME_ITEMS 常量已删）。
- 主角：页脚「鲨银小屋」区块现成的那对 IP——阿银 × 小鲨鱼（封面即页脚同图 a-yin-sharkie-q-scene.webp，不另画新角色）；登场方式是「炫酷亮相」：视频框星芒爆发 + 彩带飞散 + 封面由大到小落定，不是淡入。
- 视频位：16:9 封面框（红金渐变描边）+ 中央大播放按钮（呼吸律动）+ 「点击观看」小牌。视频本体暂不制作，WELCOME_VIDEO_SRC = null 时按钮为占位（点按封面再蹦一下 + 小牌变「介绍视频 · 敬请期待」）；将来填入视频地址后，点按钮原地把封面换成播放中的 <video>，版式不用改。最终交互以主人末条为准：原地播放，不跳转（先前的「跳转播放页」方案作废）。
- 动画实现：全新 ag-toon-* 类（theme.css），与公告弹窗在用的 ag-welcome-* 旧套完全分开，公告及其他弹窗未动。关闭改走 0.3 秒退场动画（压扁缩小淡出）后卸载。弹窗整体比旧版明显缩小（卡片宽 424→372px，手机 324px）。可拖动（useDraggableCard）、「关闭」/「不再提示」功能与文案、永久标记机制全不变。
- 状态：仅空间源码已改并构建预览；dist-static / gh-pages 未动，公开站仍是「定稿文案 + 原排版」。

## 2027-01-01 直播三选一弹窗标题改字 + 单独发布公开站（gh-pages e23b127，同步记录第 70 条，已回读线上核对）

- 主人定：直播平台三选一弹窗标题「选择您心怡的平台比赛直播」→「选择您心怡的平台观看直播」，只改这一句，三端共用同一处源码（App.tsx 直播选择弹窗 h2，全站仅此一处）。
- 空间源码已改并重建预览（三端同改）。
- 公开站发布注意：空间源码含未获主人点头的欢迎弹窗重做版，不能整包构建静态站（会把重做版带上线）。本次只对线上现行产物 main-ambhfnxy.js 做等长字符串替换（比赛直播→观看直播，同为 4 字，文件长度不变），新产物 main-306ac1d0.js（sha256 306ac1d0…），index.html 同步换引用，push-files 推 gh-pages e23b127（index.html + main-306ac1d0.js）。
- 回读线上核对：ag-matchday.cn 首页已引 main-306ac1d0.js；线上 JS sha256 与本地逐字节一致；新标题 1 处、旧标题 0 处；欢迎弹窗重做标记「点击观看」线上仍为 0——重做版未随本次上线，公开站仍是「定稿文案 + 原排版 + 新标题」。
- 后续提醒：将来欢迎弹窗重做获批整包发布时，用空间源码正常构建静态站即可，标题改动已在源码里，不会回退。

## 2027-01-01 欢迎弹窗五点追加（仅空间预览，未发布公开站）

- 删顶部斜纹花边：.ag-toon-stripes 元素与 CSS/关键帧整体删除，卡顶只剩干净边，队徽、标题布局不动。
- 标题改液态玻璃感：.ag-toon-char 改用 .ag-glass-title 同配方（白色玻璃高光层 + 红金渐变 + 红色光晕 drop-shadow），去掉原白描边贴纸影；AG 红金不换色，逐字弹跳（ag-toon-char-in）与小倾斜保留。
- 视频位撤封面：阿银×小鲨鱼封面图与 16:9 框整体撤掉，中间只留一颗居中小药丸按钮（播放图标 +「点击观看」，红渐变金边 + 呼吸光圈）；弹窗随之变矮。占位行为不变：点按按钮蹦一下并变字「介绍视频 · 敬请期待」；WELCOME_VIDEO_SRC 填入后点按钮原地换成播放中的视频（该分支保留）。星芒/彩带/四角星光改绕按钮登场，卡通动效不减。
- 开场时序（主人点名）：两个 IP 先登场、弹窗随后蹦入——阿银（ag-yinmei 官方抠图）左、小鲨鱼（sharkie-heng-q 白底贴纸经边缘洪水填充抠图，新文件 sharkie-heng-q-cut.webp，白边与白肚皮无损）右，0s / 0.08s 弹入；卡片入场加 0.15s 延迟，内层元素延迟整组 +0.15s 顺延。IP 站位：桌面/平板大半个身子站在卡片下缘两侧（左 -94px/124px、右 -88px/118px，约 3/4 露出、脸朝外）；手机窄屏改挂卡片下缘两角下方（top 贴卡底只重叠 4px），整个人露全、脸不被卡片压住。登场后内层 img 以 sway 轻晃驻留（左右不同周期/相位），关窗时 .ag-toon-leaving 让 IP 与卡片一起沉降淡出。拖动改挂 .ag-toon-wrap 包裹层，卡片与 IP 一起拖。
- 去掉「不再提示」：欢迎弹窗只留一个「关闭」按钮；WELCOME_DISMISSED_KEY 与 dismissWelcomeForever 删除，进站 useEffect 无条件 setWelcomeOpen(true)，每次进站都弹、关闭只关这一次。更新公告的「不再提示」未动。
- 新图已跑 scripts/assets.mjs encode（ag-yinmei.webp、sharkie-heng-q-cut.webp 补进 USED 与 assets-b64），将来整包发布静态站不缺文件。本轮未动 dist-static / gh-pages：线上仍只有上一条的标题改字，欢迎弹窗新版与本节五点均未上线。

## 2027-01-01 页脚小字收整（仅空间版，未上线）

- 主人看公开站页脚嫌散：原两行（「感谢 Sharkie Muse · 版权 © 2026 AG-Matchday.cn」/「数据来源：KPL 官网 · 非官方粉丝站」）重排——上方加一条 border-t 细分隔线（var(--border)，深浅两色自适应）；四条信息各自独立一行、不用「·」连接：© 2026 AG-Matchday.cn（12px semibold，var(--dim)）/ 非官方粉丝站 / 数据来源：KPL 官网 / 感谢 Sharkie Muse（后三行 11px、opacity 80%，Sharkie Muse 保留 accent 红）。文字不增删（「版权」由 © 承载），只分行与排版；mt-8 + pt-5 + pb-3，行距 mt-1 对齐。

## 2027-01-01 欢迎弹窗视频位定版：封面嵌回 + 只留标准播放键（仅空间版，未上线）

- 主人改主意，覆盖同日先前两案（「空框 + 框中央『点击观看』文字药丸」与「按钮挪到框下、改名『点击观看本站介绍』」——均作废）：封面图嵌回 16:9 视频框（阿银 × 小鲨鱼 a-yin-sharkie-q-scene.webp，与页脚同图，object-cover 铺满 + 轻暗角）；框内只保留一个标准视频播放键——封面中央圆形半透明键（深色磨砂 + 白圈边）+ 白色 ▶，带白色呼吸光圈。不要文字按钮，框下方也没有额外按钮，整个弹窗有且只有这一个播放键。
- 占位与播放逻辑不变：WELCOME_VIDEO_SRC 为空时点播放键，键再蹦一下 + 框底短暂浮现「介绍视频 · 敬请期待」小字（原药丸按钮的变字提示挪到这里，不是按钮）；填入视频地址后点键在框内原地把封面换成播放中的 <video>，版式不用改。
- 星芒/彩带/四角星光仍绕播放键登场，登场时序与其他元素（标题、队标、导语、两个 IP 站位、页脚）一概未动。仅空间源码（App.tsx / theme.css）改动，未动 dist-static / gh-pages，未上线。

## 2027-01-01 欢迎弹窗收尾：队标本体玻璃光泽 + 介绍视频 v2 嵌入（仅空间版，未上线）

- 队标（主人看截图纠正）：去掉队标外面的玻璃圈/底座（.ag-toon-badge 整套删除），官方队标原图不改形，放大一号裸放（32px→64px）；液态玻璃感直接覆在队标本体上——.ag-toon-logo-gloss 用队标自身 alpha 通道作蒙版（--ag-logo-mask 注入 logo 地址）裁剪高光层（顶部柔亮高光 + 斜向通透反光带 + 底部淡金折射），透明处不留痕，像隔着玻璃看队标；本体另加跟轮廓走的 drop-shadow 柔光。
- 介绍视频嵌入：主人验收定版的 v2 成片（源文件 ~/workspace/your_files/videos/sharkyin-house-intro-20270101-v2.mp4，63 秒、1280×720、H.264+AAC）复制为 client/src/assets/welcome-intro-v2.mp4 打包进空间版，WELCOME_VIDEO_SRC 指向该导入。点播放键按已定方式播放：框内原地换成 <video> 自动播放并请求原生全屏，访客用原生控件切全屏/半屏或退出回弹窗。globals.d.ts 补 *.mp4 模块声明。
- 仍只改空间版：未动 dist-static / gh-pages，公开站上线等 ICP 备案那天与新弹窗一起走。
- 同日续修（主人看新截图后）：① 弹窗整体等比放大一档——卡宽 372→408px（手机 324→348px）、内边距 px-5/pb-5/pt-6→px-6/pb-6/pt-7、标题 30/33→34/37px（手机 26→29px）、导语 13.5→15px（手机 12.5→13.5px）、视频框上距 mt-4→mt-5、播放键 64→72px、框下小字 11.5→12.5px、队标 64→72px，三端不溢出。② 玻璃光泽蒙版改内联：首版把蒙版图地址经 CSS 变量写进外部样式表，url() 按样式表位置解析多出一层 assets/ 而 404、光泽层被整体遮掉（审计截图里光泽看不见即此因）；改为在光泽层 style 上内联 mask-image（与 img 同文档基址），并把光泽强度提一档（顶部高光 0.75→0.95、中段反光带与底部金折射同步加强）。

## 2027-01-01 欢迎视频白屏修复 + 正式上线（主人授权，不再等 ICP）

- 故障：欢迎弹窗点播放键后一直白屏、全屏停在 0:00（主人真机 +
  审计探针媒体请求 ERR_FAILED 双证）。根因两条：① 32MB 原片
  （4.1Mbps）走空间/WebView 媒体通道拉不动；② 旧流程在
  <video> 刚挂载、零帧时就 requestFullscreen，全屏接管空
  视频，iPad WKWebView 里只剩白屏。
- 修复：① 视频换网页交付版——与定版 v2 同内容同时长
  （63.4 秒），重压到 8,373,519 字节（720p H.264 High +
  AAC 96k，约 1.06Mbps，moov 前置），ffmpeg 抽帧核对画质
  无肉眼损失，替换 client/src/assets/welcome-intro-v2.mp4
  （原片备份在本机构建目录外）。② 播放流程改成先 play()、
  等 playing/canplay 事件（真出画面）后才请求一次全屏，
  同步抛错吞掉、全屏失败静默降级框内播放；<video> 加
  poster=封面；onError 回退封面 + 「视频加载失败，点播放键
  重试」提示（src 为 asset: 占位时不算失败，配合静态站
  加载器换址）。空间版探针实测：手机 + 桌面两视口点播放
  均进全屏、真实帧播放、场景随时间推进。
- 静态站交付：build-static.mjs 新增 mp4 处理——base64 后
  按 200 万字符切成 welcome-intro-v2-<hash>.mp4.b64.part0..5
  .txt 六片（整份 11.2MB 单次快照推送被通道 413 拒收），
  JS 引用改 asset:<name>.b64.parts 虚拟名，页内加载器按序
  拉齐分片拼回、解码为 video/mp4 Blob URL（video 的 src 与
  poster 都换址）；本地拼回与线上逐片拉回拼回均与交付版
  mp4 逐字节一致。scripts/assets.mjs 的 BINARY_EXT/USED
  已纳入 mp4，assets-b64/welcome-intro-v2.mp4.b64 已生成。
- 上线：gh-pages 五批快照推送（同步记录第 71–75 条）：
  95962521（main-s9mxmztj.js + main-k3y244kq.css）→
  b885ed8a / 0d651339 / bbcb0853（视频六分片）→ 1ca0409c
  （index.html 最后换新）。推送前核对分支头 = 同步记录
  e23b1274，无分歧；新文件远端均不存在。
- 线上验证（2027-01-01 ~11:16 CST，真实浏览器打开
  ag-matchday.cn）：弹窗形态正确（标题/封面/播放键/小字/
  ×）；点播放后视频正常播放、画面持续变化，时间
  0:00 → 0:32 → 1:03 播完，无白屏、无卡 0:00；该浏览器
  里未自动进全屏（视频 blob 地址在手势窗口外才就绪，
  requestFullscreen 被拒后按设计降级框内播放，原生控件
  可手动全屏）；关弹窗后页脚四行齐全（© 2026
  AG-Matchday.cn／非官方粉丝站／数据来源：KPL 官网／
  感谢 Sharkie Muse）。线上 index 已指新 JS，线上 JS
  sha256 与本地构建逐字节一致。

### 欢迎视频预加载 + 同步全屏（2027-01-01 edit）
- 问题：公开站点击播放后才拉分片拼 Blob，全屏请求错过用户手势窗口被拒，只剩框内播放，与主人定版（点播放→自动全屏）不符。
- 修法（只动这一项）：欢迎弹窗打开时即预加载——<video> 提前挂载（封面盖住、preload=auto），静态站加载器暴露 window.__agAssetLoad 与 App 共用同一份缓存拼 Blob，空间版直链 fetch 成 Blob；resolvedVideoUrl 就绪后喂给已挂载的 video。点击播放键时在同一手势内同步连发 play() 与 requestFullscreen()（iOS/iPad 无标准 API 时同步走 webkitEnterFullscreen），不再等 playing/canplay 事件。预加载失败/同步全屏被拒时保持原降级：框内播放、原生控件可手动全屏、加载失败退回封面提示重试（playing/canplay 补发全屏的旧 effect 保留为兜底）。
- 同步上线：scripts/build-static.mjs 加载器改动 + App.tsx 推 main；dist-static（index.html + 新哈希 JS）推 gh-pages（commit 15f5117c）。
