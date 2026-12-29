import {
  defineAction,
  refreshData,
  refreshStatus,
  refreshStatusSchema,
  z,
  type ActionsModule,
  type Ctx,
} from "@hatch/space-sdk";
import { asc } from "drizzle-orm";
import * as schema from "./schema";

const SCHEDULE_REFRESH = "schedule";
const AG_NAME = "成都AG超玩会";

// Official KPL data API — the same endpoints the KPL match-data site
// (pvp.qq.com/matchdata) itself calls. Verified live 2026-12-29:
// leagues/open lists every league; matches/open?league_id= returns all
// fixtures with status (0 upcoming / 1 live / 2 finished), live series
// scores, BO, stage and venue city, start_time in Asia/Shanghai.
const KPL_API = "https://prod.comp.smoba.qq.com/leaguesite";

// Verified 2027 KPL春季赛第一轮 fixtures handed off at build time
// (Asia/Shanghai). Seeded once as an offline fallback; the KPL API
// mirror in league_matches is the live source of truth.
const KNOWN_FIXTURES = [
  { opponent: "长沙TES.A", agHome: 1, startsAt: "2026-12-30T17:00:00+08:00", stage: "2027年KPL春季赛 · 常规赛第一轮" },
  { opponent: "北京JDG", agHome: 0, startsAt: "2027-01-02T20:00:00+08:00", stage: "2027年KPL春季赛 · 常规赛第一轮" },
  { opponent: "广州TTG", agHome: 1, startsAt: "2027-01-09T20:00:00+08:00", stage: "2027年KPL春季赛 · 常规赛第一轮" },
  { opponent: "武汉eStarPro", agHome: 1, startsAt: "2027-01-15T20:00:00+08:00", stage: "2027年KPL春季赛 · 常规赛第一轮" },
  { opponent: "上海RNG.M", agHome: 1, startsAt: "2027-01-17T20:00:00+08:00", stage: "2027年KPL春季赛 · 常规赛第一轮" },
];

const matchShape = z.object({
  id: z.number(),
  opponent: z.string(),
  agHome: z.boolean(),
  startsAt: z.string(),
  stage: z.string(),
  scoreAg: z.number().nullable(),
  scoreOpp: z.number().nullable(),
  // 0 upcoming, 1 live, 2 finished (KPL API status; seeded rows derive it).
  status: z.number(),
  bo: z.number(),
  address: z.string(),
});

const leagueMatchShape = z.object({
  matchId: z.string(),
  camp1: z.string(),
  camp1Abbr: z.string(),
  camp2: z.string(),
  camp2Abbr: z.string(),
  score1: z.number(),
  score2: z.number(),
  status: z.number(),
  bo: z.number(),
  startsAt: z.string(),
  stage: z.string(),
  address: z.string(),
});

// ---- 积分榜 (standings) ----
// The official API exposes no standings endpoint (probed 2026-12-29:
// teams/rank/standings/groups all 404; league/team/settle_list is team
// stats), so the table is computed from the official match results in
// league_matches, by the KPL regular-season ranking rule: series wins
// （积分 = 胜场）, then net games （净胜局）, then head-to-head among tied
// teams. The table is recomputed on every read from the latest mirrored
// results and the snapshot rewritten the moment its content changes, so
// a finished match moves the standings within one poll of the official
// score landing — no waiting for a nightly refresh. Days without new
// results leave the snapshot (and its 更新于 time) untouched.

const standingRowShape = z.object({
  rank: z.number(),
  team: z.string(),
  abbr: z.string(),
  played: z.number(),
  wins: z.number(),
  losses: z.number(),
  gameWins: z.number(),
  gameLosses: z.number(),
  net: z.number(),
  points: z.number(),
  // 与上一比赛日排名对比：正数上升名次、负数下降、0 无变化。
  rankDelta: z.number(),
});

const standingsShape = z.object({
  leagueId: z.string(),
  leagueName: z.string(),
  stage: z.string(),
  updatedAt: z.string(),
  groups: z.array(
    z.object({ label: z.string(), rows: z.array(standingRowShape) }),
  ),
});

type Standings = z.infer<typeof standingsShape>;
type LeagueRow = typeof schema.leagueMatches.$inferSelect;

