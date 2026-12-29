import { Fragment, memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { loadMatches } from "./data";
import { countdownTo, dateParts, daysUntilLabel, monthDayTimeLabel, whenLabel, type LeagueMatch, type Match, type Standings } from "./format";
import { AG_TEAM, TeamBadge, teamTheme, type TeamTheme } from "./teams";
import { QR_PATH, QR_SIZE } from "./qr";
import bannerArt from "./assets/ag-banner-2027-spring.webp";
import agVsTesPoster from "./assets/ag-vs-tes-poster.webp";
import agVsJdgPoster from "./assets/ag-vs-jdg-poster.webp";
import aYinSharkieScene from "./assets/a-yin-sharkie-q-scene.webp";
import aYinQrLogo from "./assets/a-yin-qr-logo.webp";
import logoAg from "./assets/logos/logo-ag.webp";

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/**
 * 按队色写字的颜色：深色海报上把主色向白提亮一档、保住色相
 * （AG红还是红、滔搏橙还是橙），小字也看得清；主色近黑的队
 * （如 RNG 皇家黑金）改用辅色金，不然黑字压黑底。whiteMix 是
 * 掺白的比例——名牌字掺多一点更亮，口号签名笔掺少一点，
 * 笔色更贴队色本身。
 */
function venueTextColor(theme: TeamTheme, whiteMix = 0.3): string {
  const hex = theme.primary.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r = 0, g = 0, b = 0] = channels;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (luminance < 0.06) return theme.accent;
  const bright = channels.map((c) =>
    Math.round(c * (1 - whiteMix) + 255 * whiteMix)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${bright.join("")}`;
}

/**
 * 主场 / 客场标签：只写主场、客场，前面不带 AG。颜色与同行周围
 * 标签（第一轮、城市、还有X天）完全一致——直接共用同一份队色
 * chip 样式传入，只多一个小圆点区分主客，不再单独红/蓝一套。
 */
function AgVenueTag({
  agHome,
  className,
  style,
}: {
  agHome: boolean;
  className: string;
  style?: CSSProperties;
}) {
  return (
    <span className={`${className} inline-flex items-center gap-1.5`} style={style}>
      <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-current opacity-80" aria-hidden />
      {agHome ? "主场" : "客场"}
    </span>
  );
}

/**
 * 口号 + 主场/客场共用的队色过渡底：不是一块实色，也不是两块硬拼——
 * 一条渐变从口号端流到主场/客场端。口号端是带辅色光晕的亮队色，
 * 经过主色中段，一路平滑渐深到深色端；左缘的辅色竖条也淡出融进
 * 底色里，顶上一层高光、底下一层暗影，整条像光在队色里流动。
 */
function teamGradient(theme: TeamTheme): string {
  return [
    // 左缘辅色淡出，不再是一条硬竖边
    `linear-gradient(90deg, ${theme.accent}b8 0%, transparent 30px)`,
    // 顶光 + 底影
    "linear-gradient(180deg, rgba(255,255,255,0.20), rgba(255,255,255,0) 46%, rgba(0,0,0,0.20))",
    // 口号端的辅色光晕，向右散开
    `radial-gradient(130% 190% at 6% 50%, color-mix(in srgb, ${theme.accent} 36%, transparent), transparent 58%)`,
    // 主渐变：亮队色 → 主色 → 深色 → 近黑的同色底
    `linear-gradient(96deg, color-mix(in srgb, ${theme.primary} 86%, ${theme.accent}) 0%, ${theme.primary} 30%, color-mix(in srgb, ${theme.primary} 52%, ${theme.deep}) 58%, ${theme.deep} 82%, color-mix(in srgb, ${theme.deep} 68%, #0a0406) 100%)`,
  ].join(", ");
}

/**
 * 深色/浅色模式：<html data-theme> 触发 theme.css 的深色规则。
 * 首次跟随系统，菜单里切换后记在 localStorage，下次打开沿用。
 */
export function initTheme() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem("ag-theme");
  } catch {
    stored = null;
  }
  const theme =
    stored === "dark" || stored === "light"
      ? stored
      : window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  document.documentElement.dataset.theme = theme;
}

/**
 * 网站最顶部菜单栏（海报上面）：液态玻璃胶囊条，吸顶。
 * 首页 / 相关比赛 / 每日赛果 / 赛程安排 / 积分榜锚点导航，
 * 最右深色/浅色模式切换。
 */
function TopMenu({ onSharkYin }: { onSharkYin: () => void }) {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  // 没手动选过时跟随系统深浅变化。
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem("ag-theme");
      } catch {
        stored = null;
      }
      if (stored === "dark" || stored === "light") return;
      const next = e.matches ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("ag-theme", next);
    } catch {
      // 存不了就只管这一次。
    }
  };
  // 菜单：首页 / 每日赛果 / 赛程安排 / 积分榜 / 鲨银小屋。
  // 相关比赛区块保留在首页内，只是不再占菜单位；鲨银小屋是
  // 页脚三张卡，点菜单先展开再滚过去。
  const items = [
    { id: null, label: "首页" },
    { id: "ag-daily", label: "每日赛果" },
    { id: "ag-schedule", label: "赛程安排" },
    { id: "ag-standings", label: "积分榜" },
    { id: "ag-shark-yin", label: "鲨银小屋" },
  ] as const;
  return (
    <nav aria-label="板块导航" className="ag-top-menu sticky top-2.5 z-40 mt-3 flex items-center gap-0.5 rounded-full p-1.5 sm:gap-2 sm:p-2">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          className="ag-top-menu-item min-w-0 flex-1 whitespace-nowrap rounded-full px-1 py-2 text-[13px] font-black leading-none transition active:scale-[0.96] sm:px-2 sm:py-2.5 sm:text-[15px]"
          onClick={() => {
            if (item.id === "ag-shark-yin") {
              onSharkYin();
            } else if (item.id) {
              document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
            } else {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        >
          {item.label}
        </button>
      ))}
      <button
        type="button"
        aria-label={theme === "dark" ? "切换浅色模式" : "切换深色模式"}
        aria-pressed={theme === "dark"}
        onClick={toggleTheme}
        className="ag-top-menu-item flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-[0.92] sm:h-10 sm:w-10"
      >
        {theme === "dark" ? (
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
          </svg>
        )}
      </button>
    </nav>
  );
}

