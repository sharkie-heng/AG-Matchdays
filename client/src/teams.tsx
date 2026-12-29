import { useId, type CSSProperties } from "react";
import logoAg from "./assets/logos/logo-ag.webp";
import logoTes from "./assets/logos/logo-tes.webp";
import logoJdg from "./assets/logos/logo-jdg.webp";
import logoTtg from "./assets/logos/logo-ttg.webp";
import logoEstar from "./assets/logos/logo-estar.webp";
import logoRng from "./assets/logos/logo-rng.webp";
import logoKsg from "./assets/logos/logo-ksg.webp";
import logoEdgm from "./assets/logos/logo-edgm.webp";
import logoDrg from "./assets/logos/logo-drg.webp";
import logoWb from "./assets/logos/logo-wb.webp";
import logoHero from "./assets/logos/logo-hero.webp";
import logoUug from "./assets/logos/logo-uug.webp";
import logoLgd from "./assets/logos/logo-lgd.webp";
import logoQingjiu from "./assets/logos/logo-qingjiu.webp";
import logoRw from "./assets/logos/logo-rw.webp";
import logoDyg from "./assets/logos/logo-dyg.webp";
import logoWe from "./assets/logos/logo-we.webp";
import logoWolves from "./assets/logos/logo-wolves.webp";

/**
 * Team identities for the 2027 KPL春季赛第一组, from public reporting on each
 * club's support colors and slogans (see DATA-PLAN.md). Every logo is the
 * official team_icon from the KPL官网接口 (prod.comp.smoba.qq.com,
 * league 20260005, fetched 2026-12-29), bytes owned under assets/logos/ —
 * all 18 current KPL teams, so 积分榜/全部赛程 opponents show the official
 * mark too. Only a future team with no official icon yet falls back to a
 * team-color shield.
 */
export type Motif = "panda" | "armor" | "blade" | "sheep" | "star" | "crown" | "shield";

export interface TeamTheme {
  name: string;
  abbr: string;
  city: string;
  /** main team color */
  primary: string;
  /** darker shade for gradients / text on light */
  deep: string;
  /** secondary accent */
  accent: string;
  /** lettering color on the badge */
  ink: string;
  motif: Motif;
  /** team slogan （口号） */
  slogan: string;
  /** support-color label */
  colorLabel: string;
  /**
   * 相框色：logo 牌子外框的颜色，取该队官方 logo 本身的主色
   * （从 assets/logos 的官方图标采样），跟 logo 一个色。
   */
  frame: string;
  /**
   * 行背景晕染色：以 logo 色为底，但相近的队互相拉开色相/深浅
   * （如 Hero 亮金黄 vs 狼队深芥末金、几支红队深浅分档），
   * 每日赛果/赛程安排左右两边一眼分得清。相框色 frame 不动，
   * 仍跟官方 logo 一个色。
   */
  wash?: string;
  /** official logo image, when sourced */
  logo?: string;
  /** plate background behind the logo */
  plate?: string;
  /** extra display scale for logos whose artwork sits small in its file */
  logoScale?: number;
}

export const AG_TEAM: TeamTheme = {
  name: "成都AG超玩会",
  abbr: "AG",
  city: "成都",
  primary: "#e60023",
  deep: "#8f0016",
  accent: "#f5c518",
  ink: "#ffffff",
  motif: "panda",
  slogan: "心怀荣耀，勇往直前",
  colorLabel: "AG红",
  frame: "#e80000",
  logo: logoAg,
  plate: "#fff6ee",
};

const TEAMS: Record<string, TeamTheme> = {
  成都AG超玩会: AG_TEAM,
  "长沙TES.A": {
    name: "长沙TES.A",
    abbr: "TES",
    city: "长沙",
    primary: "#f04e14",
    deep: "#7a2408",
    accent: "#ffb03a",
    ink: "#ffffff",
    motif: "armor",
    slogan: "搏至无憾",
    colorLabel: "滔搏橙红",
    frame: "#db432e",
    logo: logoTes,
    plate: "#fff6ee",
  },
  北京JDG: {
    name: "北京JDG",
    abbr: "JDG",
    city: "北京",
    primary: "#d40000",
    deep: "#5c0000",
    accent: "#ff6b6b",
    ink: "#ffffff",
    motif: "blade",
    slogan: "坚定所信，京刃破晓",
    colorLabel: "京东大红",
    frame: "#c8102e",
    logo: logoJdg,
    plate: "#fff6ee",
  },
  广州TTG: {
    name: "广州TTG",
    abbr: "TTG",
    city: "广州",
    primary: "#1d9bd8",
    deep: "#075a86",
    accent: "#bdeaff",
    ink: "#ffffff",
    motif: "sheep",
    slogan: "破浪乘风，粤上巅峰",
    colorLabel: "甜甜糕蓝",
    frame: "#3e41e1",
    logo: logoTtg,
    plate: "#fff6ee",
  },
  武汉eStarPro: {
    name: "武汉eStarPro",
    abbr: "eStar",
    city: "武汉",
    primary: "#1450c8",
    deep: "#081f5c",
    accent: "#38c8ff",
    ink: "#ffffff",
    motif: "star",
    slogan: "永恒荣耀，不灭星辰",
    colorLabel: "星辰蓝",
    frame: "#1c2d65",
    logo: logoEstar,
    plate: "#fff6ee",
  },
  "上海RNG.M": {
    name: "上海RNG.M",
    abbr: "RNG.M",
    city: "上海",
    primary: "#1c1a14",
    deep: "#000000",
    accent: "#c8a165",
    ink: "#f0d47a",
    motif: "crown",
    slogan: "心怀荣耀，永不言弃",
    colorLabel: "皇家黑金",
    frame: "#b7916c",
    logo: logoRng,
    plate: "#fff6ee",
  },
};