// 2027 KPL春季赛第一轮 draw (2026-12-05, official announcement; see
// DATA-PLAN.md). Order within a group is draw order — the pre-season
// table order and the final tiebreak fallback.
const DRAW_GROUPS_2027: Array<{ label: string; teams: string[] }> = [
  { label: "第一组", teams: ["武汉eStarPro", "上海RNG.M", "成都AG超玩会", "长沙TES.A", "广州TTG", "北京JDG"] },
  { label: "第二组", teams: ["常山UUG", "济南RW侠", "重庆狼队", "上海EDG.M", "杭州LGD.NBW", "北京WB"] },
  { label: "第三组", teams: ["桐乡情久", "西安WE", "佛山DRG.TCG", "南通Hero久竞", "深圳DYG", "KSG"] },
];

const REGULAR_STAGES = ["常规赛第一轮", "常规赛第二轮", "常规赛第三轮"];

/** Stage the standings should show: live regular stage, else the earliest
 *  regular stage with matches still to play, else the last regular stage. */
function currentRegularStage(rows: LeagueRow[]): string | null {
  const present = REGULAR_STAGES.filter((s) => rows.some((r) => r.stage === s));
  if (present.length === 0) return null;
  const live = rows.find((r) => r.status === 1 && REGULAR_STAGES.includes(r.stage));
  if (live) return live.stage;
  const upcoming = present.find((s) => rows.some((r) => r.stage === s && r.status === 0));
  return upcoming ?? present[present.length - 1] ?? null;
}

interface TeamStat {
  team: string;
  abbr: string;
  played: number;
  wins: number;
  losses: number;
  gameWins: number;
  gameLosses: number;
  order: number;
}

function rankGroup(stats: TeamStat[], stageMatches: LeagueRow[]): TeamStat[] {
  const net = (s: TeamStat) => s.gameWins - s.gameLosses;
  const sorted = stats.slice().sort(
    (a, b) => b.wins - a.wins || net(b) - net(a) || a.order - b.order,
  );
  // Head-to-head among teams tied on wins + net games.
  const out: TeamStat[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i + 1;
    while (
      j < sorted.length &&
      sorted[j]?.wins === sorted[i]?.wins &&
      net(sorted[j] as TeamStat) === net(sorted[i] as TeamStat)
    ) j++;
    const tied = sorted.slice(i, j);
    if (tied.length > 1) {
      const names = new Set(tied.map((s) => s.team));
      const h2h = new Map(tied.map((s) => [s.team, { wins: 0, net: 0 }]));
      for (const m of stageMatches) {
        if (m.status !== 2 || !names.has(m.camp1Name) || !names.has(m.camp2Name)) continue;
        const a = h2h.get(m.camp1Name);
        const b = h2h.get(m.camp2Name);
        if (!a || !b) continue;
        if (m.score1 > m.score2) a.wins++; else if (m.score2 > m.score1) b.wins++;
        a.net += m.score1 - m.score2;
        b.net += m.score2 - m.score1;
      }
      tied.sort((x, y) => {
        const hx = h2h.get(x.team) ?? { wins: 0, net: 0 };
        const hy = h2h.get(y.team) ?? { wins: 0, net: 0 };
        return hy.wins - hx.wins || hy.net - hx.net || x.order - y.order;
      });
    }
    out.push(...tied);
    i = j;
  }
  return out;
}

/** Ranked rows per group for one regular-season stage. Groups are the
 *  round-robin components inside the stage; labels come from the 2027
 *  draw for 第一轮 and from the previous round's ranks after that. */