export function App() {
  // 整页只按分钟走：这里的 now 只喂「还有X天 / 今天」这类按天算的
  // 标签。以前整页每秒重渲染一次（倒计时在顶层），每日赛果/赛程
  // 安排的战队图标跟着每秒被重绘，iPad 上看着就鬼畜抖动；秒级
  // 倒计时收进 NextMatch 自己里面跳，不再牵动下面的图标。
  const now = useNow(60_000);
  // 鲨银小屋（页脚三张卡）展开/收起，默认收起；菜单点它先展开再滚过去。
  const [footerOpen, setFooterOpen] = useState(false);
  const openSharkYin = () => {
    setFooterOpen(true);
    requestAnimationFrame(() =>
      document.getElementById("ag-shark-yin")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };
  // KPL官网接口实时数据：页面打开期间持续轮询，不等定时刷新。
  // 有比赛直播中/临开赛（2小时内）每10秒一轮，比分一变每日赛果
  // 立刻更新、比赛一打完积分榜立刻跟上；平时每30秒一轮盯赛程
  // 变动。服务端同节奏决定是否真去拉官方接口（直播约8秒、赛前
  // 两天内约25秒、平时约55秒），接口失败保留已有数据。
  const query = useQuery({
    queryKey: ["matches"],
    queryFn: loadMatches,
    refetchInterval: (q) => {
      const rows = q.state.data?.leagueMatches ?? [];
      const t = Date.now();
      const liveOrImminent = rows.some((m) => {
        const dt = new Date(m.startsAt).getTime() - t;
        return m.status === 1 || (m.status === 0 && dt < 2 * 3600_000 && dt > -5 * 3600_000);
      });
      return liveOrImminent ? 10_000 : 30_000;
    },
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const matches = query.data?.matches ?? [];
  const next =
    matches.find((m) => m.status === 1) ??
    matches.find((m) => m.status === 0 && new Date(m.startsAt).getTime() + 4 * 3600_000 > now);
  const upcoming = matches.filter((m) => m !== next && m.status === 0);
  const past = matches
    .filter((m) => m !== next && m.status === 2)
    .slice()
    .reverse();

  return (
    <div
      className="ag-page relative min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--text)]"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onPaste={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="ag-page-glow" aria-hidden />
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="relative mx-auto w-full max-w-[1600px] px-3 pb-12 sm:px-5 lg:px-8">
        <TopMenu onSharkYin={openSharkYin} />
        <header className="ag-rise ag-banner relative mt-3 overflow-hidden rounded-[22px] text-[#f2f3f5]">
          {/* Official 2027 KPL春季赛定妆照 (2026-12-28, KPL官方发布) as the
              banner backdrop, title over the darkened foot of the poster. */}
          <div className="relative h-[150px] sm:h-[186px] lg:h-[224px]">
            <img
              src={bannerArt}
              alt="成都AG超玩会2027 KPL春季赛定妆照"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: "50% 22%" }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(12,4,8,0.14), transparent 34%, rgba(12,4,8,0.55) 72%, rgba(8,4,6,0.88))",
              }}
              aria-hidden
            />
            <div className="absolute inset-x-0 bottom-0 px-5 pb-3 text-center sm:px-7 sm:pb-4">
              <p className="text-[11px] font-black leading-none tracking-[0.16em] text-[#ffb3bd] lg:text-[13px]">
                成都AG超玩会 · 2027 KPL春季赛
              </p>
              <h1 className="ag-banner-title mt-1 text-[34px] leading-[1.05] sm:text-[42px] lg:text-[50px]">
                比赛<span className="text-[#ff2b47]">日程</span>
              </h1>
            </div>
          </div>
          <div className="ag-ticker relative" aria-hidden>
            {/* Two identical halves, each repeated enough that one half
                alone is wider than the widest (fullscreen iPad/desktop)
                banner — with a single chunk per half the track was
                narrower than the fullscreen banner, so the right side
                sat empty black while it scrolled. AG = All Gamers. */}
            <div className="ag-ticker-track">
              {[0, 1].map((half) => (
                <span key={half} className="ag-ticker-half">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="ag-ticker-chunk">
                      成都AG超玩会 · AG ALL GAMERS · 2027 KPL春季赛 · 第一组 · 心怀荣耀，勇往直前 ·
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </header>


        {query.isPending && (
          <div className="flex flex-col items-center gap-3 py-20 text-[var(--dim)]">
            <span className="ag-spinner" aria-hidden />
            <p className="text-sm font-bold">加载赛程…</p>
          </div>
        )}
        {query.error && (
          <p className="py-16 text-center font-semibold text-[var(--dim)]">赛程没加载出来，下拉重试一下。</p>
        )}
        {query.data && matches.length === 0 && (
          <section className="ag-rise ag-schedule-list mt-5 rounded-[var(--radius)] px-5 py-12 text-center shadow-[var(--shadow-sm)]">
            <p className="text-lg font-black">还没有赛程</p>
            <p className="mt-1 text-sm text-[var(--dim)]">赛程公布后打开页面会自动同步进来。</p>
          </section>
        )}

        {query.data && matches.length > 0 && (
          <div className="mt-3.5 space-y-4">
            <div className="space-y-3">
              <div className="ag-rise" style={{ animationDelay: "60ms" }}>
                {next ? (
                  <NextMatch match={next} />
                ) : (
                  <section className="ag-hero relative overflow-hidden rounded-[var(--radius)] px-5 py-12 text-center text-[#f2f3f5]">
                    <p className="text-xl font-black">暂时没有下一场比赛</p>
                    <p className="mt-1.5 text-sm text-[#8a8f98]">新一轮赛程公布后，每周自动刷新会把它加进来。</p>
                  </section>
                )}
              </div>

            </div>

            <div className="ag-rise space-y-4" style={{ animationDelay: "180ms" }}>
              {upcoming.length > 0 && (
                <MatchSection id="ag-related" title="相关比赛" count={upcoming.length} soft>
                  {upcoming.map((m, i) => (
                    <MatchRow key={m.id} match={m} now={now} divider={i > 0} soft />
                  ))}
                </MatchSection>
              )}
              {past.length > 0 && (
                <MatchSection title="已打完" count={past.length}>
                  {past.map((m, i) => (
                    <MatchRow key={m.id} match={m} now={now} divider={i > 0} />
                  ))}
                </MatchSection>
              )}
              {upcoming.length === 0 && past.length === 0 && (
                <p className="px-1 pt-2 text-sm font-semibold text-[var(--dim)]">这一轮就这一场，后面的赛程公布后会自动加进来。</p>
              )}
            </div>

            {query.data.leagueMatches.length > 0 && (
              <DailyResults matches={query.data.leagueMatches} now={now} updatedAt={query.data.status.attemptedAt} />
            )}

            {query.data.league && query.data.leagueMatches.length > 0 && (
              <LeagueSchedule
                league={query.data.league}
                matches={query.data.leagueMatches}
                updatedAt={query.data.status.attemptedAt}
                now={now}
              />
            )}

            {query.data.standings && query.data.standings.groups.length > 0 && (
              <StandingsSection standings={query.data.standings} />
            )}


          </div>
        )}
        <SiteFooter open={footerOpen} onToggle={() => setFooterOpen((v) => !v)} />
        {/* 站尾：感谢 + 版权 + 数据来源声明，鲨银小屋收起时也保留。 */}
        <footer className="mt-8 pb-2 text-center">
          <p className="text-[13px] font-bold leading-relaxed text-[var(--dim)]">
            感谢 <span className="text-[var(--accent)]">Sharkie Muse</span>
            <span className="mx-2 opacity-50" aria-hidden>·</span>
            版权 © 2026 AG-Matchday.cn
          </p>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-[var(--dim)]">
            数据来源：KPL 官网
            <span className="mx-2 opacity-50" aria-hidden>·</span>
            非官方粉丝站
          </p>
        </footer>
      </main>
    </div>
  );
}

/**
 * 页脚三张卡一样大（等宽等高）：左边 AG 官方队标 + 液态玻璃，
 * 中间二维码（指向 https://ag-matchday.cn/，纠错等级 H，中心放
 * 用户确认的银发阿银抱小鲨鱼 Q 版贴纸），下面只放网址
 * ag-matchday.cn；右边是阿银与 Sharkie Heng 的 Q 版互动场景
 * 整框铺满、微微晃动（不要静态贴纸），名字下放「联系我」和
 * GitHub：/ 微信：联系方式。手机上三张上下排、一样宽。
 */
function SiteFooter({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <section id="ag-shark-yin" aria-label="鲨银小屋" className="mt-6 scroll-mt-[76px]">
      {/* 鲨银小屋入口条：和赛程安排/积分榜一样的展开收起，
          收起时三张卡整组收走，只留这条。 */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={open ? "收起鲨银小屋" : "展开鲨银小屋"}
        className="ag-entry-btn mb-3 flex w-full items-center justify-between gap-3 rounded-[var(--radius)] px-4 py-3 text-left shadow-[var(--shadow-sm)] transition active:scale-[0.99]"
      >
        <span className="shrink-0 text-sm font-black">鲨银小屋</span>
        <span className="ag-expand-chip flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-black leading-none">
          {open ? "收起" : "展开"}
          <svg viewBox="0 0 24 24" className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {open && (
    <footer className="grid grid-cols-1 items-stretch gap-3 sm:gap-4 md:grid-cols-3">
      {/* 左：AG 官方队标 + 液态玻璃 */}
      <section
        className="ag-footer-qr ag-footer-side ag-footer-fill ag-rise relative order-1 flex h-full min-h-[360px] md:min-h-[450px] xl:min-h-[490px] flex-col items-center justify-center gap-4 overflow-hidden rounded-[var(--radius)] px-4 py-6 text-center"
        style={{ animationDelay: "240ms" }}
        aria-label="成都AG超玩会"
      >
        {/* 填满整卡的装饰层：大队标水印 + 同心光环 + 星点爱心，
            像第三张整框铺满，不再留大片空白。 */}
        <img
          src={logoAg}
          alt=""
          aria-hidden
          className="pointer-events-none absolute -bottom-10 -right-12 w-[78%] rotate-[-10deg] opacity-[0.08]"
          loading="lazy"
        />
        <span className="ag-footer-ring left-1/2 top-[38%] aspect-square w-[112%] -translate-x-1/2 -translate-y-1/2" aria-hidden />
        <span className="ag-footer-ring ag-footer-ring-dashed left-1/2 top-[38%] aspect-square w-[92%] -translate-x-1/2 -translate-y-1/2" aria-hidden />
        <span className="ag-liquid-drop left-[7%] top-[8%] h-9 w-9" style={{ animationDelay: "0s" }} aria-hidden />
        <span className="ag-liquid-drop right-[8%] top-[14%] h-6 w-6" style={{ animationDelay: "1.1s" }} aria-hidden />
        <span className="ag-liquid-drop bottom-[12%] left-[9%] h-6 w-6" style={{ animationDelay: "2s" }} aria-hidden />
        <span className="ag-liquid-drop bottom-[20%] right-[6%] h-10 w-10" style={{ animationDelay: "0.6s" }} aria-hidden />
        <span className="ag-liquid-drop left-[16%] top-[34%] h-4 w-4" style={{ animationDelay: "1.6s" }} aria-hidden />
        <span className="ag-liquid-drop right-[15%] top-[42%] h-4 w-4" style={{ animationDelay: "2.4s" }} aria-hidden />
        <span className="ag-footer-sparkle left-[12%] top-[24%] text-[18px] text-[rgba(245,197,24,0.95)]" aria-hidden>✦</span>
        <span className="ag-footer-sparkle right-[13%] top-[30%] text-[14px] text-[rgba(255,120,150,0.95)]" style={{ animationDelay: "0.9s" }} aria-hidden>✦</span>
        <span className="ag-footer-sparkle bottom-[30%] left-[7%] text-[13px] text-[rgba(255,120,150,0.9)]" style={{ animationDelay: "1.7s" }} aria-hidden>✦</span>
        <span className="ag-float-heart left-[18%] bottom-[26%] text-[16px]" style={{ animationDelay: "0.4s" }} aria-hidden>♥</span>
        <span className="ag-float-heart right-[17%] bottom-[32%] text-[13px]" style={{ animationDelay: "2.2s" }} aria-hidden>♥</span>
        <div className="ag-liquid-orb relative z-10 flex aspect-square w-[min(80%,316px)] shrink-0 items-center justify-center rounded-full">
          <img
            src={logoAg}
            alt="成都AG超玩会官方队标"
            className="relative h-[70%] w-[70%] object-contain drop-shadow-[0_10px_22px_rgba(180,20,45,0.4)]"
            loading="lazy"
          />
        </div>
        <div className="relative z-10 min-w-0">
          <p className="text-[26px] font-black leading-tight xl:text-[30px]">成都AG超玩会</p>
          <p className="mt-2 text-[15px] font-bold leading-snug text-[var(--dim)] xl:text-base">
            心怀荣耀，勇往直前
          </p>
          <p className="mt-2.5 text-[12px] font-black tracking-[0.36em] text-[var(--accent)]">
            ALL GAMERS
          </p>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <span className="ag-footer-chip">2027 KPL春季赛</span>
            <span className="ag-footer-chip">第一组</span>
          </div>
        </div>
      </section>
      {/* 中：二维码 + 网址 */}
      <section
        className="ag-footer-qr ag-footer-qr-fill ag-rise relative order-2 flex h-full min-h-[360px] md:min-h-[450px] xl:min-h-[490px] w-full flex-col items-center justify-center overflow-hidden rounded-[var(--radius)] px-4 py-6 text-center"
        style={{ animationDelay: "300ms" }}
      >
        {/* 粉色光环 + 星点爱心填满二维码四周，码本身放大到近满宽。 */}
        <span className="ag-footer-ring left-1/2 top-[42%] aspect-square w-[118%] -translate-x-1/2 -translate-y-1/2" aria-hidden />
        <span className="ag-footer-ring ag-footer-ring-dashed left-1/2 top-[42%] aspect-square w-[98%] -translate-x-1/2 -translate-y-1/2" aria-hidden />
        <span className="ag-liquid-drop left-[6%] top-[7%] h-8 w-8" style={{ animationDelay: "0.3s" }} aria-hidden />
        <span className="ag-liquid-drop right-[7%] top-[11%] h-6 w-6" style={{ animationDelay: "1.4s" }} aria-hidden />
        <span className="ag-liquid-drop bottom-[10%] left-[8%] h-6 w-6" style={{ animationDelay: "2.1s" }} aria-hidden />
        <span className="ag-liquid-drop bottom-[16%] right-[6%] h-9 w-9" style={{ animationDelay: "0.9s" }} aria-hidden />
        <span className="ag-footer-sparkle left-[11%] top-[22%] text-[17px] text-[rgba(245,197,24,0.95)]" aria-hidden>✦</span>
        <span className="ag-footer-sparkle right-[11%] top-[26%] text-[14px] text-[rgba(255,110,145,0.95)]" style={{ animationDelay: "1.1s" }} aria-hidden>✦</span>
        <span className="ag-float-heart left-[14%] bottom-[24%] text-[16px]" style={{ animationDelay: "0.8s" }} aria-hidden>♥</span>
        <span className="ag-float-heart right-[14%] bottom-[30%] text-[13px]" style={{ animationDelay: "2.6s" }} aria-hidden>♥</span>
        <p className="relative z-10 mb-4 flex items-center gap-2.5 text-[15px] leading-none" aria-hidden>
          <span className="text-[rgba(255,110,145,0.95)]">♥</span>
          <span className="text-[rgba(245,197,24,0.95)]">✦</span>
          <span className="text-[rgba(255,110,145,0.95)]">♥</span>
        </p>
        <a
          href="https://ag-matchday.cn/"
          target="_blank"
          rel="noreferrer"
          aria-label="AG Matchday 网站二维码，扫码或点按打开 ag-matchday.cn"
          className="relative z-10 block w-[min(84%,340px)] rounded-[22px] bg-white p-3 shadow-[0_18px_40px_-14px_rgba(160,30,70,0.55)] ring-1 ring-[rgba(255,170,190,0.65)]"
        >
          <svg
            viewBox={`-2 -2 ${QR_SIZE + 4} ${QR_SIZE + 4}`}
            className="block aspect-square h-auto w-full"
            aria-hidden
          >
            <rect x="-2" y="-2" width={QR_SIZE + 4} height={QR_SIZE + 4} fill="#ffffff" />
            {/* 粉红色码点，参考阿银的红贝雷帽/粉色调；够深保证扫码对比度 */}
            <path d={QR_PATH} fill="#d61c4e" />
          </svg>
          <img
            src={aYinQrLogo}
            alt=""
            aria-hidden
            className="absolute left-1/2 top-1/2 aspect-square w-[20%] -translate-x-1/2 -translate-y-1/2 rounded-[22%] object-cover ring-4 ring-white"
          />
        </a>
        <a
          href="https://ag-matchday.cn/"
          target="_blank"
          rel="noreferrer"
          className="ag-footer-url relative z-10 mt-5 rounded-full px-6 py-2.5 text-xl font-black leading-tight tracking-wide xl:text-2xl"
        >
          AG-Matchday.cn
        </a>
      </section>

      {/* 右：阿银 × Sharkie Heng Q 版互动场景，整框铺满、微微动 */}
      <section
        className="ag-rise relative order-3 h-full min-h-[360px] md:min-h-[450px] xl:min-h-[490px] overflow-hidden rounded-[var(--radius)] shadow-[0_16px_36px_-18px_rgba(120,70,60,0.55)] ring-1 ring-white/50"
        style={{ animationDelay: "360ms" }}
        aria-label="A Yin 与 Sharkie Heng"
      >
        <img
          src={aYinSharkieScene}
          alt="Q 版银发阿银戴着红贝雷帽和 AG 发卡，贴脸抱着戴红围巾、拿向日葵的小鲨鱼 Sharkie Heng"
          className="ag-footer-scene-img absolute inset-0 h-full w-full object-cover object-[50%_42%]"
          loading="lazy"
        />
        <span className="ag-float-heart left-[14%] bottom-[40%] text-[15px]" style={{ animationDelay: "0s" }} aria-hidden>♥</span>
        <span className="ag-float-heart left-[46%] bottom-[44%] text-[11px]" style={{ animationDelay: "1.6s" }} aria-hidden>♥</span>
        <span className="ag-float-heart right-[16%] bottom-[38%] text-[17px]" style={{ animationDelay: "3.1s" }} aria-hidden>♥</span>
        <span className="ag-footer-sparkle left-[10%] top-[12%] text-[13px] text-white/90" aria-hidden>✦</span>
        <span className="ag-footer-sparkle right-[12%] top-[16%] text-[11px] text-[rgba(245,197,24,0.95)]" aria-hidden>✦</span>
        <div className="ag-footer-scene-scrim absolute inset-0" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 px-3 pb-4 pt-8 text-center text-white">
          <p className="whitespace-nowrap text-[clamp(15px,1.8vw,21px)] font-black leading-none tracking-wide drop-shadow-[0_2px_10px_rgba(60,20,25,0.65)]">
            A Yin <span className="text-[#ffb3c0]">×</span> Sharkie Heng
          </p>
          <p className="mt-2.5 text-[13px] font-black leading-none tracking-[0.3em] drop-shadow-[0_2px_8px_rgba(60,20,25,0.7)]">
            联系我
          </p>
          <div className="mt-2 flex flex-col items-center justify-center gap-1.5">
            <span className="ag-footer-chip ag-footer-chip-on-photo">GitHub：sharkie-heng</span>
            <span className="ag-footer-chip ag-footer-chip-on-photo">微信：Sharkie_Heng</span>
          </div>
        </div>
      </section>
    </footer>
      )}
    </section>
  );
}

function SectionTitle({
  title,
  count,
  updatedLabel,
}: {
  title: string;
  count?: string;
  updatedLabel?: string | null;
}) {
  return (
    <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pb-2.5 pt-1.5">
      <span className="inline-block h-5 w-1.5 shrink-0 -skew-x-12 rounded-sm bg-[var(--accent)]" aria-hidden />
      <span className="shrink-0 text-lg font-black leading-none">{title}</span>
      {count && (
        <span className="ag-expand-chip min-w-0 translate-y-[1px] rounded-full px-3.5 py-[7px] text-[13px] font-black leading-none">{count}</span>
      )}
      {updatedLabel && (
        <span className="ag-glass-pill ml-auto inline-flex shrink-0 translate-y-[1px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-[7px] text-[13px] font-semibold leading-none tabular-nums text-[var(--dim)]">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#2f9e44]" aria-hidden />
          更新于 {updatedLabel}
        </span>
      )}
    </h2>
  );
}

/**
 * Team slogan tag: a slanted esports ribbon in the team's own colors
 * (flowing teamGradient, bright accent-lit end easing into the deep
 * end), lettered in the same signature hand as the poster — AG in
 * 刘建毛草绕笔行草， opponents in 之芒行书 — enlarged so the handwriting
 * stays readable at row size. Row ink stays light on the team ribbon;
 * the team-color pen is for the poster signature below.
 */
function SloganTag({ theme, variant }: { theme: TeamTheme; variant: "hero" | "row" | "atlas" }) {
  const signClass = theme.name === AG_TEAM.name ? "ag-slogan-sign-ag" : "ag-slogan-sign-opp";
  const style: CSSProperties = {
    background: teamGradient(theme),
    // 口号字色也按队色：墨色里掺一档辅色，在队色渐变底上仍读得清。
    color: `color-mix(in srgb, ${theme.ink} 78%, ${theme.accent})`,
    textShadow: "0 1px 6px rgba(0,0,0,0.45)",
    boxShadow: `0 4px 14px ${theme.primary}59, inset 0 1px 0 rgba(255,255,255,0.18)`,
  };
  if (variant === "atlas") {
    return (
      <span
        className={`${signClass} flex min-h-[38px] w-full items-center justify-center rounded-lg px-1.5 py-1.5 text-center text-[15px] leading-snug sm:min-h-9 sm:text-base`}
        style={style}
      >
        {theme.slogan}
      </span>
    );
  }
  return (
    <span
      className={`${signClass} mx-0.5 inline-flex -skew-x-6 items-center rounded-md ${
        variant === "hero"
          ? "whitespace-nowrap px-3 py-1 text-base leading-[1.2] sm:px-3.5 sm:text-lg"
          : "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap px-2 py-0.5 text-[13px] leading-[1.2] sm:px-2.5 sm:text-[15px]"
      }`}
      style={style}
    >
      <span className="inline-block skew-x-6">{theme.slogan}</span>
    </span>
  );
}


const matchDayKey = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date(iso));

type MatchDay = { key: string; label: string; items: LeagueMatch[] };

function groupMatchDays(matches: LeagueMatch[]): MatchDay[] {
  const days: MatchDay[] = [];
  for (const m of matches) {
    const key = matchDayKey(m.startsAt);
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(m);
    else {
      const parts = dateParts(m.startsAt);
      days.push({ key, label: `${parts.month}${parts.day}日 ${parts.weekday}`, items: [m] });
    }
  }
  return days;
}

function teamNamesOf(matches: LeagueMatch[]): string[] {
  const names: string[] = [];
  for (const m of matches) {
    for (const name of [m.camp1, m.camp2]) {
      if (!names.includes(name)) names.push(name);
    }
  }
  // AG 排最前，其余按赛程里出现的顺序。
  return names.sort((a, b) =>
    a === "成都AG超玩会" ? -1 : b === "成都AG超玩会" ? 1 : 0,
  );
}

function filterMatches(matches: LeagueMatch[], dateSel: string, teamSel: string): LeagueMatch[] {
  return matches.filter(
    (m) =>
      (dateSel === "all" || matchDayKey(m.startsAt) === dateSel) &&
      (teamSel === "all" || m.camp1 === teamSel || m.camp2 === teamSel),
  );
}

/**
 * 筛选按键：点「日期」「战队」按钮展开选项面板，点选即筛、面板收起。
 * 每日赛果与赛程安排共用，液态玻璃风。
 */
function MatchFilterBar({
  labelPrefix,
  days,
  dateSel,
  onDate,
  teams,
  teamSel,
  onTeam,
  showClear,
  onClear,
}: {
  labelPrefix: string;
  days: MatchDay[];
  dateSel: string;
  onDate: (value: string) => void;
  teams: string[];
  teamSel: string;
  onTeam: (value: string) => void;
  showClear: boolean;
  onClear: () => void;
}) {
  const [open, setOpen] = useState<"date" | "team" | null>(null);
  const dateLabel =
    dateSel === "all" ? "全部日期" : (days.find((d) => d.key === dateSel)?.label ?? "全部日期");
  const chipClass = (selected: boolean) =>
    `flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-black leading-none transition active:scale-[0.95] ${
      selected ? "ag-filter-chip-on" : "ag-filter-chip"
    }`;
  const filterButton = (
    kind: "date" | "team",
    label: string,
    value: string,
    active: boolean,
  ) => (
    <button
      type="button"
      aria-expanded={open === kind}
      aria-label={`${labelPrefix}按${label}筛选，当前${value}`}
      onClick={() => setOpen(open === kind ? null : kind)}
      className={`ag-filter-btn flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] font-black leading-none transition active:scale-[0.97] sm:text-sm ${
        active ? "ag-filter-btn-on" : ""
      }`}
    >
      <span className="shrink-0 text-[var(--dim)]">{label}</span>
      <span className="truncate">{value}</span>
      <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 shrink-0 transition-transform ${open === kind ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        {filterButton("date", "日期", dateLabel, dateSel !== "all")}
        {filterButton("team", "战队", teamSel === "all" ? "全部战队" : teamSel, teamSel !== "all")}
        {showClear && (
          <button
            type="button"
            aria-label={`${labelPrefix}清除筛选`}
            onClick={() => {
              onClear();
              setOpen(null);
            }}
            className="ag-expand-chip shrink-0 rounded-full px-3 py-2.5 text-[13px] font-black leading-none transition active:scale-[0.95]"
          >
            清除
          </button>
        )}
      </div>
      {open === "date" && (
        <div className="ag-filter-panel mt-2 flex flex-wrap gap-2 rounded-[20px] p-3" role="group" aria-label={`${labelPrefix}选择日期`}>
          <button
            type="button"
            aria-pressed={dateSel === "all"}
            className={chipClass(dateSel === "all")}
            onClick={() => {
              onDate("all");
              setOpen(null);
            }}
          >
            全部日期
          </button>
          {days.map((d) => (
            <button
              key={d.key}
              type="button"
              aria-pressed={dateSel === d.key}
              className={`${chipClass(dateSel === d.key)} tabular-nums`}
              onClick={() => {
                onDate(d.key);
                setOpen(null);
              }}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}
      {open === "team" && (
        <div className="ag-filter-panel mt-2 flex flex-wrap gap-2 rounded-[20px] p-3" role="group" aria-label={`${labelPrefix}选择战队`}>
          <button
            type="button"
            aria-pressed={teamSel === "all"}
            className={chipClass(teamSel === "all")}
            onClick={() => {
              onTeam("all");
              setOpen(null);
            }}
          >
            全部战队
          </button>
          {teams.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={teamSel === name}
              className={chipClass(teamSel === name)}
              onClick={() => {
                onTeam(name);
                setOpen(null);
              }}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: teamTheme(name).frame }}
                aria-hidden
              />
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 每日赛果：KPL 官网接口（matches/open）每场都带 status 与比分
 * （0 未开始 / 1 进行中 / 2 已结束），这里按北京时间的比赛日分组
 * 显示。默认落在今天（没比赛就落最近一个已打的比赛日，还没开赛
 * 就落下一个比赛日），可以前后翻比赛日看往日赛果。日期阿拉伯数字。
 * 放在相关比赛下面，直接展开不用收起。
 */
function DailyResults({ matches, now, updatedAt }: { matches: LeagueMatch[]; now: number; updatedAt: string | null }) {
  const days = groupMatchDays(matches);
  const todayKey = matchDayKey(new Date(now).toISOString());
  const todayIndex = days.findIndex((d) => d.key === todayKey);
  const lastPastIndex = days.reduce((acc, d, i) => (d.key < todayKey ? i : acc), -1);
  const defaultIndex = todayIndex >= 0 ? todayIndex : lastPastIndex >= 0 ? lastPastIndex : 0;
  // 筛选：日期默认落在默认比赛日（null），可切全部日期/任意几月几号；
  // 战队默认全部。选了战队而当前日期没它的比赛时，自动切全部日期。
  const [dateSel, setDateSel] = useState<string | null>(null);
  const [teamSel, setTeamSel] = useState("all");
  const effectiveDate = dateSel ?? days[defaultIndex]?.key ?? "all";
  if (days.length === 0) return null;
  const filtered = filterMatches(matches, effectiveDate, teamSel);
  const groups = groupMatchDays(filtered);
  const index = days.findIndex((d) => d.key === effectiveDate);
  const day = index >= 0 ? days[index] : undefined;
  const live = filtered.filter((m) => m.status === 1).length;
  const relation =
    day && day.key === todayKey ? "今天" : day && day.key < todayKey ? "往日赛果" : null;
  const headerLabel =
    effectiveDate === "all"
      ? teamSel === "all"
        ? "全部日期"
        : teamSel
      : `${day?.label ?? ""}${teamSel === "all" ? "" : ` · ${teamSel}`}`;
  const updatedLabel = updatedAt
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date(updatedAt))
    : null;
  const onTeam = (team: string) => {
    setTeamSel(team);
    if (
      team !== "all" &&
      effectiveDate !== "all" &&
      filterMatches(matches, effectiveDate, team).length === 0
    ) {
      setDateSel("all");
    }
  };
  // 昨天/明天不写字，只用左右箭头：椭圆标签形状不变，颜色与
  // 展开/收起、计数标签统一（浅粉底深红字），尺寸收小一档，
  // 跟计数标签同高。无障碍标签保留。全部日期时左箭头落最后一天、
  // 右箭头落第一天。
  const navButton =
    "ag-expand-chip flex h-8 w-14 shrink-0 items-center justify-center rounded-full transition enabled:active:scale-[0.94] disabled:opacity-45";
  return (
    <section id="ag-daily" aria-label="每日赛果" className="ag-rise scroll-mt-[76px]" style={{ animationDelay: "200ms" }}>
      <SectionTitle title="每日赛果" updatedLabel={updatedLabel} />
      <MatchFilterBar
        labelPrefix="每日赛果"
        days={days}
        dateSel={effectiveDate}
        onDate={setDateSel}
        teams={teamNamesOf(matches)}
        teamSel={teamSel}
        onTeam={onTeam}
        showClear={teamSel !== "all" || dateSel !== null}
        onClear={() => {
          setDateSel(null);
          setTeamSel("all");
        }}
      />
      <div className="mb-3 mt-2.5 flex items-center justify-between gap-2 px-1">
        <button
          type="button"
          className={navButton}
          disabled={index === 0}
          aria-label="看昨天的赛果"
          onClick={() => setDateSel(days[index === -1 ? days.length - 1 : index - 1]?.key ?? null)}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <p className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-center">
          <span className="whitespace-nowrap text-[15px] font-black leading-none tracking-wide tabular-nums sm:text-base">{headerLabel}</span>
          <span className="text-xs font-bold text-[var(--dim)]">{filtered.length} 场</span>
          {(live > 0 || relation) && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-black leading-none ${
                live > 0
                  ? "ag-red-chip"
                  : day?.key === todayKey
                    ? "ag-gold-chip"
                    : "ag-soft-chip"
              }`}
            >
              {live > 0 ? "直播中" : relation}
            </span>
          )}
        </p>
        <button
          type="button"
          className={navButton}
          disabled={index === days.length - 1}
          aria-label="看明天的赛果"
          onClick={() => setDateSel(days[index === -1 ? 0 : index + 1]?.key ?? null)}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      </div>
      {filtered.length === 0 ? (
        <p className="ag-filter-panel rounded-[20px] px-5 py-8 text-center text-sm font-bold text-[var(--dim)]">
          这个筛选下没有比赛，换个日期或战队看看。
        </p>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <div key={group.key}>
              {groups.length > 1 && (
                <h3 className="flex items-center gap-2 px-1 pb-1.5 text-sm font-black">
                  {group.label}
                  <span className="text-xs font-bold text-[var(--dim)]">{group.items.length} 场</span>
                  {group.key === todayKey && (
                    <span className="ag-gold-chip rounded-full px-2 py-px text-[11px] font-black">今天</span>
                  )}
                  {group.items.some((m) => m.status === 1) && (
                    <span className="ag-red-chip rounded-full px-2 py-px text-[11px] font-black">直播中</span>
                  )}
                </h3>
              )}
              {/* 每场一张独立卡片：圆角描边 + 行距分开，不再连成一片。 */}
              <ul className="space-y-2.5 sm:space-y-3">
                {group.items.map((m) => (
                  <LeagueRow key={m.matchId} match={m} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
/**
 * 全部赛程：当前联赛所有队伍还没打完的赛程，直连 KPL 官网接口
 * （服务端镜像，直播中每 30 秒自动刷新）。打过的比赛不留——
 * 已结束的从这里拿掉，赛果去相关比赛下面的每日赛果看；进行中的保留。
 * 默认收起，只留「展开」按钮；点开才展开，点收起全部收走。
 */
function LeagueSchedule({
  league,
  matches,
  updatedAt,
  now,
}: {
  league: { id: string; name: string };
  matches: LeagueMatch[];
  updatedAt: string | null;
  now: number;
}) {
  const [expanded, setExpanded] = useState(false);
  // 筛选：日期/战队默认全部，点按键展开选项选。
  const [dateSel, setDateSel] = useState("all");
  const [teamSel, setTeamSel] = useState("all");
  // 打过的比赛不留：已结束（status 2）的不进全部赛程。
  const remaining = matches.filter((m) => m.status !== 2);
  const allDays = groupMatchDays(remaining);
  const filtered = filterMatches(remaining, dateSel, teamSel);
  const days = groupMatchDays(filtered);
  const onTeam = (team: string) => {
    setTeamSel(team);
    if (
      team !== "all" &&
      dateSel !== "all" &&
      filterMatches(remaining, dateSel, team).length === 0
    ) {
      setDateSel("all");
    }
  };
  // 收起时全部赛程都收走，只留「展开」按钮；点开才显示全部比赛日。
  const visibleDays = expanded ? days : [];
  const sectionRef = useRef<HTMLElement>(null);
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (!next) {
      // 收起后滚回按钮处，不然页面会停在已经收走的位置。
      requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };
  const updatedLabel = updatedAt
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date(updatedAt))
    : null;
  const todayKey = matchDayKey(new Date(now).toISOString());
  return (
    <section ref={sectionRef} id="ag-schedule" aria-label="赛程安排" className="ag-rise scroll-mt-[76px]" style={{ animationDelay: "140ms" }}>
      {expanded && (
        <SectionTitle
          title="赛程安排"
          count={`${league.name} · 剩 ${allDays.length} 个比赛日，${remaining.length} 场比赛`}
          updatedLabel={updatedLabel}
        />
      )}
      {/* In-site entry for the KPL official API data: expands the full
          schedule here, no external link. */}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={expanded}
        aria-label={expanded ? "收起赛程安排" : `展开赛程安排，剩 ${allDays.length} 个比赛日，${remaining.length} 场比赛`}
        className="ag-entry-btn mb-3 flex w-full items-center justify-between gap-3 rounded-[var(--radius)] px-4 py-3 text-left shadow-[var(--shadow-sm)] transition active:scale-[0.99]"
      >
        <span className="shrink-0 text-sm font-black">赛程安排</span>
        <span className="ag-expand-chip flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-black leading-none">
          {expanded ? "收起" : "展开"}
          <svg viewBox="0 0 24 24" className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {expanded && (
        <MatchFilterBar
          labelPrefix="赛程安排"
          days={allDays}
          dateSel={dateSel}
          onDate={setDateSel}
          teams={teamNamesOf(remaining)}
          teamSel={teamSel}
          onTeam={onTeam}
          showClear={teamSel !== "all" || dateSel !== "all"}
          onClear={() => {
            setDateSel("all");
            setTeamSel("all");
          }}
        />
      )}
      {expanded && filtered.length === 0 && (
        <p className="ag-filter-panel rounded-[20px] px-5 py-8 text-center text-sm font-bold text-[var(--dim)]">
          这个筛选下没有比赛，换个日期或战队看看。
        </p>
      )}
      <div className="space-y-3">
        {visibleDays.map((day) => (
          <div key={day.key} className="scroll-mt-3">
            <h3 className="flex items-center gap-2 px-1 pb-1.5 text-sm font-black">
              {day.label}
              <span className="text-xs font-bold text-[var(--dim)]">{day.items.length} 场</span>
              {day.key === todayKey && (
                <span className="ag-gold-chip rounded-full px-2 py-px text-[11px] font-black">今天</span>
              )}
              {day.items.some((m) => m.status === 1) && (
                <span className="ag-red-chip rounded-full px-2 py-px text-[11px] font-black">直播中</span>
              )}
            </h3>
            <ul className="space-y-2.5 sm:space-y-3">
              {day.items.map((m) => (
                <LeagueRow key={m.matchId} match={m} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {expanded && (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={expanded}
          aria-label="收起赛程安排"
          className="ag-entry-btn mt-3 w-full rounded-[var(--radius)] py-3 text-sm font-black text-[var(--accent)] shadow-[var(--shadow-sm)] transition active:scale-[0.99]"
        >
          收起
        </button>
      )}
    </section>
  );
}


// memo + 逐字段比较：30 秒轮询每次都换新对象，没变的行不重渲染，
// 两队图标静止不动；比分/状态真变了才更新那一行。
const LeagueRow = memo(
  function LeagueRow({ match }: { match: LeagueMatch }) {
  const parts = dateParts(match.startsAt);
  const isAg = match.camp1 === "成都AG超玩会" || match.camp2 === "成都AG超玩会";
  const live = match.status === 1;
  const finished = match.status === 2;
  // KPL 赛程主队在前：camp1 主场、camp2 客场，两队队名下面
  // 各带一行小字标明；左边时间牌与展开/计数标签统一浅粉深红。
  const theme1 = teamTheme(match.camp1);
  const theme2 = teamTheme(match.camp2);
  const loser1 = finished && match.score1 < match.score2;
  const loser2 = finished && match.score2 < match.score1;
  return (
    <li
      className={`ag-league-row relative overflow-hidden px-4 pb-3.5 pt-4 sm:px-7 sm:pb-4 sm:pt-5 ${
        isAg ? "ag-league-row-ag" : ""
      } ${live ? "ag-league-row-live" : ""}`}
      // 行背景左右两边的颜色按各自战队 logo 的颜色走，但用 wash
      // （以 logo 采样色 frame 为底、相近队色互相拉开色相/深浅的
      // 晕染色，如 Hero 亮金黄 vs 狼队深芥末金），不用
      // primary/accent——非第一组战队那两个是兜底调色，跟 logo
      // 对不上。光晕也同色，整边一个色；logo 相框仍是 frame。
      style={{ "--team1": theme1.wash ?? theme1.frame, "--team1-accent": theme1.wash ?? theme1.frame, "--team2": theme2.wash ?? theme2.frame, "--team2-accent": theme2.wash ?? theme2.frame } as CSSProperties}
    >
      {/* 左右队色竖条（同相关比赛左边那根）：左缘主场队色、
          右缘客场队色，竖向渐变 + 同色微光；AG 那侧保留红金条。 */}
      {match.camp1 === "成都AG超玩会" ? (
        <span className="ag-row-bar absolute inset-y-0 left-0 w-1.5" aria-hidden />
      ) : (
        <span
          className="absolute inset-y-0 left-0 w-1.5"
          style={{
            background: `linear-gradient(180deg, color-mix(in srgb, ${theme1.wash ?? theme1.frame} 62%, #ffffff), ${theme1.wash ?? theme1.frame})`,
            boxShadow: `2px 0 12px color-mix(in srgb, ${theme1.wash ?? theme1.frame} 45%, transparent)`,
          }}
          aria-hidden
        />
      )}
      {match.camp2 === "成都AG超玩会" ? (
        <span className="ag-row-bar absolute inset-y-0 right-0 w-1.5" aria-hidden />
      ) : (
        <span
          className="absolute inset-y-0 right-0 w-1.5"
          style={{
            background: `linear-gradient(180deg, color-mix(in srgb, ${theme2.wash ?? theme2.frame} 62%, #ffffff), ${theme2.wash ?? theme2.frame})`,
            boxShadow: `-2px 0 12px color-mix(in srgb, ${theme2.wash ?? theme2.frame} 45%, transparent)`,
          }}
          aria-hidden
        />
      )}
      {/* 时间牌和状态牌跨队名行 + 小字行两行、按整行高度垂直居中，
          不再只跟队名行居中贴在上半截；行上边距也加大一档。
          左右留白对称：行内边距两边同为 px-4 / sm:px-7，时间牌与
          状态牌同宽，时间牌不再贴着左缘。 */}
      <div className="relative grid grid-cols-[44px_minmax(0,1fr)_38px_minmax(0,1fr)_44px] items-center gap-x-1 gap-y-1.5 sm:grid-cols-[64px_minmax(0,1fr)_68px_minmax(0,1fr)_64px] sm:gap-x-2.5">
        <span className="ag-expand-chip ag-time-chip row-span-2 self-center whitespace-nowrap text-center text-[13px] font-black leading-none tabular-nums sm:text-base">{parts.time}</span>
        {/* Phone: big logo over the name, centered; sm+: name + logo in a row. */}
        <span className="flex min-w-0 flex-col items-center gap-1 sm:flex-row sm:justify-end sm:gap-2.5">
          <span className="order-2 flex min-w-0 flex-col items-center gap-0.5 sm:order-1 sm:items-end">
            <span className={`whitespace-nowrap text-center text-[11px] font-black leading-tight sm:text-right sm:text-[17px] ${loser1 ? "text-[var(--dim)]" : ""}`}>{match.camp1}</span>
            <span className="text-[10px] font-bold leading-none tracking-[0.2em] text-[var(--dim)] sm:text-[11px]">主场</span>
          </span>
          {/* 队色光晕走牌子的 box-shadow（--badge-glow），不用
              drop-shadow 滤镜：滤镜会给图标单独建离屏层，iPad
              滚动/重绘时图标就抖。 */}
          <span
            className="order-1 flex sm:order-2"
            style={{ "--badge-glow": `color-mix(in srgb, ${theme1.frame} 38%, transparent)` } as CSSProperties}
          >
            <TeamBadge theme={theme1} size={{ base: 44, sm: 46 }} />
          </span>
        </span>
        <span
          className={`ag-score-chip whitespace-nowrap rounded-[10px] px-0.5 py-1 text-center font-black tabular-nums ${
            live
              ? "ag-score-live text-base sm:text-xl"
              : finished
                ? "ag-score-finished text-base sm:text-xl"
                : "ag-score-vs text-[13px] italic sm:text-base"
          }`}
        >
          {live || finished ? `${match.score1} : ${match.score2}` : "VS"}
        </span>
        <span className="flex min-w-0 flex-col items-center gap-1 sm:flex-row sm:gap-2.5">
          <span
            className="flex"
            style={{ "--badge-glow": `color-mix(in srgb, ${theme2.frame} 38%, transparent)` } as CSSProperties}
          >
            <TeamBadge theme={theme2} size={{ base: 44, sm: 46 }} />
          </span>
          <span className="flex min-w-0 flex-col items-center gap-0.5 sm:items-start">
            <span className={`whitespace-nowrap text-center text-[11px] font-black leading-tight sm:text-left sm:text-[17px] ${loser2 ? "text-[var(--dim)]" : ""}`}>{match.camp2}</span>
            <span className="text-[10px] font-bold leading-none tracking-[0.2em] text-[var(--dim)] sm:text-[11px]">客场</span>
          </span>
        </span>
        {/* 状态照常显示未开始/进行中/已结束，不再单独标「AG比赛」；
            AG 那场只在未开始牌子上带一点区别：淡红底、红字、一个红点。 */}
        <span
          className={`ag-status-pill row-span-2 inline-flex items-center justify-center gap-1 self-center whitespace-nowrap rounded-full px-1 py-1.5 text-center text-[10px] font-black leading-none sm:px-2 sm:text-xs ${
            live
              ? "ag-status-live"
              : finished
                ? "ag-status-finished"
                : isAg
                  ? "ag-status-ag"
                  : "ag-status-plain"
          }`}
        >
          {isAg && !live && !finished && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e60023]" aria-hidden />
          )}
          {live ? "进行中" : finished ? "已结束" : "未开始"}
        </span>
        <p className="col-start-2 col-end-5 row-start-2 truncate text-center text-[11px] font-semibold leading-none tracking-wide text-[var(--dim)] sm:text-xs">
          {[match.stage, match.address, `BO${match.bo}`].filter(Boolean).join(" · ")}
        </p>
      </div>
    </li>
    );
  },
  (prev, next) =>
    (Object.keys(prev.match) as Array<keyof LeagueMatch>).every(
      (k) => prev.match[k] === next.match[k],
    ),
);

/**
 * 积分榜：放在最后，可折叠。默认收起只留入口按钮，展开看一二三组
 * （常规赛第一轮；之后轮次按 S/A/B 组）。数据来自 KPL 官网接口的
 * 比赛结果，按胜场（积分）→净胜局→胜负关系排名；有比赛的日子才
 * 更新，没比赛不更新（服务端快照把关）。
 */
function StandingsSection({ standings }: { standings: Standings }) {
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (!next) {
      requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };
  const updatedLabel = monthDayTimeLabel(standings.updatedAt);
  return (
    <section ref={sectionRef} id="ag-standings" aria-label="积分榜" className="ag-rise scroll-mt-[76px]" style={{ animationDelay: "200ms" }}>
      {expanded && (
        <SectionTitle
          title="积分榜"
          count={`${standings.leagueName} · ${standings.stage}`}
          updatedLabel={updatedLabel}
        />
      )}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={expanded}
        aria-label={expanded ? "收起积分榜" : "展开积分榜"}
        className="ag-entry-btn mb-3 flex w-full items-center justify-between gap-3 rounded-[var(--radius)] px-4 py-3 text-left shadow-[var(--shadow-sm)] transition active:scale-[0.99]"
      >
        <span className="shrink-0 text-sm font-black">积分榜</span>
        <span className="ag-expand-chip flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-black leading-none">
          {expanded ? "收起" : "展开"}
          <svg viewBox="0 0 24 24" className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {expanded && (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            {standings.groups.map((group) => (
              <StandingsGroup key={group.label} label={group.label} rows={group.rows} stage={standings.stage} />
            ))}
          </div>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={expanded}
            aria-label="收起积分榜"
            className="ag-entry-btn mt-3 w-full rounded-[var(--radius)] py-3 text-sm font-black text-[var(--accent)] shadow-[var(--shadow-sm)] transition active:scale-[0.99]"
          >
            收起
          </button>
        </>
      )}
    </section>
  );
}

function StandingsGroup({
  label,
  rows,
  stage,
}: {
  label: string;
  rows: Standings["groups"][number]["rows"];
  stage: string;
}) {
  // Before the group's first result everyone is tied at 0-0: show 并列
  // dashes instead of invented ranks (draw order only lists the teams).
  const started = rows.some((r) => r.played > 0);
  // S/A/B 分区按当前排列顺序直接上色，不等开赛：每组前两行 S
  // （金）、三四行 A（蓝）、五六行 B（绿）。克制上色——分区色只
  // 从行卡左侧淡淡晕开，排名牌用同色描边款，左缘一根细色柱；
  // 每段上方一行「S组 / A组 / B组」标题（所有宽度都显示，含
  // iPad 横屏三列），不再整行涂满色带。开赛后名次一变，颜色
  // 跟着行走。仅第一轮有 S/A/B 晋级分区。
  const zoneOf = (rank: number) =>
    stage !== "常规赛第一轮"
      ? null
      : rank <= 2
        ? { letter: "S", range: "1–2名", chip: "ag-rank-s", row: "ag-zone-row-s", bar: "ag-zone-bar-s", tag: "ag-zone-tag-s", rule: "ag-zone-rule-s" }
        : rank <= 4
          ? { letter: "A", range: "3–4名", chip: "ag-rank-a", row: "ag-zone-row-a", bar: "ag-zone-bar-a", tag: "ag-zone-tag-a", rule: "ag-zone-rule-a" }
          : { letter: "B", range: "5–6名", chip: "ag-rank-b", row: "ag-zone-row-b", bar: "ag-zone-bar-b", tag: "ag-zone-tag-b", rule: "ag-zone-rule-b" };
  // Column widths per width band: phone compact; sm–lg single column
  // (iPad with the sidebar open / portrait) spreads the stat columns
  // across the card so the middle isn't empty; lg three columns
  // (fullscreen) keeps team names in full. Header and value columns
  // get wide gaps + wider stat columns so nothing feels crowded.
  // Seven columns: 排名 | 队标 (logo on its own) | 战队 | 胜-负 | 小局 |
  // 净胜 | 积分 — the name sits in its own column right of the badge.
  // 三列（lg）时卡片窄：数据列收窄，把宽度全让给队名，
  // 长队名（武汉eStarPro/成都AG超玩会）不截断；S/A/B 组标题
  // 在每段上方单独一行，不占行内宽度；
  // 表头字号同步收小、字距收紧，标签不互相压。
  const cols =
    "grid grid-cols-[16px_28px_minmax(0,1fr)_24px_26px_20px_22px_22px] items-center gap-x-[2px] " +
    "sm:grid-cols-[44px_64px_minmax(130px,1.15fr)_minmax(56px,0.7fr)_minmax(56px,0.7fr)_minmax(48px,0.55fr)_minmax(48px,0.55fr)_minmax(48px,0.55fr)] sm:gap-x-4 " +
    "lg:grid-cols-[20px_34px_minmax(0,1fr)_28px_30px_22px_26px_26px] lg:gap-x-1 " +
    "xl:grid-cols-[24px_42px_minmax(0,1fr)_32px_34px_26px_30px_30px] xl:gap-x-1";
  return (
    <div className="ag-standings-card overflow-hidden rounded-[var(--radius)]">
      <h3 className="flex items-center gap-2.5 px-4 pb-0.5 pt-3.5 text-base font-black tracking-wide sm:px-5 sm:text-lg lg:px-4 lg:text-base">
        <span className="inline-block h-4.5 w-1.5 shrink-0 -skew-x-12 rounded-sm bg-[var(--accent)]" aria-hidden />
        <span className="shrink-0">{label}</span>
        <span className="ag-standings-rule" aria-hidden />
      </h3>
      {/* 表头与行卡内容对齐：左右内边距 = 行列表内边距 + 行卡内边距。 */}
      <div className={`ag-standings-head ${cols} px-[14px] pb-2 pt-2.5 text-[9px] font-bold tracking-[0.02em] text-[var(--dim)] sm:px-[26px] sm:text-[13px] sm:tracking-[0.08em] lg:px-[16px] lg:text-[10px] lg:tracking-[0.02em] xl:px-[20px] xl:text-[11px]`}>
        <span className="whitespace-nowrap text-center">排名</span>
        <span className="whitespace-nowrap text-center">队标</span>
        <span className="pl-1 sm:pl-2 lg:pl-1 xl:pl-2">战队</span>
        <span className="whitespace-nowrap text-center">胜-负</span>
        <span className="whitespace-nowrap text-center">小局</span>
        <span className="whitespace-nowrap text-center">净胜</span>
        <span className="whitespace-nowrap text-center">积分</span>
        <span className="whitespace-nowrap text-center">升降</span>
      </div>
      {/* 每行一张内嵌小卡，行间留缝；每段（第 1、3、5 行）上方
          一行 S组 / A组 / B组标题，标题行同时把三段分开。 */}
      <ul className="flex flex-col gap-1.5 px-2 pb-3 pt-2 sm:px-3.5 lg:px-2 xl:px-3">
        {rows.map((row, i) => {
          const isAg = row.team === AG_TEAM.name;
          const theme = teamTheme(row.team);
          const zone = zoneOf(row.rank);
          const showZoneTitle = zone !== null && (i === 0 || i === 2 || i === 4);
          return (
            <Fragment key={row.team}>
              {showZoneTitle && zone && (
                <li
                  aria-label={`${zone.letter}组，${zone.range}`}
                  className={`flex items-center gap-2 px-1 ${i === 0 ? "mt-0.5" : "mt-2.5"}`}
                >
                  <span className={`${zone.tag} shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-tight tracking-wide sm:text-xs lg:text-[11px] xl:text-xs`}>
                    {zone.letter}组
                  </span>
                  <span className="shrink-0 text-[10px] font-bold tabular-nums text-[var(--dim)] sm:text-[11px]">{zone.range}</span>
                  <span className={`${zone.rule} h-px flex-1 rounded-full`} aria-hidden />
                </li>
              )}
              <li
                // AG 行只队名标红 + 一道轻微流光扫过区分，不加红晕/红框。
                className={`ag-standing-row relative ${cols} rounded-[14px] px-1.5 py-2 sm:px-3 sm:py-3 lg:px-2 lg:py-2.5 ${isAg ? "ag-standings-ag-shimmer " : ""}${
                  zone ? zone.row : ""
                }`}
              >
              {zone && <span className={`absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-full ${zone.bar}`} aria-hidden />}
              <span
                className={`mx-auto flex h-5 w-4 items-center justify-center rounded-md text-[11px] font-black tabular-nums sm:h-8 sm:w-8 sm:rounded-lg sm:text-base lg:h-5 lg:w-5 lg:text-[12px] xl:h-6 xl:w-6 xl:text-sm ${zone ? zone.chip : "ag-tinted-chip text-[var(--dim)]"}`}
                style={{ "--chip-a": theme.primary, "--chip-b": theme.accent } as CSSProperties}
              >
                {started ? row.rank : "–"}
              </span>
              {/* 队标单独一列，战队名字在它右边一列，整行不那么挤 */}
              <span className="flex items-center justify-center">
                <TeamBadge theme={theme} size={{ base: 28, sm: 54, lg: 34, xl: 42 }} />
              </span>
              <span className="flex min-w-0 items-center gap-1.5 pl-1 sm:pl-2 lg:pl-1 xl:pl-2">
                <span className={`min-w-0 truncate whitespace-nowrap text-xs font-black leading-tight sm:text-lg lg:text-[13px] xl:text-[15px] ${isAg ? "ag-standings-ag-name" : ""}`}>{row.team}</span>
              </span>
              <span className="text-center text-xs font-bold tabular-nums sm:text-base lg:text-[13px] xl:text-sm">{row.wins}-{row.losses}</span>
              <span className="text-center text-xs font-semibold tabular-nums text-[var(--dim)] sm:text-base lg:text-[13px] xl:text-sm">{row.gameWins}-{row.gameLosses}</span>
              <span className={`text-center text-xs font-black tabular-nums sm:text-base lg:text-[13px] xl:text-sm ${row.net > 0 ? "ag-net-pos" : row.net < 0 ? "text-[#d94f68]" : "text-[var(--dim)]"}`}>
                {row.net > 0 ? `+${row.net}` : row.net}
              </span>
              <span className="text-center">
                <span className="ag-points inline-flex min-w-[22px] items-center justify-center rounded-lg px-1 py-[3px] text-sm font-black leading-none tabular-nums sm:min-w-[34px] sm:text-xl lg:min-w-[24px] lg:text-sm xl:min-w-[28px] xl:text-base">{row.points}</span>
              </span>
              {/* 与上一比赛日排名对比：上升▲绿、下降▼红、无变化—，实时跟比分走。 */}
              <span
                className={`text-center text-[11px] font-black tabular-nums sm:text-base lg:text-[13px] xl:text-sm ${
                  row.rankDelta > 0
                    ? "ag-net-pos"
                    : row.rankDelta < 0
                      ? "text-[#d94f68]"
                      : "text-[var(--dim)]"
                }`}
                aria-label={
                  row.rankDelta > 0
                    ? `较上一比赛日上升${row.rankDelta}名`
                    : row.rankDelta < 0
                      ? `较上一比赛日下降${-row.rankDelta}名`
                      : "较上一比赛日排名无变化"
                }
              >
                {row.rankDelta > 0 ? `▲${row.rankDelta}` : row.rankDelta < 0 ? `▼${-row.rankDelta}` : "—"}
              </span>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}

function MatchSection({
  id,
  title,
  count,
  soft,
  children,
}: {
  id?: string;
  title: string;
  count: number;
  /** 相关比赛：每场一张液态玻璃卡（同每日赛果/赛程安排），行间留空隙。 */
  soft?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-[76px]">
      <SectionTitle title={title} count={`${count} 场`} />
      <ul
        className={`${
          soft
            ? "space-y-2.5 sm:space-y-3"
            : "overflow-hidden rounded-[var(--radius)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)]"
        }`}
      >
        {children}
      </ul>
    </section>
  );
}

function NextMatch({ match }: { match: Match }) {
  const now = useNow();
  const c = countdownTo(match.startsAt, now);
  const finished = match.status === 2;
  const liveNow = match.status === 1;
  const agWon = finished && (match.scoreAg ?? 0) > (match.scoreOpp ?? 0);
  const opp = teamTheme(match.opponent);
  const home = match.agHome ? AG_TEAM : opp;
  const away = match.agHome ? opp : AG_TEAM;
  // Self-created confrontation posters, generated from the clubs' official
  // mascots （银小满 panda vs 滔小桃 / JDG 红白机器人）; other opponents keep
  // the team-color wash — no invented mascots. Posters are drawn AG-left;
  // the flip below puts the home team on the left.
  const poster =
    match.opponent === "长沙TES.A"
      ? { src: agVsTesPoster, alt: "银小满与滔小桃对峙海报" }
      : match.opponent === "北京JDG"
        ? { src: agVsJdgPoster, alt: "银小满与JDG红白机器人对峙海报" }
        : null;
  const units: Array<[number, string]> = [[c.days, "天"], [c.hours, "时"], [c.minutes, "分"], [c.seconds, "秒"]];
  return (
    <section
      aria-label="下一场比赛"
      className="ag-hero ag-poster relative overflow-hidden rounded-[var(--radius)] px-5 pb-5 pt-4 text-[#f2f3f5]"
    >
      {poster ? (
        <>
          {/* Phone/tablet: blurred cover fill + full poster contained, so
              both mascots stay whole. Wide (lg+, iPad fullscreen/desktop)
              the card is far wider than the 16:9 poster, so contain left
              fat blurred bands on both sides — there the poster stretches
              to cover the full width instead (only arena ceiling/floor
              crop, mascots stay in frame) and the blur layer goes away. */}
          <img
            src={poster.src}
            alt=""
            aria-hidden
            className={`absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-md lg:hidden ${match.agHome ? "" : "-scale-x-110"}`}
            draggable={false}
          />
          <img
            src={poster.src}
            alt={poster.alt}
            className={`ag-poster-drift absolute inset-0 h-full w-full object-contain lg:object-cover ${match.agHome ? "" : "-scale-x-100"}`}
            style={{ objectPosition: "50% 38%" }}
            draggable={false}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(10,3,6,0.55), rgba(10,3,6,0.18) 30%, rgba(10,3,6,0.22) 58%, rgba(10,3,6,0.72)), radial-gradient(760px 340px at 50% 48%, rgba(8,3,6,0.42), transparent 74%)",
            }}
            aria-hidden
          />
        </>
      ) : (
        <>
          <div
            className="ag-poster-panel ag-poster-panel-home"
            style={{
              background: `linear-gradient(100deg, ${home.deep}d9 0%, ${home.primary}73 46%, transparent 82%)`,
            }}
            aria-hidden
          />
          <div
            className="ag-poster-panel ag-poster-panel-away"
            style={{
              background: `linear-gradient(260deg, ${away.deep}d9 0%, ${away.primary}73 46%, transparent 82%)`,
            }}
            aria-hidden
          />
          <div className="ag-poster-shade" aria-hidden />
          <span
            className="ag-clash-abbr left-3"
            style={{ WebkitTextStrokeColor: `${home.accent}40` }}
            aria-hidden
          >
            {home.abbr}
          </span>
          <span
            className="ag-clash-abbr right-3"
            style={{ WebkitTextStrokeColor: `${away.accent}40` }}
            aria-hidden
          >
            {away.abbr}
          </span>
          <span className="ag-city-vertical left-2.5" aria-hidden>{home.city}</span>
          <span className="ag-city-vertical right-2.5" aria-hidden>{away.city}</span>
          <div className="ag-clash-line" aria-hidden />
        </>
      )}
      {/* 动感层：金色光带定期扫过 + 几点星光闪烁，在海报之上、文字之下。 */}
      <div className="ag-poster-sweep" aria-hidden />
      <span className="ag-sparkle" style={{ left: "16%", top: "18%", width: 19, height: 19 }} aria-hidden />
      <span className="ag-sparkle" style={{ right: "17%", top: "26%", width: 15, height: 15, animationDelay: "0.9s" }} aria-hidden />
      <span className="ag-sparkle" style={{ left: "44%", top: "10%", width: 14, height: 14, animationDelay: "1.7s" }} aria-hidden />
      <span className="ag-sparkle" style={{ right: "34%", bottom: "22%", width: 16, height: 16, animationDelay: "2.3s" }} aria-hidden />
      <span className="ag-petal" style={{ left: "10%", top: "34%" }} aria-hidden />
      <span className="ag-petal" style={{ right: "11%", top: "44%", animationDelay: "1.4s" }} aria-hidden />
      <span className="ag-petal" style={{ left: "38%", top: "26%", animationDelay: "2.6s" }} aria-hidden />
      <span className="ag-petal" style={{ right: "42%", bottom: "34%", animationDelay: "0.7s" }} aria-hidden />
      <div className="relative">
        <div className="relative z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
          <span className="flex items-center gap-1.5 rounded-md bg-[#e60023] px-2.5 py-1 font-black text-white shadow-[0_4px_16px_rgba(230,0,35,0.45)]">
            <span className="ag-live-dot" aria-hidden />
            {finished ? "已结束" : liveNow || c.live ? "进行中" : "下一场"}
          </span>
          <span className="min-w-0 truncate text-[13px] font-semibold text-[#b9bec7]">{match.stage}</span>
          {/* 右上角保留主场/客场：红点红字主场、蓝点蓝字客场，后跟城市 · BO。 */}
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-xs font-bold text-[#e6dbe0]">
            <span
              className="h-[7px] w-[7px] shrink-0 rounded-full"
              style={{
                background: match.agHome
                  ? "linear-gradient(135deg, #ff2b47, #e60023)"
                  : "linear-gradient(135deg, #4a90c4, #2a5f92)",
              }}
              aria-hidden
            />
            <span style={{ color: match.agHome ? "#ff5c73" : "#7db3dd" }}>
              {match.agHome ? "主场" : "客场"}
            </span>
            <span aria-hidden>·</span>
            <span>
              {(match.stage.split("·").pop() ?? "").trim().replace("常规赛", "") || "第一轮"}
            </span>
            <span aria-hidden>·</span>
            <span>{match.address || home.city}</span>
            <span aria-hidden>·</span>
            <span>BO{match.bo}</span>
          </span>
        </div>

        {/* 队标再往下放一截，落在吉祥物头肩一带，不再贴着顶部
            那行小字；VS 跟着一起下移。 */}
        <div className="mt-12 grid grid-cols-[1fr_auto_1fr] items-start gap-1 text-center sm:mt-16 sm:gap-2">
          <TeamSide theme={home} side="home" />
          <p className="ag-vs-big mt-6" aria-hidden>VS</p>
          <TeamSide theme={away} side="away" />
        </div>

        <p className="mt-5 text-center">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full border border-white/15 bg-black/35 px-4 py-1.5 text-base font-black text-[#f2f3f5]">
            {whenLabel(match.startsAt)}
          </span>
        </p>

        {/* 倒计时简洁高级的一整块玻璃牌（不再是四个呆黑盒子）：
            「距离开始」收进牌内顶部，不会被海报光晕挡住；暖白
            大数字、淡金冒号分隔，天/时/分/秒小字在下。 */}
        {c.live || liveNow || finished ? (
          <div className="mt-3 text-center">
            <p className="text-xs font-black tracking-[0.3em] text-[#ff2b47]">
              {finished ? "最终比分" : liveNow ? "实时比分" : "比赛进行中"}
            </p>
            <p className="mt-2 text-5xl font-black tabular-nums text-[#f5c518]">
              {match.scoreAg !== null && match.scoreOpp !== null
                ? match.agHome
                  ? `${match.scoreAg} : ${match.scoreOpp}`
                  : `${match.scoreOpp} : ${match.scoreAg}`
                : "LIVE"}
            </p>
            {finished && (
              <p className={`mt-2.5 inline-block rounded-full px-3 py-1 text-xs font-black ${agWon ? "ag-red-chip" : "bg-white/10 text-[#c9ced6]"}`}>
                {agWon ? "AG 胜" : "AG 负"}
              </p>
            )}
          </div>
        ) : (
          <div
            className="ag-count-plate mx-auto mt-3.5 w-[90%] max-w-[360px] px-3 pb-2.5 pt-2 sm:px-4"
            role="timer"
            aria-label="开始倒计时"
          >
            <p className="ag-count-label">
              <span>距离开始</span>
            </p>
            <div className="mt-0.5 flex items-start justify-center">
              {units.map(([value, label], i) => (
                <Fragment key={label}>
                  {i > 0 && (
                    <span className="ag-count-colon" aria-hidden>
                      :
                    </span>
                  )}
                  <div className="ag-count-unit">
                    <span className="ag-count-num">{String(value).padStart(2, "0")}</span>
                    <span className="ag-count-unit-label">{label}</span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * AG 口号签名：全角逗号在刘建毛草里占一整格、笔画偏左，中间
 * 空档太大。把逗号单独包起来用负边距收紧前后间距（见
 * theme.css .ag-slogan-comma），字号保持不变。
 */
function AgSlogan({ slogan }: { slogan: string }) {
  const parts = slogan.split("，");
  if (parts.length !== 2) return <>{slogan}</>;
  return (
    <>
      {parts[0]}
      <span className="ag-slogan-comma">，</span>
      {parts[1]}
    </>
  );
}

function TeamSide({
  theme,
  side,
}: {
  theme: TeamTheme;
  side: "home" | "away";
}) {
  const isAg = theme.name === AG_TEAM.name;
  return (
    <div className="min-w-0">
      <div className="relative flex items-end justify-center">
        <span className="relative shrink-0">
          <span
            className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
            style={{ background: `${theme.primary}8c` }}
            aria-hidden
          />
          <span className={`relative block ${side === "home" ? "ag-badge-bob-home" : "ag-badge-bob-away"}`}>
            <TeamBadge theme={theme} size={{ base: 84, sm: 104 }} />
          </span>
        </span>
      </div>
      {/* 名牌保留深色底托；口号签名体、去掉标签框/底条，放大后
          直接落在海报上、比名牌再往下沉一点：AG 刘建毛草绕笔连笔
          行草（像签名笔一气呵成）、对手之芒行书粗笔连笔，两种
          笔意左右分明，略倾斜带手写感；签名笔色按各队队色
          （AG红、滔搏橙……），压深色投影和队色光晕保证读得清。 */}
      <div className="mt-3 flex justify-center sm:mt-3.5">
        <div className="inline-flex max-w-full flex-col items-center gap-1">
          <span
            className="whitespace-nowrap rounded-xl bg-black/55 px-2.5 py-1.5 text-center text-[16px] font-black leading-tight tracking-[0.02em] backdrop-blur-md sm:px-3.5 sm:text-[22px] md:text-[26px]"
            style={{
              color: venueTextColor(theme),
              textShadow: `0 2px 10px rgba(0,0,0,0.85), 0 0 22px ${theme.primary}8c`,
              boxShadow: `inset 0 0 0 1px ${theme.accent}66, 0 10px 26px -12px rgba(0,0,0,0.8)`,
            }}
          >
            {theme.name}
          </span>
          <span
            className={`${isAg ? "ag-slogan-sign-ag" : "ag-slogan-sign-opp"} mt-1.5 inline-block whitespace-nowrap px-1 py-0.5 text-center leading-[1.15] sm:mt-2`}
            style={{
              // 签名字放大：刘建毛草字面小一档、之芒行书粗笔，
              // 分别给字号让两边视觉大小接近；clamp 跟屏宽走，
              // 手机不溢出。
              fontSize: isAg ? "clamp(16px, 4.4vw, 33px)" : "clamp(19px, 5vw, 34px)",
              // 签名笔色按队色：主色少掺一点白提亮（AG红、滔搏橙），
              // 主色近黑的队走辅色金。
              color: venueTextColor(theme, 0.2),
              textShadow: `0 2px 10px rgba(0,0,0,0.88), 0 1px 3px rgba(0,0,0,0.9), 0 0 20px ${theme.primary}b3`,
              transform: isAg ? "rotate(-2deg)" : "rotate(-3deg)",
            }}
          >
            {isAg ? <AgSlogan slogan={theme.slogan} /> : theme.slogan}
          </span>
        </div>
      </div>
    </div>
  );
}

function MatchRow({
  match,
  now,
  divider,
  soft,
}: {
  match: Match;
  now: number;
  divider: boolean;
  /** 液态玻璃版（相关比赛）：独立玻璃卡，队色晕染上叠镜面光泽。 */
  soft?: boolean;
}) {
  const parts = dateParts(match.startsAt);
  const opp = teamTheme(match.opponent);
  const played = match.status === 2;
  const liveNow = match.status === 1;
  const won = played && (match.scoreAg ?? 0) > (match.scoreOpp ?? 0);
  const until = played || liveNow ? null : daysUntilLabel(match.startsAt, now);
  const stageShort = (match.stage.split("·").pop() ?? "").trim().replace("常规赛", "");
  const urgent = until === "今天" || until === "明天";
  // 右边「还有X天」牌的队色实底（主色→深色渐变 + 辅色光晕 + 队色字，
  // 如 RNG.M 黑底金字）。相关比赛行里的「第一轮」「北京/成都」小标签
  // 直接共用同一份样式，跟右边牌颜色完全一致；今天/明天时右边是金牌，
  // 这两个小标签也跟着变金牌。
  const teamChipStyle: CSSProperties = {
    background: `radial-gradient(130% 170% at 0% 0%, color-mix(in srgb, ${opp.accent} 45%, transparent), transparent 60%), linear-gradient(112deg, ${opp.primary} 0%, color-mix(in srgb, ${opp.primary} 55%, ${opp.deep}) 100%)`,
    color: opp.ink,
    boxShadow: `inset 0 1px 0 rgba(255,246,232,0.4), inset 0 -7px 11px -8px rgba(0,0,0,0.55), 0 6px 14px -7px ${opp.primary}b3`,
  };
  const metaChipClass = soft
    ? `shrink-0 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11px] font-black leading-none${urgent ? " ag-gold-chip" : ""}`
    : "ag-tinted-chip shrink-0 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11px] font-black leading-none text-[color-mix(in_srgb,var(--chip-a)_42%,var(--dim))]";
  const metaChipStyle = soft && !urgent ? teamChipStyle : undefined;
  return (
    <li
      className={`ag-row relative flex items-center gap-2.5 py-3.5 pl-3 pr-2.5 text-[var(--text)] sm:gap-4 sm:pl-5 sm:pr-4 ${
        soft ? "ag-related-row overflow-hidden" : divider ? "border-t border-[var(--border)]" : ""
      }`}
      style={{
        "--chip-a": opp.primary,
        "--chip-b": opp.accent,
        "--related-a": opp.primary,
        background: soft
          ? // 液态玻璃卡（同每日赛果/赛程安排）：镜面光泽叠在对手
            // 队色晕染上（主色铺底 + 辅色角落光晕），最底一层半透明
            // 奶白玻璃底，背后模糊由 .ag-related-row 提供。
            [
              "var(--related-sheen)",
              `radial-gradient(340px 160px at 102% -10%, ${opp.accent}38, transparent 62%)`,
              `radial-gradient(280px 150px at -4% 110%, rgba(255,183,197,0.22), transparent 65%)`,
              `linear-gradient(100deg, color-mix(in srgb, ${opp.primary} 16%, transparent) 0%, color-mix(in srgb, ${opp.primary} 8%, transparent) 55%, color-mix(in srgb, ${opp.accent} 12%, transparent) 100%)`,
              "var(--related-base)",
            ].join(", ")
          : // Team color as a translucent wash over the surface, not a solid fill.
            [
              `radial-gradient(340px 160px at 102% -10%, ${opp.accent}26, transparent 62%)`,
              `radial-gradient(260px 140px at -4% 110%, ${opp.primary}1f, transparent 65%)`,
              `linear-gradient(100deg, color-mix(in srgb, ${opp.primary} 16%, transparent) 0%, color-mix(in srgb, ${opp.primary} 6%, transparent) 55%, color-mix(in srgb, ${opp.accent} 8%, transparent) 100%)`,
              "linear-gradient(180deg, var(--cream-3), var(--cream-2))",
            ].join(", "),
      } as CSSProperties}
    >
      <span
        className="absolute inset-y-0 left-0 w-1.5"
        style={{
          background: `linear-gradient(180deg, ${opp.accent}, ${opp.primary})`,
        }}
        aria-hidden
      />
      <div
        className={`w-[46px] shrink-0 rounded-xl px-1 py-1.5 text-center sm:w-[52px] ${urgent ? "ag-gold-chip" : "ag-tinted-chip"}`}
      >
        <p className={`text-[11px] font-black tracking-[0.08em] ${urgent ? "text-black/60" : "text-[var(--dim)]"}`}>{parts.monthEn}</p>
        <p className="text-[23px] font-black leading-none tabular-nums">{parts.day}</p>
        <p className={`mt-0.5 text-[11px] font-bold ${urgent ? "text-black/60" : "text-[var(--dim)]"}`}>{parts.weekday}</p>
      </div>
      <TeamBadge theme={opp} size={{ base: 50, sm: 68 }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-black leading-snug sm:text-lg">
          <span className="mr-1.5 text-sm font-black" style={{ color: `color-mix(in srgb, ${opp.primary} 72%, var(--text))` }}>vs</span>
          {match.opponent}
        </p>
        {/* 时间、口号、主场/客场、第一轮、城市同一行（原排版）；
            一行一个全宽排，侧栏和全屏都不挤，手机窄了自然换行。 */}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-semibold text-[var(--dim)] sm:gap-x-4">
          <span className="shrink-0 tabular-nums">{parts.time}</span>
          <SloganTag theme={opp} variant="row" />
          {/* 主场/客场与第一轮、城市共用同一份队色 chip（见 AgVenueTag）。 */}
          <AgVenueTag agHome={match.agHome} className={metaChipClass} style={metaChipStyle} />
          {stageShort && <span className={metaChipClass} style={metaChipStyle}>{stageShort}</span>}
          {match.address && <span className={metaChipClass} style={metaChipStyle}>{match.address}</span>}
        </p>
      </div>
      {played || liveNow ? (
        <p className="shrink-0 text-right">
          <span className="block text-[22px] font-black tabular-nums leading-none">
            {match.agHome ? `${match.scoreAg} : ${match.scoreOpp}` : `${match.scoreOpp} : ${match.scoreAg}`}
          </span>
          <span className={`mt-1.5 inline-block rounded-full px-2 py-px text-[11px] font-black ${liveNow ? "ag-red-chip" : won ? "ag-gold-chip" : "ag-tinted-chip text-[var(--dim)]"}`}>
            {liveNow ? "进行中" : won ? "AG 胜" : "AG 负"}
          </span>
        </p>
      ) : until ? (
        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-black sm:px-3 sm:text-xs ${urgent ? "ag-gold-chip" : ""}`}
          style={urgent ? undefined : teamChipStyle}
        >
          {until}
        </span>
      ) : (
        <span className="ag-tinted-chip shrink-0 rounded-full px-3 py-1.5 text-xs font-black text-[var(--dim)]">
          比分待更新
        </span>
      )}
    </li>
  );
}