/** The six 第一组 teams, AG first. */
export const GROUP_TEAMS: TeamTheme[] = [
  AG_TEAM,
  TEAMS["长沙TES.A"] as TeamTheme,
  TEAMS["北京JDG"] as TeamTheme,
  TEAMS["广州TTG"] as TeamTheme,
  TEAMS["武汉eStarPro"] as TeamTheme,
  TEAMS["上海RNG.M"] as TeamTheme,
];

const FALLBACK_PALETTES: Array<Pick<TeamTheme, "primary" | "deep" | "accent" | "ink">> = [
  { primary: "#6d28d9", deep: "#3b1478", accent: "#f5c518", ink: "#ffffff" },
  { primary: "#0f766e", deep: "#064e4a", accent: "#7ef0d4", ink: "#ffffff" },
  { primary: "#b45309", deep: "#71350a", accent: "#fde68a", ink: "#ffffff" },
  { primary: "#be185d", deep: "#6d0f36", accent: "#fbcfe8", ink: "#ffffff" },
  { primary: "#334155", deep: "#0f172a", accent: "#93c5fd", ink: "#ffffff" },
];

/** Official KPL官网 team_icon for every current KPL team (see header). */
const OFFICIAL_LOGOS: Record<string, string> = {
  成都AG超玩会: logoAg,
  "长沙TES.A": logoTes,
  北京JDG: logoJdg,
  广州TTG: logoTtg,
  武汉eStarPro: logoEstar,
  "上海RNG.M": logoRng,
  KSG: logoKsg,
  "上海EDG.M": logoEdgm,
  "佛山DRG.TCG": logoDrg,
  北京WB: logoWb,
  南通Hero久竞: logoHero,
  常山UUG: logoUug,
  "杭州LGD.NBW": logoLgd,
  桐乡情久: logoQingjiu,
  济南RW侠: logoRw,
  深圳DYG: logoDyg,
  西安WE: logoWe,
  重庆狼队: logoWolves,
};

/**
 * 相框色 for the teams without a full theme above: each official logo's
 * own dominant color, sampled from the owned icon files (2026-12-29) —
 * e.g. DRG 蓝、KSG 橙、EDG.M 黑、狼队/Hero/WB 金、DYG/LGD 深蓝.
 * Yellow logos are deepened a touch so the frame still reads on cream.
 */
const LOGO_FRAME_COLORS: Record<string, string> = {
  KSG: "#ff4f00",
  "上海EDG.M": "#171717",
  "佛山DRG.TCG": "#2e60f9",
  北京WB: "#e89b00",
  南通Hero久竞: "#f0a500",
  常山UUG: "#a88e60",
  "杭州LGD.NBW": "#014195",
  桐乡情久: "#d94f0e",
  济南RW侠: "#c8243f",
  深圳DYG: "#0c1f3d",
  西安WE: "#dd262a",
  重庆狼队: "#f0a500",
};

/**
 * 行背景晕染色（见 TeamTheme.wash）：18 支队以各自 logo 色为底，
 * 同色系的互相拉开——金黄组 Hero 亮金黄 / WB 琥珀 / 狼队深芥末
 * 金 / RNG 浅香槟 / UUG 橄榄古铜；红组 AG 鲜红 / WE 深砖红 /
 * JDG 覆盆子红 / RW 浅珊瑚红；橙组 TES 橙红 / 情久深锈橙 /
 * KSG 亮橘；蓝组 TTG 亮靛紫 / eStar 深藏青 / DRG 青蓝 /
 * LGD 钢蓝 / DYG 深青藏青。晕染只吃三成多浓度，深浅差最耐看。
 */