function computeStageGroups(
  rows: LeagueRow[],
  stage: string,
): Array<{ label: string; rows: z.infer<typeof standingRowShape>[] }> {
  const stageMatches = rows.filter((r) => r.stage === stage);
  const drawOrder = new Map<string, number>();
  DRAW_GROUPS_2027.forEach((g, gi) =>
    g.teams.forEach((t, ti) => drawOrder.set(t, gi * 100 + ti)),
  );
  const stats = new Map<string, TeamStat>();
  const ensure = (team: string, abbr: string) => {
    let s = stats.get(team);
    if (!s) {
      s = {
        team, abbr, played: 0, wins: 0, losses: 0, gameWins: 0, gameLosses: 0,
        order: drawOrder.get(team) ?? 1000 + stats.size,
      };
      stats.set(team, s);
    }
    if (!s.abbr && abbr) s.abbr = abbr;
    return s;
  };
  // Connected components = groups (round robin is played inside a group).
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root) ?? root;
    parent.set(x, root);
    return root;
  };
  for (const m of stageMatches) {
    ensure(m.camp1Name, m.camp1Abbr);
    ensure(m.camp2Name, m.camp2Abbr);
    if (!parent.has(m.camp1Name)) parent.set(m.camp1Name, m.camp1Name);
    if (!parent.has(m.camp2Name)) parent.set(m.camp2Name, m.camp2Name);
    const ra = find(m.camp1Name);
    const rb = find(m.camp2Name);
    if (ra !== rb) parent.set(rb, ra);
    if (m.status !== 2) continue;
    const a = ensure(m.camp1Name, m.camp1Abbr);
    const b = ensure(m.camp2Name, m.camp2Abbr);
    a.played++; b.played++;
    a.gameWins += m.score1; a.gameLosses += m.score2;
    b.gameWins += m.score2; b.gameLosses += m.score1;
    if (m.score1 > m.score2) { a.wins++; b.losses++; }
    else if (m.score2 > m.score1) { b.wins++; a.losses++; }
  }
  const components = new Map<string, TeamStat[]>();
  for (const s of stats.values()) {
    const root = find(s.team);
    const list = components.get(root) ?? [];
    list.push(s);
    components.set(root, list);
  }
  const groups = [...components.values()].map((members) => ({
    members,
    ranked: rankGroup(members, stageMatches),
  }));

  const labelOf = (members: TeamStat[]): string | null => {
    if (stage === "常规赛第一轮") {
      const draw = DRAW_GROUPS_2027.find((g) => members.some((s) => g.teams.includes(s.team)));
      return draw?.label ?? null;
    }
    if (stage === "常规赛第二轮") {
      // S = 第一轮每组1-2名， A = 3-4名， B = 5-6名.
      const prev = computeStageGroups(rows, "常规赛第一轮");
      const prevRank = new Map<string, number>();
      for (const g of prev) for (const r of g.rows) prevRank.set(r.team, r.rank);
      const ranks = members.map((s) => prevRank.get(s.team)).filter((r) => r !== undefined);
      if (ranks.length === 0) return null;
      const avg = ranks.reduce((a, b) => a + b, 0) / ranks.length;
      return avg <= 2 ? "S组" : avg <= 4 ? "A组" : "B组";
    }
    if (stage === "常规赛第三轮") {
      const prev = computeStageGroups(rows, "常规赛第二轮");
      const prevRank = new Map<string, number>();
      for (const g of prev) for (const r of g.rows) prevRank.set(r.team, r.rank);
      const ranks = members.map((s) => prevRank.get(s.team)).filter((r) => r !== undefined);
      if (ranks.length === 0) return null;
      const avg = ranks.reduce((a, b) => a + b, 0) / ranks.length;
      return avg <= 3.5 ? "S组" : "A组";
    }
    return null;
  };

  const labeled = groups.map((g, i) => ({
    label: labelOf(g.members) ?? `第${i + 1}组`,
    hasAg: g.members.some((s) => s.team === AG_NAME),
    minOrder: Math.min(...g.members.map((s) => s.order)),
    rows: g.ranked.map((s, idx) => ({
      rank: idx + 1,
      team: s.team,
      abbr: s.abbr,
      played: s.played,
      wins: s.wins,
      losses: s.losses,
      gameWins: s.gameWins,
      gameLosses: s.gameLosses,
      net: s.gameWins - s.gameLosses,
      points: s.wins,
      rankDelta: 0,
    })),
  }));
  const labelRank = (label: string) =>
    ["第一组", "第二组", "第三组", "S组", "A组", "B组"].indexOf(label);
  labeled.sort(
    (a, b) =>
      labelRank(a.label) - labelRank(b.label) ||
      Number(b.hasAg) - Number(a.hasAg) ||
      a.minOrder - b.minOrder,
  );
  return labeled.map(({ label, rows: r }) => ({ label, rows: r }));
}


