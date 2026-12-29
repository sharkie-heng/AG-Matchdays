// 前端直连 KPL 官网数据接口（GitHub Pages 静态版的数据层）。
//
// 官网接口 prod.comp.smoba.qq.com/leaguesite 会回显任意 Origin 并返回
// Access-Control-Allow-Origin（2026-12-29 实测 ag-matchday.cn 与
// sharkie-heng.github.io 两个来源均可），所以浏览器可以直接跨域拉取，
// 不需要中转、也不需要定时抓取：页面打开期间按 App 里的轮询节奏
// （直播/临开赛 10 秒、平时 30 秒）实时请求，比分与积分榜随之更新。
// 积分榜计算与服务端 server/src/actions.ts 同一套规则（胜场 →
// 净胜局 → 胜负关系），只是搬到浏览器里跑；Muse 面板版仍优先走
// 服务端，服务端不可用时自动落到这里（见 data.ts）。

import type { ApiResponse } from "./api";
import type { api } from "./api";
import type { StandingRow } from "./format";

export type MatchesData = ApiResponse<typeof api, "listMatches">;

const KPL_API = "https://prod.comp.smoba.qq.com/leaguesite";
const AG_NAME = "成都AG超玩会";

interface KplRow {
  matchId: string;
  leagueId: string;
  leagueName: string;
  camp1Name: string;
  camp1Abbr: string;
  camp2Name: string;
  camp2Abbr: string;
  score1: number;
  score2: number;
  status: number;
  bo: number;
  startsAt: Date;
  stage: string;
  address: string;
}

const DRAW_GROUPS_2027: Array<{ label: string; teams: string[] }> = [
  { label: "第一组", teams: ["武汉eStarPro", "上海RNG.M", "成都AG超玩会", "长沙TES.A", "广州TTG", "北京JDG"] },
  { label: "第二组", teams: ["常山UUG", "济南RW侠", "重庆狼队", "上海EDG.M", "杭州LGD.NBW", "北京WB"] },
  { label: "第三组", teams: ["桐乡情久", "西安WE", "佛山DRG.TCG", "南通Hero久竞", "深圳DYG", "KSG"] },
];

const REGULAR_STAGES = ["常规赛第一轮", "常规赛第二轮", "常规赛第三轮"];

/** Stage the standings should show: live regular stage, else the earliest
 *  regular stage with matches still to play, else the last regular stage. */
function currentRegularStage(rows: KplRow[]): string | null {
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

function rankGroup(stats: TeamStat[], stageMatches: KplRow[]): TeamStat[] {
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
  rows: KplRow[],
  stage: string,
): Array<{ label: string; rows: StandingRow[] }> {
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
  rows: KplRow[],
  stage: string,
  groups: Array<{ label: string; rows: StandingRow[] }>,
): Array<{ label: string; rows: StandingRow[] }> {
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


// ---- 积分榜快照时间：与服务端一致，表格没变就不动「更新于」 ----
let standingsCache: { key: string; updatedAt: string } | null = null;

function computeStandings(rows: KplRow[]): MatchesData["standings"] {
  if (rows.length === 0) return null;
  const stage = currentRegularStage(rows);
  if (!stage) return null;
  const groups = withRankDeltas(rows, stage, computeStageGroups(rows, stage));
  const first = rows[0] as KplRow;
  const key = `${first.leagueId}|${stage}|${JSON.stringify(groups)}`;
  if (!standingsCache || standingsCache.key !== key) {
    standingsCache = { key, updatedAt: new Date().toISOString() };
  }
  return {
    leagueId: first.leagueId,
    leagueName: first.leagueName,
    stage,
    updatedAt: standingsCache.updatedAt,
    groups,
  };
}

// ---- KPL 官网接口（浏览器直连） ----

interface KplLeague {
  league_id: string;
  league_name: string;
  status: number;
  start_time: string;
  end_time: string;
}

interface KplMatch {
  match_id: string;
  camp1: { team_name: string; team_abbreviation?: string; score?: number };
  camp2: { team_name: string; team_abbreviation?: string; score?: number };
  bo?: number;
  status: number;
  start_time: string;
  match_address?: string;
  match_stage_desc?: string;
}

async function kplGet<T>(path: string): Promise<T> {
  const res = await fetch(`${KPL_API}${path}`, {
    signal: AbortSignal.timeout(10_000),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`KPL接口返回 ${res.status}`);
  const body = (await res.json()) as { code?: number; results?: T };
  if (body.code !== 200 || body.results === undefined) {
    throw new Error("KPL接口数据异常");
  }
  return body.results;
}

/** 实时拉取当前联赛全部赛程，组装成与服务端 listMatches 相同的形状。 */
export async function fetchKplDirect(): Promise<MatchesData> {
  const leagues = await kplGet<KplLeague[]>("/leagues/open");
  if (!Array.isArray(leagues) || leagues.length === 0) {
    throw new Error("KPL接口没有赛事列表");
  }
  const league =
    leagues.find((l) => l.status === 1) ??
    leagues
      .filter((l) => l.status === 0)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))[0] ??
    leagues.slice().sort((a, b) => b.end_time.localeCompare(a.end_time))[0];
  if (!league) throw new Error("KPL接口没有当前赛事");
  const found = await kplGet<KplMatch[]>(
    `/matches/open?league_id=${encodeURIComponent(league.league_id)}`,
  );
  if (!Array.isArray(found) || found.length === 0) {
    throw new Error("KPL接口该赛事暂无赛程");
  }
  const rows: KplRow[] = found
    .map((m) => ({
      matchId: m.match_id,
      leagueId: league.league_id,
      leagueName: league.league_name,
      camp1Name: m.camp1.team_name,
      camp1Abbr: m.camp1.team_abbreviation ?? "",
      camp2Name: m.camp2.team_name,
      camp2Abbr: m.camp2.team_abbreviation ?? "",
      score1: m.camp1.score ?? 0,
      score2: m.camp2.score ?? 0,
      status: m.status,
      bo: m.bo ?? 5,
      // 接口 start_time 是北京时间墙钟（"2026-12-30 17:00:00"）。
      startsAt: new Date(`${m.start_time.replace(" ", "T")}+08:00`),
      stage: m.match_stage_desc ?? "",
      address: m.match_address ?? "",
    }))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const nowIso = new Date().toISOString();
  return {
    matches: rows
      .filter((r) => r.camp1Name === AG_NAME || r.camp2Name === AG_NAME)
      .map((r) => {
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
      }),
    league: { id: league.league_id, name: league.league_name },
    leagueMatches: rows.map((r) => ({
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
    })),
    standings: computeStandings(rows),
    status: {
      key: "schedule",
      asOf: nowIso,
      attemptedAt: nowIso,
      running: false,
      late: false,
      runningUntil: null,
      error: null,
      items: {},
    },
  };
}