const TEAM_WASH_COLORS: Record<string, string> = {
  成都AG超玩会: "#e60023",
  "长沙TES.A": "#e4572e",
  北京JDG: "#b3123f",
  广州TTG: "#5457e8",
  武汉eStarPro: "#1e2a6e",
  "上海RNG.M": "#c2a37d",
  KSG: "#f97316",
  "上海EDG.M": "#262626",
  "佛山DRG.TCG": "#1e88c7",
  北京WB: "#d97706",
  南通Hero久竞: "#f0b429",
  常山UUG: "#85743d",
  "杭州LGD.NBW": "#38618c",
  桐乡情久: "#c2410c",
  济南RW侠: "#e5484d",
  深圳DYG: "#14506e",
  西安WE: "#9e1b1b",
  重庆狼队: "#8a6d1a",
};

export function teamTheme(name: string): TeamTheme {
  const known = TEAMS[name];
  if (known) return { ...known, wash: TEAM_WASH_COLORS[name] ?? known.frame };
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) % 997;
  const palette = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length] as (typeof FALLBACK_PALETTES)[number];
  const letters = name.replace(/[^A-Za-z]/g, "");
  const city = name.replace(/[A-Za-z.]/g, "").slice(0, 2);
  return {
    name,
    abbr: (letters.slice(0, 4) || name.slice(0, 2)).toUpperCase(),
    city,
    ...palette,
    motif: "shield",
    slogan: "KPL 战队",
    colorLabel: "队色",
    frame: LOGO_FRAME_COLORS[name] ?? palette.primary,
    wash: TEAM_WASH_COLORS[name] ?? LOGO_FRAME_COLORS[name] ?? palette.primary,
    logo: OFFICIAL_LOGOS[name],
    plate: "#fff6ee",
  };
}

function MotifIcon({ motif, accent }: { motif: Motif; accent: string }) {
  const common = { fill: accent } as const;
  switch (motif) {
    case "panda":
      return (
        <g>
          <circle cx="38" cy="26" r="7" fill="#14161a" />
          <circle cx="62" cy="26" r="7" fill="#14161a" />
          <ellipse cx="50" cy="34" rx="15" ry="12" fill="#ffffff" />
          <ellipse cx="43.5" cy="33" rx="3.6" ry="4.6" fill="#14161a" transform="rotate(-18 43.5 33)" />
          <ellipse cx="56.5" cy="33" rx="3.6" ry="4.6" fill="#14161a" transform="rotate(18 56.5 33)" />
          <circle cx="43.5" cy="32.5" r="1.3" fill="#ffffff" />
          <circle cx="56.5" cy="32.5" r="1.3" fill="#ffffff" />
          <ellipse cx="50" cy="38.5" rx="2.4" ry="1.7" fill="#14161a" />
        </g>
      );
    case "star":
      return (
        <polygon
          {...common}
          points="50,20 54.7,31.5 67,32.6 57.6,40.6 60.6,52.6 50,46 39.4,52.6 42.4,40.6 33,32.6 45.3,31.5"
        />
      );
    case "crown":
      return (
        <g>
          <polygon {...common} points="34,44 34,28 43,37 50,24 57,37 66,28 66,44" />
          <rect x="34" y="46" width="32" height="4" rx="2" {...common} />
          <circle cx="34" cy="25" r="3" {...common} />
          <circle cx="50" cy="21" r="3.2" {...common} />
          <circle cx="66" cy="25" r="3" {...common} />
        </g>
      );
    case "sheep":
      return (
        <g>
          <circle cx="40" cy="30" r="8" fill="#ffffff" />
          <circle cx="50" cy="25" r="9" fill="#ffffff" />
          <circle cx="60" cy="30" r="8" fill="#ffffff" />
          <ellipse cx="50" cy="39" rx="9" ry="8" fill="#f3e2d3" />
          <circle cx="46.5" cy="38" r="1.5" fill="#33302b" />
          <circle cx="53.5" cy="38" r="1.5" fill="#33302b" />
          <ellipse cx="50" cy="42.5" rx="2" ry="1.4" fill="#d98a94" />
        </g>
      );
    case "blade":
      return (
        <g>
          <polygon {...common} points="63,18 66,21 46,44 41,39" />
          <rect x="36" y="42" width="12" height="4" rx="2" transform="rotate(45 42 44)" fill="#ffffff" />
          <rect x="33" y="47" width="4" height="9" rx="2" transform="rotate(45 35 51)" fill="#ffffff" />
        </g>
      );
    case "armor":
      return (
        <g fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 26 L50 37 L64 26" />
          <path d="M36 38 L50 49 L64 38" opacity="0.65" />
        </g>
      );
    default:
      return (
        <path
          {...common}
          d="M50 20 L64 25 V38 C64 47 58 52 50 55 C42 52 36 47 36 38 V25 Z"
          opacity="0.9"
        />
      );
  }
}