/**
 * 排名升降：当前排名与「上一比赛日结束时」的排名对比。上一比赛日 =
 * 最近一个有已结束比赛的北京时间日期之前的那张表（把最近比赛日
 * 的结果抹掉重算）。只有一个比赛日（或还没开赛）时没有可比的
 * 上一张表，全部记 0（显示 —）。比分实时进来、比赛一打完，
 * 这里随每次读取重算，箭头立刻跟着动。
 */
function withRankDeltas(
  rows: LeagueRow[],
  stage: string,
  groups: Array<{ label: string; rows: z.infer<typeof standingRowShape>[] }>,
): Array<{ label: string; rows: z.infer<typeof standingRowShape>[] }> {
  const finished = rows.filter((r) => r.stage === stage && r.status === 2);
  if (finished.length === 0) return groups;
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(d);
  const latestDay = finished.map((r) => dayKey(r.startsAt)).sort().pop() ?? "";
  if (!finished.some((r) => dayKey(r.startsAt) < latestDay)) return groups;
  const prevRows = rows.map((r) =>
    r.stage === stage && r.status === 2 && dayKey(r.startsAt) >= latestDay
      ? { ...r, status: 0, score1: 0, score2: 0 }
      : r,
  );
  const prevRank = new Map<string, number>();
  for (const g of computeStageGroups(prevRows, stage)) {
    for (const r of g.rows) prevRank.set(r.team, r.rank);
  }
  return groups.map((g) => ({
    ...g,
    rows: g.rows.map((r) => ({
      ...r,
      rankDelta: (prevRank.get(r.team) ?? r.rank) - r.rank,
    })),
  }));
}

/**
 * Return the standings, recomputed from the latest mirrored results on
 * every call (45 rows — trivial). The snapshot row is rewritten only
 * when the table actually changes (a match finished, a new stage or
 * league), so 更新于 moves exactly when the standings move and a result
 * lands in the table on the very next poll, any day, any hour.
 */
async function loadStandings(ctx: Ctx, rows: LeagueRow[]): Promise<Standings | null> {
  if (rows.length === 0) return null;
  const db = ctx.db<typeof schema>();
  const [snap] = await db.select().from(schema.standingsSnapshot).limit(1);
  const first = rows[0] as LeagueRow;
  const existing = snap
    ? standingsShape.safeParse(JSON.parse(snap.payload))
    : null;
  const stage = currentRegularStage(rows);
  if (!stage) return existing?.success ? existing.data : null;
  const groups = withRankDeltas(rows, stage, computeStageGroups(rows, stage));
  if (
    existing?.success &&
    existing.data.leagueId === first.leagueId &&
    existing.data.stage === stage &&
    JSON.stringify(existing.data.groups) === JSON.stringify(groups)
  ) {
    return existing.data;
  }
  const now = Date.now();
  const standings: Standings = {
    leagueId: first.leagueId,
    leagueName: first.leagueName,
    stage,
    updatedAt: new Date(now).toISOString(),
    groups,
  };
  const values = {
    id: 1,
    leagueId: standings.leagueId,
    stage,
    payload: JSON.stringify(standings),
    updatedAt: new Date(now),
  };
  if (snap) {
    await db.update(schema.standingsSnapshot).set(values);
  } else {
    await db.insert(schema.standingsSnapshot).values(values);
  }
  return standings;
}

async function ensureSeed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select({ id: schema.matches.id }).from(schema.matches).limit(1);
  if (existing.length > 0) return;
  await db.insert(schema.matches).values(
    KNOWN_FIXTURES.map((f) => ({
      opponent: f.opponent,
      agHome: f.agHome,
      startsAt: new Date(f.startsAt),
      stage: f.stage,
    })),
  );
}

async function runRefresh(ctx: Ctx) {
  return refreshData(ctx, SCHEDULE_REFRESH, {
    label: "赛程",
    timeoutMs: 30_000,
    fetch: (signal) => fetchKplSchedule(signal),
    save: (found) => saveKplSchedule(ctx, found),
  });
}

