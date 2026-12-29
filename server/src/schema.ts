import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One Chengdu AG match. starts_at is a UTC instant (ms) derived from the
// Asia/Shanghai wall time; scores stay null until the match is played.
// Seeded fallback rows; live data comes from league_matches below.
export const matches = sqliteTable("matches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  opponent: text("opponent").notNull(),
  agHome: integer("ag_home").notNull().default(1),
  startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
  stage: text("stage").notNull().default(""),
  scoreAg: integer("score_ag"),
  scoreOpp: integer("score_opp"),
});

// Standings （积分榜） snapshot, computed from league_matches results.
// Recomputed only on match days (or to catch up results finished since the
// last snapshot) — on days without matches it stays untouched. payload is
// the JSON groups/rows the client renders; single row, id = 1.
export const standingsSnapshot = sqliteTable("standings_snapshot", {
  id: integer("id").primaryKey(),
  leagueId: text("league_id").notNull(),
  stage: text("stage").notNull().default(""),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

// Every match of the current KPL league, mirrored from the official KPL
// data API (prod.comp.smoba.qq.com/leaguesite). status: 0 upcoming,
// 1 live, 2 finished. Only the current league is kept.
export const leagueMatches = sqliteTable("league_matches", {
  matchId: text("match_id").primaryKey(),
  leagueId: text("league_id").notNull(),
  leagueName: text("league_name").notNull().default(""),
  camp1Name: text("camp1_name").notNull(),
  camp1Abbr: text("camp1_abbr").notNull().default(""),
  camp2Name: text("camp2_name").notNull(),
  camp2Abbr: text("camp2_abbr").notNull().default(""),
  score1: integer("score1").notNull().default(0),
  score2: integer("score2").notNull().default(0),
  status: integer("status").notNull().default(0),
  bo: integer("bo").notNull().default(5),
  startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
  stage: text("stage").notNull().default(""),
  address: text("address").notNull().default(""),
});