/**
 * Team badge: official logo on a tinted plate when sourced, else an
 * original team-color shield. `size` may be responsive ({ base, sm })
 * so phone rows keep room for names while iPad/desktop logos go bigger;
 * sizing itself lives in theme.css (.ag-badge-size).
 */
export function TeamBadge({
  theme,
  size = 72,
  detailed = true,
}: {
  theme: TeamTheme;
  size?: number | { base: number; sm?: number; lg?: number; xl?: number };
  detailed?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const base = typeof size === "number" ? size : size.base;
  const sm = typeof size === "number" ? size : (size.sm ?? size.base);
  const lg = typeof size === "number" ? size : (size.lg ?? sm);
  const xl = typeof size === "number" ? size : (size.xl ?? lg);
  const sizeVars = {
    "--badge-base": `${base}px`,
    "--badge-sm": `${sm}px`,
    "--badge-lg": `${lg}px`,
    "--badge-xl": `${xl}px`,
  } as CSSProperties;
  if (theme.logo) {
    return (
      <span
        className="ag-logo-plate ag-badge-size shrink-0"
        style={{
          ...sizeVars,
          // 牌底不再近纯白：该队相框色与辅色在奶油底上两头晕染，
          // 跟行背景、小标签同一套质感；相框仍跟 logo 一个色。
          background: [
            `radial-gradient(130% 130% at 0% 0%, color-mix(in srgb, ${theme.frame} 13%, transparent), transparent 62%)`,
            `radial-gradient(130% 130% at 100% 100%, color-mix(in srgb, ${theme.accent} 12%, transparent), transparent 64%)`,
            `linear-gradient(135deg, color-mix(in srgb, ${theme.frame} 7%, #fff3e6) 0%, color-mix(in srgb, ${theme.accent} 6%, #fff0ef) 58%, color-mix(in srgb, ${theme.frame} 5%, #fff6e8) 100%)`,
          ].join(", "),
          borderColor: theme.frame,
        }}
      >
        <img
          src={theme.logo}
          alt={`${theme.name}官方logo`}
          className="h-full w-full object-contain"
          style={theme.logoScale ? { transform: `scale(${theme.logoScale})` } : undefined}
          loading="eager"
          decoding="async"
          draggable={false}
        />
      </span>
    );
  }
  const gradId = `badge-${uid}`;
  const clipId = `clip-${uid}`;
  const abbrSize =
    theme.abbr.length <= 2 ? 33 : theme.abbr.length === 3 ? 27 : theme.abbr.length === 4 ? 22 : 19;
  return (
    <svg
      width={base}
      height={Math.round(base * 1.12)}
      viewBox="0 0 100 112"
      role="img"
      aria-label={`${theme.name}徽章`}
      className="ag-badge ag-badge-size ag-badge-shield shrink-0"
      style={sizeVars}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.primary} />
          <stop offset="100%" stopColor={theme.deep} />
        </linearGradient>
        <clipPath id={clipId}>
          <path d="M50 4 L88 15 V52 C88 80 72 98 50 108 C28 98 12 80 12 52 V15 Z" />
        </clipPath>
      </defs>
      <path
        d="M50 4 L88 15 V52 C88 80 72 98 50 108 C28 98 12 80 12 52 V15 Z"
        fill={`url(#${gradId})`}
      />
      <g clipPath={`url(#${clipId})`}>
        <polygon points="-10,78 62,10 86,10 14,78" fill="#ffffff" opacity="0.10" />
        <polygon points="30,112 96,34 110,34 52,112" fill={theme.accent} opacity="0.22" />
        <rect x="0" y="86" width="100" height="26" fill="#000000" opacity="0.22" />
      </g>
      <path
        d="M50 4 L88 15 V52 C88 80 72 98 50 108 C28 98 12 80 12 52 V15 Z"
        fill="none"
        stroke={theme.accent}
        strokeWidth="2.4"
        opacity="0.9"
      />
      <path
        d="M50 10 L82 19.5 V52 C82 76 68 92 50 101 C32 92 18 76 18 52 V19.5 Z"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1"
        opacity="0.28"
      />
      {detailed && <MotifIcon motif={theme.motif} accent={theme.accent} />}
      <text
        x="50"
        y={detailed ? 80 : 66}
        textAnchor="middle"
        fontSize={detailed ? abbrSize : abbrSize + 5}
        fontWeight="900"
        fontStyle="italic"
        letterSpacing="0.5"
        fill={theme.ink}
        style={{ fontFamily: "inherit" }}
      >
        {theme.abbr}
      </text>
      {detailed && theme.city && (
        <text
          x="50"
          y="95"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="800"
          letterSpacing="4"
          fill={theme.accent}
          style={{ fontFamily: "inherit" }}
        >
          {theme.city}
        </text>
      )}
    </svg>
  );
}