/**
 * How stale the cached schedule may be before a read re-pulls the KPL
 * official API inline. The page polls continuously while open, and the
 * budget keeps that near-real-time: ~8s around a live or imminent match
 * (new scores land in 每日赛果 and, once finished, 积分榜 within one
 * poll), ~25s on a match day / within two days of the next match, and
 * under a minute otherwise — schedule changes never wait hours.
 */
function stalenessBudgetMs(rows: Array<{ status: number; startsAt: Date }>): number {
  if (rows.length === 0) return 0;
  const now = Date.now();
  const liveOrImminent = rows.some((r) => {
    const dt = r.startsAt.getTime() - now;
    return (
      r.status === 1 ||
      (r.status === 0 && dt < 2 * 3600_000 && dt > -5 * 3600_000)
    );
  });
  if (liveOrImminent) return 8_000;
  const soon = rows.some(
    (r) => r.status !== 2 && r.startsAt.getTime() - now < 48 * 3600_000,
  );
  return soon ? 25_000 : 55_000;
}

export const Actions = {
  listMatches: defineAction({
    description: "列出成都AG超玩会的比赛、当前KPL联赛全部赛程比分与一二三组积分榜（KPL官网接口实时数据，打开期间持续短间隔轮询，比分一变每日赛果与积分榜立刻更新），含刷新状态。",
    request: z.object({}),
    response: z.object({
      matches: z.array(matchShape),
      league: z
        .object({ id: z.string(), name: z.string() })
        .nullable(),
      leagueMatches: z.array(leagueMatchShape),
      standings: standingsShape.nullable(),
      status: refreshStatusSchema,
    }),
    async handler(ctx) {
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      let leagueRows = await db
        .select()
        .from(schema.leagueMatches)
        .orderBy(asc(schema.leagueMatches.startsAt));
      let status = await refreshStatus(ctx, SCHEDULE_REFRESH);
      const attempted = status.attemptedAt ? Date.parse(status.attemptedAt) : 0;
      if (Date.now() - attempted > stalenessBudgetMs(leagueRows)) {
        // Serve fresh data on open: refresh inline when stale (the API
        // answers in ~1s); on failure the cache below still renders.
        try {
          status = await runRefresh(ctx);
          leagueRows = await db
            .select()
            .from(schema.leagueMatches)
            .orderBy(asc(schema.leagueMatches.startsAt));
        } catch {
          // keep cached rows + previous status
        }
      }

      const leagueMatches = leagueRows.map((r) => ({
        matchId: r.matchId,
        camp1: r.camp1Name,
        camp1Abbr: r.camp1Abbr,
        camp2: r.camp2Name,
        camp2Abbr: r.camp2Abbr,
        score1: r.score1,
        score2: r.score2,
        status: r.status,
        bo: r.bo,
        startsAt: r.startsAt.toISOString(),
        stage: r.stage,
        address: r.address,
      }));
      const first = leagueRows[0];
      const league = first
        ? {
            id: first.leagueId,
            name: first.leagueName,
          }
        : null;

      let matches: z.infer<typeof matchShape>[];
      const agRows = leagueRows.filter(
        (r) => r.camp1Name === AG_NAME || r.camp2Name === AG_NAME,
      );
      if (agRows.length > 0) {
        matches = agRows.map((r) => {
          const agHome = r.camp1Name === AG_NAME;
          const played = r.status >= 1;
          return {
            id: Number(r.matchId) || 0,
            opponent: agHome ? r.camp2Name : r.camp1Name,
            agHome,
            startsAt: r.startsAt.toISOString(),
            stage: r.leagueName ? `${r.leagueName} · ${r.stage}` : r.stage,
            scoreAg: played ? (agHome ? r.score1 : r.score2) : null,
            scoreOpp: played ? (agHome ? r.score2 : r.score1) : null,
            status: r.status,
            bo: r.bo,
            address: r.address,
          };
        });
      } else {
        const rows = await db.select().from(schema.matches).orderBy(asc(schema.matches.startsAt));
        matches = rows.map((r) => ({
          id: r.id,
          opponent: r.opponent,
          agHome: r.agHome === 1,
          startsAt: r.startsAt.toISOString(),
          stage: r.stage,
          scoreAg: r.scoreAg,
          scoreOpp: r.scoreOpp,
          status: r.scoreAg !== null ? 2 : 0,
          bo: 5,
          address: "",
        }));
      }
      const standings = await loadStandings(ctx, leagueRows);
      return { matches, league, leagueMatches, standings, status };
    },
  }),

  refreshSchedule: defineAction({
    description: "立即从KPL官网接口拉取最新赛程与比分并更新面板，同步重算积分榜；接口失败时保留已有数据。",
    request: z.object({}),
    response: z.object({ status: refreshStatusSchema }),
    async handler(ctx) {
      await ensureSeed(ctx);
      const status = await runRefresh(ctx);
      // Also recompute the standings from the fresh results so a just-
      // finished match moves the table immediately.
      const db = ctx.db<typeof schema>();
      const leagueRows = await db
        .select()
        .from(schema.leagueMatches)
        .orderBy(asc(schema.leagueMatches.startsAt));
      await loadStandings(ctx, leagueRows);
      ctx.invalidateQueries();
      return { status };
    },
  }),
} satisfies ActionsModule;

