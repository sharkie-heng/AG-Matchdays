import type { ApiResponse } from "./api";
import type { api } from "./api";

export type Match = ApiResponse<typeof api, "listMatches">["matches"][number];
export type LeagueMatch = ApiResponse<typeof api, "listMatches">["leagueMatches"][number];
export type Standings = NonNullable<ApiResponse<typeof api, "listMatches">["standings"]>;
export type StandingRow = Standings["groups"][number]["rows"][number];

const TZ = "Asia/Shanghai";

export function matchup(m: Match): string {
  return m.agHome ? `成都AG超玩会 vs ${m.opponent}` : `${m.opponent} vs 成都AG超玩会`;
}

/**
 * Numeric Beijing-time parts. Month/day come from numeric fields and are
 * rendered with Arabic numerals ("1月2日", never "一月二日") — the zh-CN
 * long month format spells January as 一月 on some devices, so the date
 * text is assembled here instead of trusting the locale's month name.
 */
function beijingNumeric(iso: string): { month: number; day: number; time: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    month: Number(get("month")),
    day: Number(get("day")),
    time: `${get("hour").padStart(2, "0")}:${get("minute").padStart(2, "0")}`,
  };
}

/** "12月30日 周三 17:00" in Beijing time, Arabic numerals for the date. */
export function whenLabel(iso: string): string {
  const { month, day, time } = beijingNumeric(iso);
  const weekday = new Intl.DateTimeFormat("zh-CN", { timeZone: TZ, weekday: "short" }).format(
    new Date(iso),
  );
  return `${month}月${day}日 ${weekday} ${time}`;
}

/** "12月29日 05:05" in Beijing time, Arabic numerals for the date. */
export function monthDayTimeLabel(iso: string): string {
  const { month, day, time } = beijingNumeric(iso);
  return `${month}月${day}日 ${time}`;
}

/** Short "12/30 17:00" for widget rows. */
export function whenShort(iso: string): string {
  const { month, day, time } = beijingNumeric(iso);
  return `${month}/${day} ${time}`;
}

export interface DateParts {
  /** Arabic-numeral month, e.g. "1月" — used by 全部赛程 day headings. */
  month: string;
  /** English month abbreviation, e.g. "Jan" — used by 相关比赛 rows. */
  monthEn: string;
  day: string;
  weekday: string;
  time: string;
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Split Beijing-time parts for the date block in match rows.
 *  Day is an Arabic numeral; month is Arabic ("1月") for 全部赛程 and
 *  English ("Jan") for 相关比赛 — never "一月". */
export function dateParts(iso: string): DateParts {
  const { month, day, time } = beijingNumeric(iso);
  const weekday = new Intl.DateTimeFormat("zh-CN", { timeZone: TZ, weekday: "short" }).format(
    new Date(iso),
  );
  return {
    month: `${month}月`,
    monthEn: MONTHS_EN[month - 1] ?? `${month}`,
    day: `${day}`,
    weekday,
    time,
  };
}

/** "今天" / "明天" / "还有 5 天" by Beijing calendar date, else null when past. */
export function daysUntilLabel(iso: string, now: number): string | null {
  const dayKey = (t: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(t));
  const diff = Math.round(
    (Date.parse(dayKey(new Date(iso).getTime())) - Date.parse(dayKey(now))) / 86400_000,
  );
  if (diff < 0) return null;
  if (diff === 0) return "今天";
  if (diff === 1) return "明天";
  return `还有 ${diff} 天`;
}

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  live: boolean;
}

export function countdownTo(iso: string, now: number): Countdown {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, live: true };
  const s = Math.floor(diff / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    live: false,
  };
}

export function countdownLabel(iso: string, now: number): string {
  const c = countdownTo(iso, now);
  if (c.live) return "已开赛";
  if (c.days > 0) return `还有 ${c.days} 天 ${c.hours} 小时`;
  if (c.hours > 0) return `还有 ${c.hours} 小时 ${c.minutes} 分`;
  return `还有 ${c.minutes} 分 ${c.seconds} 秒`;
}