// ---- KPL official API ----

const kplLeagueSchema = z.object({
  league_id: z.string(),
  league_name: z.string(),
  status: z.number(),
  start_time: z.string(),
  end_time: z.string(),
});

const kplCampSchema = z.object({
  team_name: z.string(),
  team_abbreviation: z.string().optional().default(""),
  score: z.number().optional().default(0),
});

const kplMatchSchema = z.object({
  match_id: z.string(),
  camp1: kplCampSchema,
  camp2: kplCampSchema,
  bo: z.number().optional().default(5),
  status: z.number(),
  start_time: z.string(),
  match_address: z.string().optional().default(""),
  match_stage_desc: z.string().optional().default(""),
});

type KplSchedule = {
  league: z.infer<typeof kplLeagueSchema>;
  matches: z.infer<typeof kplMatchSchema>[];
};

async function kplGet(path: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(`${KPL_API}${path}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`KPL接口返回 ${res.status}`);
  const body = (await res.json()) as { code?: number; results?: unknown };
  if (body.code !== 200 || body.results === undefined) {
    throw new Error("KPL接口数据异常");
  }
  return body.results;
}

async function fetchKplSchedule(signal: AbortSignal): Promise<KplSchedule> {
  const leagues = z.array(kplLeagueSchema).parse(await kplGet("/leagues/open", signal));
  if (leagues.length === 0) throw new Error("KPL接口没有赛事列表");
  // Current league: the one in progress, else the next to start, else the
  // most recently finished — so the panel rolls over by itself each split.
  const league =
    leagues.find((l) => l.status === 1) ??
    leagues
      .filter((l) => l.status === 0)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))[0] ??
    leagues.slice().sort((a, b) => b.end_time.localeCompare(a.end_time))[0];
  if (!league) throw new Error("KPL接口没有当前赛事");
  const matches = z
    .array(kplMatchSchema)
    .parse(await kplGet(`/matches/open?league_id=${encodeURIComponent(league.league_id)}`, signal));
  if (matches.length === 0) throw new Error("KPL接口该赛事暂无赛程");
  return { league, matches };
}

async function saveKplSchedule(ctx: Ctx, found: KplSchedule) {
  const db = ctx.db<typeof schema>();
  const rows = found.matches.map((m) => ({
    matchId: m.match_id,
    leagueId: found.league.league_id,
    leagueName: found.league.league_name,
    camp1Name: m.camp1.team_name,
    camp1Abbr: m.camp1.team_abbreviation,
    camp2Name: m.camp2.team_name,
    camp2Abbr: m.camp2.team_abbreviation,
    score1: m.camp1.score,
    score2: m.camp2.score,
    status: m.status,
    bo: m.bo,
    // API start_time is Asia/Shanghai wall time ("2026-12-30 17:00:00").
    startsAt: new Date(`${m.start_time.replace(" ", "T")}+08:00`),
    stage: m.match_stage_desc,
    address: m.match_address,
  }));
  // Mirror only the current league; replace wholesale so reschedules,
  // new rounds and live scores land exactly as the official API has them.
  await db.delete(schema.leagueMatches);
  await db.insert(schema.leagueMatches).values(rows);
}
