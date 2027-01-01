import { Fragment, memo, useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { loadMatches } from "./data";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

/**
 * 弹窗卡片拖动（主人 2027-01-01 定，全站弹窗统一）：欢迎 /
 * 更新公告 / 开赛提醒 / 直播平台选择 / 意见反馈的卡片都能用
 * 手（触摸）或鼠标拖着走。规则：从卡片的标题区 / 空白区起
 * 手拖；点在按钮、链接、输入框、标签或滚轮（.ag-wheel）上
 * 不起拖，按钮点击不被拖动误触；拖动期间卡片 touch-action
 * 为 none，页面不跟着滚；松手停在原地；关掉重开回到居中默
 * 认位（各弹窗关掉即卸载、偏移随组件销毁，意见反馈弹窗常驻
 * 组件里则在关闭时显式 reset）。位移走 CSS translate 属性
 * 而不是 transform：欢迎/公告卡自带 transform 入场动画
 * （ag-welcome-in），两者分开互不打架，动画照常演、拖动
 * 照常跟手。
 * 初始位置（主人 2027-01-01 手机端专项）：五个弹窗的遮罩层
 * 统一 h-dvh + 水平/竖直居中，手机上第一次打开就在可视区
 * 域正中（不按整页高度、不贴边），拖动从这个居中位开始；
 * iPad/电脑（sm 起）原本即居中，位置不动。
 */
function useDraggableCard() {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    // 只认主键（鼠标左键 / 触摸 / 触控笔接触都是 0）。
    if (e.button !== 0) return;
    // 交互元素起手不起拖：按钮该点还是点，滚轮该滚还是滚。
    if (
      (e.target as HTMLElement).closest(
        "button, a, input, textarea, select, label, .ag-wheel, [data-no-drag]",
      )
    ) {
      return;
    }
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    setOffset({
      x: d.baseX + e.clientX - d.startX,
      y: d.baseY + e.clientY - d.startY,
    });
  };
  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragRef.current && dragRef.current.id === e.pointerId) {
      dragRef.current = null;
    }
  };
  const reset = () => {
    dragRef.current = null;
    setOffset((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
  };
  return {
    reset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
    style: {
      translate:
        offset.x !== 0 || offset.y !== 0
          ? `${offset.x}px ${offset.y}px`
          : undefined,
      touchAction: "none",
      userSelect: "none",
      WebkitUserSelect: "none",
    } as CSSProperties,
  };
}
import { countdownTo, dateParts, daysUntilLabel, monthDayTimeLabel, whenLabel, type LeagueMatch, type Match, type Standings } from "./format";
import { LIVE_PLATFORM_LINKS, type LivePlatformLink } from "./kpl";
import { AG_TEAM, TeamBadge, teamTheme, type TeamTheme } from "./teams";
import { QR_PATH, QR_SIZE } from "./qr";
import {
  cancelEmailReminder,
  cancelPushReminder,
  checkEmailReminderStatus,
  checkPushReminderStatus,
  forgetPushSubscription,
  forgetSubscription,
  LEAD_MAX_MINUTES,
  LEAD_MIN_MINUTES,
  pushBrowserSupported,
  pushSupportIssue,
  rememberPushSubscription,
  rememberSubscription,
  storedPushSubscription,
  storedReminderEmail,
  storedSubscription,
  submitFeedback,
  subscribeEmailReminder,
  subscribePushReminder,
  type LeadMinutes,
  type StoredPushSubscription,
  type StoredSubscription,
} from "./reminders";
import bannerArt from "./assets/ag-banner-2027-spring.webp";
import agVsTesPoster from "./assets/ag-vs-tes-poster.webp";
import agVsJdgPoster from "./assets/ag-vs-jdg-poster.webp";
import aYinSharkieScene from "./assets/a-yin-sharkie-q-scene.webp";
import aYinQrLogo from "./assets/a-yin-qr-logo.webp";
{}
import platformBilibiliIcon from "./assets/platform-bilibili.webp";
import platformHuyaIcon from "./assets/platform-huya.webp";
import platformDouyinIcon from "./assets/platform-douyin.webp";
import logoAg from "./assets/logos/logo-ag.webp";
import welcomeIntroVideo from "./assets/welcome-intro-v2.mp4";

/**
 * 是不是在真电脑（Windows / Mac）上打开：电脑端不要 PWA 功能
 * （不显示底部入口、进不去说明页，主人 2026-12-30 定），手机
 * 和平板照常显示。判断不能只看屏幕宽度——iPad 横屏和电脑一样
 * 宽；也不能只看 UA——iPad 的 Safari 会自称 Macintosh。UA
 * 和输入方式一起看。细分：Windows 系直接认（带触摸屏的笔记本也是电脑）；
 * Linux 桌面系（X11）也算；Mac 系要再验一档——没有触摸点，
 * 或者主输入是精细指针（鼠标/触控板）且能悬停，才算电脑，
 * 把自称 Macintosh 的 iPad 摘出去（iPad 主指针是手指的粗
 * 指针、无触控板时两条都不命中）。手机 UA 不是桌面系，也
 * 不会被误伤。判断不出来时按非电脑处理（宁可多显示入口）。
 */
/**
 * 是不是安卓设备（手机/平板，含华为等国内安卓）：PWA「添加到
 * 主屏幕当 App 用」在安卓照常可用，但通知推送走谷歌通道、国内
 * 不可用——提醒弹窗的 PWA 通知卡在安卓上要置灰不可选并标注
 * 「仅苹果设备可用」（主人 2027-01-01 定）。只看 UA 里的
 * Android 字样即可，桌面端不会命中。
 */
function isAndroidDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent ?? "");
}

function isDesktopComputer(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent ?? "";
  if (/Mobile|Android|iPhone|iPad|iPod/.test(ua)) return false;
  let uaDesktop = false;
  if (/Windows/.test(ua)) uaDesktop = true;
  else if (/X11|Linux x86_64|Linux aarch64/.test(ua)) uaDesktop = true;
  else if (/Macintosh|Mac OS X/.test(ua)) {
    uaDesktop =
      (navigator.maxTouchPoints ?? 0) === 0 ||
      (typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }
  if (!uaDesktop) return false;
  // 再加一道屏幕尺寸闸：真电脑的显示器短边不会小于 600，
  // 小屏触摸设备（哪怕 UA 报桌面系）不算电脑。
  if (typeof screen !== "undefined" && screen.width > 0 && screen.height > 0) {
    if (Math.min(screen.width, screen.height) < 600) return false;
  }
  return true;
}

/**
 * 三端版本（主人 2026-12-30 拍板）：手机 / iPad / 电脑各一个
 * 专门版本，独立排版调校、互不影响。判定结果挂在页面根节点
 * 的 data-device 上（theme.css 按 [data-device] 分别给值），
 * 组件里需要按端分支的地方也读它。各端的调校都只落在自己
 * 那一档：电脑去 PWA、电脑浅色赛果行背景加深、手机播放按钮
 * 调小、海报两列下移量与 VS 字号按端取值，等等。
 * 平板判定：iPad UA、桌面模式 UA 的 Macintosh+触摸点、
 * Android 平板（无 Mobile 字样）、或大尺寸触摸屏设备。
 */
type DeviceKind = "phone" | "tablet" | "desktop";

function deviceKind(): DeviceKind {
  if (typeof navigator === "undefined") return "phone";
  if (isDesktopComputer()) return "desktop";
  const ua = navigator.userAgent ?? "";
  if (/iPad/.test(ua)) return "tablet";
  if (/Macintosh|Mac OS X/.test(ua) && (navigator.maxTouchPoints ?? 0) > 0) return "tablet";
  if (/Android/.test(ua) && !/Mobile/.test(ua)) return "tablet";
  if (
    (navigator.maxTouchPoints ?? 0) > 0 &&
    typeof screen !== "undefined" &&
    Math.min(screen.width, screen.height) >= 700
  ) {
    return "tablet";
  }
  return "phone";
}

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
 * 拆开比分数字的队色盘：左边数字用主场队色、右边用客场队色，
 * 不再两边都金色。渐变和呼吸光晕全从本队主色推——高光掺白、
 * 下沿压暗，保住色相（AG红还是红、滔搏橙还是橙）；主色近黑
 * 的队（如 RNG 皇家黑金）改用辅色当底色，不然黑数字压在深色
 * 海报上看不见。变量喂给 theme.css 的 .ag-live-score。
 */
function scorePalette(theme: TeamTheme): CSSProperties {
  const parse = (hex: string) =>
    [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16));
  const [pr = 0, pg = 0, pb = 0] = parse(theme.primary);
  const luminance = (0.2126 * pr + 0.7152 * pg + 0.0722 * pb) / 255;
  const base = luminance < 0.06 ? theme.accent : theme.primary;
  const [r = 0, g = 0, b = 0] = parse(base);
  const toHex = (vals: number[]) =>
    `#${vals.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  const towardWhite = (ratio: number) =>
    toHex([r + (255 - r) * ratio, g + (255 - g) * ratio, b + (255 - b) * ratio]);
  const towardBlack = (ratio: number) =>
    toHex([r * (1 - ratio), g * (1 - ratio), b * (1 - ratio)]);
  return {
    "--score-hi": towardWhite(0.78),
    "--score-mid": towardWhite(0.4),
    "--score-base": base,
    "--score-lo": towardBlack(0.16),
    "--score-deep": towardBlack(0.42),
    "--score-glow-soft": `${base}61`,
    "--score-glow": `${base}73`,
    "--score-glow-strong": `${base}bf`,
    "--score-glow-halo": `${base}59`,
  } as CSSProperties;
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
function TopMenu({
  onOpenSection,
  onOpenAnnounce,
  announceUnread,
}: {
  onOpenSection: (id: string) => void;
  onOpenAnnounce: () => void;
  announceUnread: boolean;
}) {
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
  // 相关比赛区块保留在首页内，只是不再占菜单位；赛程安排、
  // 积分榜、鲨银小屋都是可折叠区块，点菜单先展开再滚过去
  // （只滚不展开的话，点过去还是收起的一条，看着像没反应）。
  const items = [
    { id: null, label: "首页" },
    { id: "ag-daily", label: "每日赛果" },
    { id: "ag-schedule", label: "赛程安排" },
    { id: "ag-standings", label: "积分榜" },
    { id: "ag-shark-yin", label: "鲨银小屋" },
  ] as const;
  return (
    // 手机端菜单一行压缩（主人 2026-12-31 晚更正，手机端布
    // 局专聊定）：上一版两行排被主人否掉，必须一行放下五项
    // 文字 + 喇叭/深浅两图标钮。压缩办法：容器改回单行胶囊
    // （nowrap、gap 2px、内边距 6px），文字项均分一行宽度、
    // 左右内边距 2px、字号 12px、上下 8px，图标钮手机端
    // 32px（只图标不占文字宽）；文字 nowrap 完整不截断、
    // 不贴字。sm 起恢复原单行胶囊大规格，平板/电脑分毫不改。
    <nav aria-label="板块导航" className="ag-top-menu sticky top-2.5 z-40 mt-3 flex flex-nowrap items-center gap-0.5 rounded-full p-1.5 sm:gap-2 sm:p-2">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          className="ag-top-menu-item min-w-0 flex-1 whitespace-nowrap rounded-full px-0.5 py-2 text-[12px] font-black leading-none transition active:scale-[0.96] sm:basis-auto sm:px-2 sm:py-2.5 sm:text-[15px]"
          onClick={() => {
            if (
              item.id === "ag-schedule" ||
              item.id === "ag-standings" ||
              item.id === "ag-shark-yin"
            ) {
              onOpenSection(item.id);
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
      {/* 「更新公告」入口（主人 2026-12-31 定名）：常驻右上角，
          在深色模式切换左边，随时点开公告弹窗，不用等自动弹。
          主人同日晚更正：按钮只放喇叭图标、不显示文字（三端
          一致）；弹窗标题里的「更新公告」保留不变。主人再报
          喇叭太小难找难按：按钮与图标都放大到和旁边深浅色
          切换钮同规格（钮 36/40px、图标 18px，三端一致）。
          主人看上线截图仍报喇叭图形比太阳/月亮小：根因是喇叭
          图形在 24 viewBox 里只占约 15×14、太阳占满约 20×20，
          同样 18px 盒子视觉小一圈。故喇叭 viewBox 裁到图形
          本身（1.4 3.4 18.4 17.2），图形渲染约 14.9×14.7px，
          与太阳约 15px、月亮约 13.5px 同量级，视觉等大；
          描边按裁剪比例回落到 1.9 保持粗细观感一致。按钮
          尺寸与深浅钮逐字相同，不动。 */}
      <button
        type="button"
        aria-label={announceUnread ? "更新公告（有未读公告）" : "更新公告"}
        onClick={onOpenAnnounce}
        className="ag-top-menu-item relative flex h-8 w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full transition active:scale-[0.92] sm:h-10 sm:w-10"
      >
        <svg viewBox="1.4 3.4 18.4 17.2" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 10.5v3A1.5 1.5 0 0 0 4.5 15H6l5 4V5L6 9H4.5A1.5 1.5 0 0 0 3 10.5Z" fill="currentColor" stroke="none" />
          <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
          <path d="M18.2 7a7.5 7.5 0 0 1 0 10" />
        </svg>
        {/* 未读红点（主人 2027-01-01 追加）：当前公告没点开
            看过时，喇叭钮右上角冒一颗小红点，呼吸式轻闪
            （.ag-announce-dot，慢速脉冲、不刺眼）；点开公告
            即记已读，红点连同闪烁一起消失。位置贴钮的右上
            角内侧，不遮喇叭图形本体；三端同一位置规则。 */}
        {announceUnread && <span className="ag-announce-dot" aria-hidden />}
      </button>
      <button
        type="button"
        aria-label={theme === "dark" ? "切换浅色模式" : "切换深色模式"}
        aria-pressed={theme === "dark"}
        onClick={toggleTheme}
        className="ag-top-menu-item flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition active:scale-[0.92] sm:h-10 sm:w-10"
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

/** 进站欢迎弹窗：标题「欢迎来到鲨银小屋」+ 一句导语，中间
 * 是视频位（主人 2027-01-01 从头重做，详见 WelcomeDialog 处
 * 注释；旧版六条功能介绍已随重做撤掉）。公告功能定名「更新公告」：右
 * 上角入口按钮用这个名字（点开就是本弹窗），以后的「更新
 * 公告」弹窗标题也用这个名字、标题样式与本弹窗同标准（见
 * .ag-glass-title）。本弹窗机制按主人 2027-01-01 再定（覆盖
 * 此前「关闭 / 不再提示」双选旧规）：欢迎弹窗一直留着——
 * 去掉「不再提示」；每次进站都照常弹，关掉只关这一次，
 * 什么都不记，没有永久不再弹的记忆。底部大「关闭」按钮
 * 已按主人 2027-01-01 指示删除，关弹窗只用弹窗右上角 X
 * （点遮罩同效）。
 * 以后有新功能时先备好新公告内容，等主人说发才发，不自动
 * 更新发布；右上角「更新公告」按钮常驻，手动点开不受自动
 * 弹规则影响。注：「更新公告」弹窗与本欢迎弹窗规则不同
 * （别搞混）：公告的「不再提示」不动，且其规则已按主人
 * 2027-01-01 新规改定：公告永不自动弹、只靠喇叭按钮手动
 * 打开，未读靠喇叭红点提醒——详见 ANNOUNCEMENT_ID 处注释。 */

/** 「更新公告」（主人 2026-12-31 定名，与欢迎弹窗是两个弹窗，
 * 规则别搞混）：每条新公告一个 ID；弹窗只留「不再提示」一个
 * 选项，点了把该条 ID 记进 localStorage。右上角「更新公告」
 * 按钮常驻，随时手动点开，不受已停标记影响。公告内容更新不
 * 自动：有新公告先备好，等主人说发才发。本条公告内容是主人
 * 先前给「最近更新」定过的三条功能更新原文。
 * 主人 2027-01-01 新规（覆盖上面旧规）：更新公告不再强制
 * 弹起——取消一切自动弹出，无论新公告还是旧公告，进站都不
 * 自动弹，只能点右上角喇叭按钮打开。未读提醒改走喇叭红点：
 * 没点开看过当前公告（已读标记 !== 本条 ID，且没点过「不再
 * 提示」）时喇叭钮右上角冒呼吸轻闪的小红点，点开即记已读、
 * 红点消失；换新公告（新 ID）红点重新出现。 */
const ANNOUNCEMENT_ID = "2026-12-31";
const ANNOUNCE_DISMISSED_KEY = "ag-matchday-announce-dismissed";
const ANNOUNCE_READ_KEY = "ag-matchday-announce-read";
const ANNOUNCEMENT_ITEMS: Array<{ title: string; desc: string }> = [
  {
    title: "直播三选一",
    desc: "播放按钮可以选择平台观看直播",
  },
  {
    title: "开赛提醒升级",
    desc: "新增通知推送，仅苹果设备可用",
  },
  {
    title: "适配说明",
    desc: "平板效果最佳，手机、电脑持续优化中",
  },
];
const WELCOME_INTRO = "KPL赛程、赛果、积分榜、观赛，一站俱全。";

export function App() {
  // 整页只按分钟走：这里的 now 只喂「还有X天 / 今天」这类按天算的
  // 标签。以前整页每秒重渲染一次（倒计时在顶层），每日赛果/赛程
  // 安排的战队图标跟着每秒被重绘，iPad 上看着就鬼畜抖动；秒级
  // 倒计时收进 NextMatch 自己里面跳，不再牵动下面的图标。
  const now = useNow(60_000);
  // 可折叠区块（赛程安排 / 积分榜 / 鲨银小屋）展开/收起，默认
  // 收起；状态提到顶层，顶部菜单点哪项就先展开哪项再滚过去，
  // 三项行为一致。区块自己的展开/收起按钮也走同一份状态。
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [standingsOpen, setStandingsOpen] = useState(false);
  const [footerOpen, setFooterOpen] = useState(false);
  // 三端版本：当前设备类别，挂到根节点 data-device 供 CSS
  // 按端给值，组件内的按端分支也读它。
  const device = deviceKind();
  // PWA 说明页：点站尾红牌跳过去（单独一页，带图示），返回回主页。
  // 电脑版整套 PWA 都不出现：入口不渲染、说明页也进不去；
  // 手机版和平板版照常。
  const onDesktop = device === "desktop";
  const [pwaGuideOpen, setPwaGuideOpen] = useState(false);
  const openPwaGuide = () => {
    setPwaGuideOpen(true);
    window.scrollTo({ top: 0 });
  };
  const closePwaGuide = () => {
    setPwaGuideOpen(false);
    window.scrollTo({ top: 0 });
  };
  // 进站弹窗（主人 2027-01-01 再定）：欢迎弹窗每次进站都
  // 照常弹，无条件、不读任何标记；「更新公告」取消一切自动
  // 弹出——不再有欢迎关掉后接弹，进站永不自动打开公告，
  // 只能点右上角喇叭按钮手动看。公告未读改用喇叭红点提醒：
  // 已读标记与「不再提示」标记都不是当前公告 ID 时红点亮。
  // localStorage 读不到（隐私模式等）红点也不亮，不打扰访客。
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceUnread, setAnnounceUnread] = useState(false);
  useEffect(() => {
    setWelcomeOpen(true);
    try {
      const announceRead =
        window.localStorage.getItem(ANNOUNCE_READ_KEY) === ANNOUNCEMENT_ID ||
        window.localStorage.getItem(ANNOUNCE_DISMISSED_KEY) === ANNOUNCEMENT_ID;
      setAnnounceUnread(!announceRead);
    } catch {
      // 读不到红点就不亮。
    }
  }, []);
  // 公告关掉：只关公告本身，不再连带别的弹窗（已读在打开
  // 时已记，关掉方式不影响红点）。
  const closeAnnounce = () => setAnnounceOpen(false);
  // 公告「不再提示」：记下这条公告的 ID，并同时记已读，
  // 喇叭红点一并消失。
  const dismissAnnounce = () => {
    try {
      window.localStorage.setItem(ANNOUNCE_DISMISSED_KEY, ANNOUNCEMENT_ID);
      window.localStorage.setItem(ANNOUNCE_READ_KEY, ANNOUNCEMENT_ID);
    } catch {
      // 记不下也没关系，红点下次至多再亮一次。
    }
    setAnnounceUnread(false);
    closeAnnounce();
  };
  // 右上角「更新公告」按钮：手动打开公告（公告唯一的打开
  // 方式），不受已停标记影响，也不连带欢迎弹窗；点开即记
  // 已读，喇叭红点连同闪烁一起消失。
  const openAnnounceManual = () => {
    try {
      window.localStorage.setItem(ANNOUNCE_READ_KEY, ANNOUNCEMENT_ID);
    } catch {
      // 记不下也没关系，红点下次至多再亮一次。
    }
    setAnnounceUnread(false);
    setAnnounceOpen(true);
  };
  // 欢迎弹窗「关闭」：只关这一次，什么都不记，下次进站照常弹。
  const closeWelcome = () => setWelcomeOpen(false);
  const openSection = (id: string) => {
    if (id === "ag-schedule") setScheduleOpen(true);
    else if (id === "ag-standings") setStandingsOpen(true);
    else if (id === "ag-shark-yin") setFooterOpen(true);
    // 等展开后的布局落定再滚，不然目标位置还是收起时的高度。
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      ),
    );
  };
  // KPL官网接口实时数据：页面打开期间持续轮询，不等定时刷新。
  // 有比赛直播中/临开赛（2小时内）每10秒一轮，比分一变每日赛果、
  // 赛程安排、相关比赛立刻更新、比赛一打完积分榜立刻跟上；平时
  // 每30秒一轮盯赛程变动。服务端同节奏决定是否真去拉官方接口
  // （直播约8秒、赛前两天内约25秒、平时约55秒），接口失败保留
  // 已有数据。
  // refetchIntervalInBackground 必须开：TanStack 默认只在页面
  // 「聚焦」时执行定时刷新，iPad PWA/分屏/切后台回来时聚焦状态
  // 经常对不上，轮询就一直空转、比分冻住。切回前台再靠下面的
  // visibilitychange/focus/pageshow 立即补刷一轮。
  const query = useQuery({
    queryKey: ["matches"],
    queryFn: loadMatches,
    staleTime: 0,
    refetchInterval: (q) => {
      const rows = q.state.data?.leagueMatches ?? [];
      const t = Date.now();
      const liveOrImminent = rows.some((m) => {
        const dt = new Date(m.startsAt).getTime() - t;
        return m.status === 1 || (m.status === 0 && dt < 2 * 3600_000 && dt > -5 * 3600_000);
      });
      return liveOrImminent ? 10_000 : 30_000;
    },
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const refetchMatches = query.refetch;
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void refetchMatches();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [refetchMatches]);
  const matches = query.data?.matches ?? [];
  const next =
    matches.find((m) => m.status === 1) ??
    matches.find((m) => m.status === 0 && new Date(m.startsAt).getTime() + 4 * 3600_000 > now);
  const upcoming = matches.filter((m) => m !== next && m.status === 0);
  const past = matches
    .filter((m) => m !== next && m.status === 2)
    .slice()
    .reverse();
  // 相关比赛行上的提醒铃铛订的是联赛比赛（带 matchId、两队
  // 队名），按开赛时刻 + 对手把 AG 赛程行对回联赛行；对不
  // 上（联赛数据还没到/场次对不上）就不挂铃铛，宁缺勿错。
  const reminderByStart = new Map<number, LeagueMatch>();
  for (const lm of query.data?.leagueMatches ?? []) {
    if (lm.camp1 === "成都AG超玩会" || lm.camp2 === "成都AG超玩会") {
      reminderByStart.set(new Date(lm.startsAt).getTime(), lm);
    }
  }
  const reminderFor = (m: Match): LeagueMatch | undefined => {
    const lm = reminderByStart.get(new Date(m.startsAt).getTime());
    return lm && (lm.camp1 === m.opponent || lm.camp2 === m.opponent)
      ? lm
      : undefined;
  };

  if (pwaGuideOpen && !onDesktop) {
    return <PwaGuide onBack={closePwaGuide} />;
  }

  return (
    <div
      data-device={device}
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
        <TopMenu onOpenSection={openSection} onOpenAnnounce={openAnnounceManual} announceUnread={announceUnread} />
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
            {/* Liquid-glass cover over the poster (owner request
                2026-12-31): one glass layer only — art, title, size
                and position untouched. Recipe in theme.css. */}
            <div className="ag-banner-glass" aria-hidden />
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
                  <NextMatch match={next} liveUrl={query.data.league?.liveRoomUrl} />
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
                    <MatchRow key={m.id} match={m} now={now} divider={i > 0} soft reminderMatch={reminderFor(m)} />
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
              <DailyResults matches={query.data.leagueMatches} now={now} updatedAt={query.data.status.attemptedAt} liveUrl={query.data.league?.liveRoomUrl} />
            )}

            {query.data.league && query.data.leagueMatches.length > 0 && (
              <LeagueSchedule
                league={query.data.league}
                matches={query.data.leagueMatches}
                updatedAt={query.data.status.attemptedAt}
                now={now}
                expanded={scheduleOpen}
                onExpandedChange={setScheduleOpen}
              />
            )}

            {query.data.standings && query.data.standings.groups.length > 0 && (
              <StandingsSection
                standings={query.data.standings}
                expanded={standingsOpen}
                onExpandedChange={setStandingsOpen}
              />
            )}


          </div>
        )}
        <SiteFooter open={footerOpen} onToggle={() => setFooterOpen((v) => !v)} />
        {/* PWA 红牌：点开单独说明页。电脑端不显示（onDesktop）。 */}
        {!onDesktop && (
          <button
            type="button"
            onClick={openPwaGuide}
            aria-label="PWA：像App一样打开（点开看添加说明）"
            className="mt-4 block w-full rounded-full bg-[var(--accent)] px-5 py-3 text-center text-[15px] font-black leading-snug text-white shadow-[0_10px_24px_-10px_rgba(230,0,35,0.65)] transition active:scale-[0.99] sm:text-base"
          >
            PWA：像App一样打开
            <span aria-hidden className="ml-1.5 opacity-80">›</span>
          </button>
        )}
        {/* 页脚小字（主人 2027-01-01 定排版）：一条细分隔线与
            上方内容分开；四条信息各自独立一行分开排，不用
            「·」点号连接；字号收小、颜色调淡、行距留白对齐。
            文字一个字不增删，只分行（「版权」由 © 承载）。 */}
        <footer className="mt-8 border-t border-[var(--border)] pb-3 pt-5 text-center">
          <p className="text-xs font-semibold leading-relaxed tracking-wide text-[var(--dim)]">
            © 2026 AG-Matchday.cn
          </p>
          <p className="mt-1 text-[11px] font-medium leading-relaxed text-[var(--dim)] opacity-80">
            非官方粉丝站
          </p>
          <p className="mt-1 text-[11px] font-medium leading-relaxed text-[var(--dim)] opacity-80">
            数据来源：KPL 官网
          </p>
          <p className="mt-1 text-[11px] font-medium leading-relaxed text-[var(--dim)] opacity-80">
            感谢 <span className="text-[var(--accent)]">Sharkie Muse</span>
          </p>
        </footer>
      </main>
      <FeedbackButton />
      {welcomeOpen && (
        <WelcomeDialog onClose={closeWelcome} />
      )}
      {announceOpen && (
        <AnnouncementDialog onClose={closeAnnounce} onDismiss={dismissAnnounce} />
      )}
    </div>
  );
}

/**
 * 进站欢迎弹窗（主人 2027-01-01 从头重做，覆盖 2026-12-31
 * 旧版定稿）：旧版动画与排版主人不满意，整版推翻。新版定调
 * 「动画片片头 + AG 主场」：卡通感、炫酷登场，但红黑金队色、
 * 队徽与球衣条纹一眼是 AG 的地盘，不做通用卡通弹窗。
 * 文案只保留两行（词不变）：标题「欢迎来到鲨银小屋」+ 导语
 * WELCOME_INTRO；旧版六条编号列表整体撤掉。中间是视频位：
 * 主人 2027-01-01 最终定版——16:9 视频框里嵌回阿银 × 小
 * 鲨鱼封面图（与页脚同图），框内只保留一个标准视频播放
 * 键（封面中央一颗圆形半透明键 + 白色 ▶），不要文字按
 * 钮、框下方也没有额外按钮，整个弹窗有且只有这一个播放
 * 键（同日先前「空框 + 点击观看文字药丸」与「按钮挪到框
 * 下改名」两案均作废）；顶部红黑金斜纹花边同日被主人否
 * 掉删除，顶部只剩干净卡边。
 * 标题字是加强版液态玻璃感（主人 2027-01-01 点名要看得出
 * 来）：红金渐变打底 + 每字一层通透高光罩（::after 同字
 * 白渐变压顶）+ 顶部亮线与底部折射光，颜色仍是 AG 红金，
 * 逐字弹跳入场不变；队徽不套外圈，液态玻璃光泽直接覆在
 * 队标本体上（logo 本体不改图，见 .ag-toon-logo-gloss）。
 * 介绍视频 v2 定版已于 2027-01-01 嵌入（WELCOME_VIDEO_SRC
 * 指向打包内的成片）：点播放键即在框内原地把封面换成
 * 播放中的视频，并自动进入原生全屏播放；播放中访客用
 * 原生控件自己切换全屏/半屏或退出全屏回弹窗继续看，不
 * 自造控件。（WELCOME_VIDEO_SRC 为空时的占位蹦键 + 「敬
 * 请期待」小字逻辑保留，填空即自动恢复占位行为。）
 * 2027-01-01 白屏修复：打包内的视频换成网页交付版——与
 * 定版 v2 同内容、同时长（63.4 秒），从 32MB 原片重压到
 * 8.4MB（720p、H.264 High + AAC 96k、约 1.06Mbps、moov
 * 前置支持分段加载）；原片的 4Mbps 码率在空间/WebView 的
 * 媒体通道上请求直接 ERR_FAILED，全屏又抢在首帧之前接管
 * 空视频，双双造成点开白屏。播放流程同步改成「先出画面
 * （playing/canplay）再请求一次全屏」，加载失败退回封面
 * 并提示重试，详见 WelcomeDialog 的播放 effect 注释。
 * 登场（theme.css 的 ag-toon-*）：遮罩淡入 → 弹窗卡片
 * 自己带挤压拉伸蹦入落定 → 队徽徽章弹出 → 标题逐字弹跳
 * 入场（每字落地压扁回弹、带俏皮小倾斜）→ 星光分隔与导
 * 语亮相 → 视频框携封面与播放键在一阵星芒爆发 + 彩带飞
 * 散中登场、播放键弹入后呼吸律动。弹窗上的两个 IP（阿
 * 银 / 小鲨鱼）已按主人 2027-01-01 指示撤下，原「先人后
 * 窗」登场与驻留轻晃一并取消；关闭走 0.3 秒退场动画，
 * 卡片压扁缩小淡出再卸载。
 * 整体比旧版明显缩小一圈。外壳沿用站内规则：三端居中
 * （h-dvh）、可拖动（useDraggableCard 只挂卡片，拖动只动
 * 卡片本身）、关弹窗只用右上角 X
 * （底部大「关闭」按钮已按主人 2027-01-01 指示删除；点遮罩
 * 同样只关这一次）；没有「不再提示」，每次进站都弹（见
 * WELCOME 处注释）。
 */
const WELCOME_VIDEO_SRC: string | null = welcomeIntroVideo;
const WELCOME_TITLE_CHARS = ["欢", "迎", "来", "到", "鲨", "银", "小", "屋"];
/** 登场彩带：红 / 金 / 白 / 粉四色小纸片，从播放键处向
 * 四周炸开再落下（--tx/--ty 落点、--rot 翻滚角、--d 延迟）。 */
const WELCOME_CONFETTI: Array<{
  tx: string;
  ty: string;
  rot: string;
  d: string;
  color: string;
  round?: boolean;
}> = [
  { tx: "-118px", ty: "-64px", rot: "-160deg", d: "0.87s", color: "#ff2b47" },
  { tx: "-72px", ty: "-96px", rot: "120deg", d: "0.93s", color: "#f5c518" },
  { tx: "-30px", ty: "-110px", rot: "-90deg", d: "0.83s", color: "#ffffff", round: true },
  { tx: "26px", ty: "-112px", rot: "150deg", d: "0.89s", color: "#ff2b47" },
  { tx: "74px", ty: "-92px", rot: "-130deg", d: "0.85s", color: "#ff8fa0", round: true },
  { tx: "120px", ty: "-58px", rot: "170deg", d: "0.95s", color: "#f5c518" },
  { tx: "-128px", ty: "6px", rot: "100deg", d: "0.97s", color: "#f5c518", round: true },
  { tx: "132px", ty: "10px", rot: "-110deg", d: "0.91s", color: "#ffffff" },
  { tx: "-58px", ty: "-84px", rot: "200deg", d: "0.99s", color: "#ff8fa0" },
  { tx: "58px", ty: "-80px", rot: "-200deg", d: "0.81s", color: "#ffffff", round: true },
];

function WelcomeDialog({ onClose }: { onClose: () => void }) {
  const drag = useDraggableCard();
  const [leaving, setLeaving] = useState(false);
  const [hopping, setHopping] = useState(false);
  const [teased, setTeased] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedUrlRef = useRef<string | null>(null);
  const ownObjectUrlRef = useRef<string | null>(null);
  const fsRequestedRef = useRef(false);
  const timers = useRef<Array<number>>([]);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      if (ownObjectUrlRef.current) {
        try { URL.revokeObjectURL(ownObjectUrlRef.current); } catch { /* ignore */ }
        ownObjectUrlRef.current = null;
      }
    },
    [],
  );
  // 预加载（主人定版修复 2027-01-01）：弹窗一打开就预先拉取
  // 并拼好视频 Blob，不等点击。公开站的视频是分片 base64 文本，
  // 以前点播放后才拉分片拼 Blob，等拼好时浏览器「用户手势」
  // 窗口已过，play 后的全屏请求被拒、只能框内播放。现在：
  // 1) <video> 在弹窗打开时就挂载（封面盖在上面，preload=auto），
  //    静态站加载器一看到它就开始拉分片；
  // 2) 这里再主动调静态加载器暴露的 __agAssetLoad（与加载器
  //    共用同一份缓存，只拉一次）或直接 fetch 直链视频拼 Blob，
  //    拼好后把 Blob URL 喂给 <video>。
  // 预加载全程异步，不阻塞弹窗打开；失败时 resolvedVideoUrl
  // 保持原址/为空，走原有降级（框内播放、失败退回封面）。
  useEffect(() => {
    if (!WELCOME_VIDEO_SRC) return;
    let cancelled = false;
    const src = WELCOME_VIDEO_SRC;
    const win = window as unknown as { __agAssetLoad?: (n: string) => Promise<string> };
    if (src.startsWith("asset:") && typeof win.__agAssetLoad === "function") {
      const name = src.slice(6);
      win.__agAssetLoad(name).then((url) => {
        if (cancelled) return;
        resolvedUrlRef.current = url;
        setResolvedVideoUrl(url);
      }).catch(() => { /* 预加载失败走降级 */ });
      return () => { cancelled = true; };
    }
    if (src.startsWith("asset:")) {
      // 没有加载器暴露时的手动分片拼装（与加载器同规则）。
      void (async () => {
        try {
          const name = src.slice(6);
          const isParts = name.endsWith(".parts");
          let text = "";
          if (isParts) {
            const base = name.slice(0, -6);
            for (let i = 0; ; i++) {
              const r = await fetch(`./assets/${base}.part${i}.txt`);
              if (!r.ok) break;
              text += await r.text();
            }
            if (!text) throw new Error("no parts");
          } else {
            const r = await fetch(`./assets/${name}`);
            if (!r.ok) throw new Error("fetch failed");
            text = await r.text();
          }
          const bin = atob(text.trim());
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const url = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
          if (cancelled) { URL.revokeObjectURL(url); return; }
          ownObjectUrlRef.current = url;
          resolvedUrlRef.current = url;
          setResolvedVideoUrl(url);
        } catch { /* 预加载失败走降级 */ }
      })();
      return () => { cancelled = true; };
    }
    // Muse 空间版：直链 mp4，fetch 成 Blob 让点击时数据已就绪。
    void (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error("fetch failed");
        const blob = await res.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        ownObjectUrlRef.current = url;
        resolvedUrlRef.current = url;
        setResolvedVideoUrl(url);
      } catch {
        if (!cancelled) { resolvedUrlRef.current = src; setResolvedVideoUrl(src); }
      }
    })();
    return () => { cancelled = true; };
  }, []);
  // 降级兜底：只有同步全屏没发出去时（视频元素还没就绪 /
  // 预加载未完成就点了播放），才沿用旧逻辑——等 playing /
  // canplay 后补一次全屏尝试；被拒就留在框内播放。
  useEffect(() => {
    if (!playing) return;
    if (fsRequestedRef.current) return;
    const v = videoRef.current;
    if (!v) return;
    let fsAsked = false;
    const askFullscreen = () => {
      if (fsAsked) return;
      fsAsked = true;
      const vv = v as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
      try {
        if (typeof v.requestFullscreen === "function") {
          v.requestFullscreen().catch(() => {
            try { vv.webkitEnterFullscreen?.(); } catch { /* 留在框内 */ }
          });
        } else {
          vv.webkitEnterFullscreen?.();
        }
      } catch { /* 全屏失败不影响播放 */ }
    };
    const onReady = () => askFullscreen();
    v.addEventListener("playing", onReady);
    v.addEventListener("canplay", onReady);
    v.play().catch(() => {});
    return () => {
      v.removeEventListener("playing", onReady);
      v.removeEventListener("canplay", onReady);
    };
  }, [playing, resolvedVideoUrl]);
  const beginClose = (after: () => void) => {
    if (leaving) return;
    setLeaving(true);
    timers.current.push(window.setTimeout(after, 300));
  };
  const handleClose = () => beginClose(onClose);
  const handlePlay = () => {
    if (WELCOME_VIDEO_SRC) {
      setVideoFailed(false);
      const v = videoRef.current;
      if (v) {
        // 关键：play 与全屏必须在同一次点击手势内同步发出。
        // 视频已在弹窗打开时预加载并挂载，这里不 await、
        // 不等事件，同步连发两步，手势窗口不会过期。视频
        // 元素在点击前只被封面盖住、绝不 visibility:hidden
        // 或 display:none——WebKit（iPhone/iPad）会拒绝让
        // 不可见的视频进全屏，Chromium 容忍但不能赌。
        fsRequestedRef.current = true;
        try {
          const p = v.play();
          if (p) p.catch(() => {});
        } catch { /* play 失败由 onError / 降级处理 */ }
        try {
          const vv = v as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
          if (typeof v.requestFullscreen === "function") {
            const fp = v.requestFullscreen();
            if (fp && typeof (fp as Promise<void>).catch === "function") {
              (fp as Promise<void>).catch(() => {
                try { vv.webkitEnterFullscreen?.(); } catch { /* 留在框内 */ }
              });
            }
          } else if (typeof vv.webkitEnterFullscreen === "function") {
            vv.webkitEnterFullscreen();
          }
        } catch {
          try { (v as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.(); } catch { /* 留在框内 */ }
        }
        setPlaying(true);
        return;
      }
      fsRequestedRef.current = false;
      setPlaying(true);
      return;
    }
    // 视频还没做好：播放键是占位——键再蹦一次，框底短暂
    // 浮现「介绍视频 · 敬请期待」小字提示。
    setHopping(true);
    setTeased(true);
    timers.current.push(window.setTimeout(() => setHopping(false), 580));
    timers.current.push(window.setTimeout(() => setTeased(false), 2300));
  };
  return createPortal(
    <div
      className={`ag-toon fixed inset-0 z-[80] flex h-dvh items-center justify-center p-4${leaving ? " ag-toon-leaving" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="欢迎来到鲨银小屋"
    >
      <button
        type="button"
        aria-label="关闭欢迎弹窗"
        className="ag-toon-backdrop absolute inset-0 h-full w-full cursor-default"
        style={{ background: "rgba(16, 5, 9, 0.55)", backdropFilter: "blur(5px)" }}
        onClick={handleClose}
      />
      <div className="ag-toon-wrap relative w-full max-w-[408px]">
        {/* 两个 IP（阿银 / 小鲨鱼）已按主人 2027-01-01 指示
            从弹窗上撤下，连同「先人后窗」登场与驻留轻晃一并
            取消：登场就是弹窗卡片自己蹦进来。拖动只挂在卡片
            外的内层 div 上，只动卡片本身。 */}
        <div {...drag.handlers} style={drag.style} className="relative">
        <div
          className="ag-toon-card relative w-full overflow-hidden rounded-[26px] text-white"
          style={{
            background:
              "radial-gradient(130% 70% at 50% -10%, rgba(255, 43, 71, 0.28), transparent 60%), radial-gradient(90% 55% at 50% 112%, rgba(245, 197, 24, 0.13), transparent 62%), linear-gradient(180deg, #221016 0%, #170a10 58%, #12070c 100%)",
            border: "1px solid rgba(255, 122, 134, 0.4)",
          }}
        >
        {/* 卡面氛围：顶部红光穹 + 内侧边缘高光，只覆表面不接手势。 */}
        <span
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(120% 60% at 50% -12%, rgba(255, 133, 143, 0.13), transparent 62%)",
            boxShadow:
              "inset 0 1.5px 0 rgba(255, 196, 203, 0.4), inset 0 -1px 0 rgba(255, 96, 112, 0.22), inset 12px 0 22px -14px rgba(255, 110, 122, 0.28), inset -12px 0 22px -14px rgba(255, 110, 122, 0.28)",
          }}
          aria-hidden
        />
        <div className="relative px-6 pb-6 pt-7">
          <button
            type="button"
            aria-label="关闭"
            onClick={handleClose}
            className="ag-toon-pop absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-white transition active:scale-90"
            style={{
              animationDelay: "0.7s",
              background: "rgba(0, 0, 0, 0.45)",
              border: "2px solid rgba(255, 255, 255, 0.35)",
              boxShadow: "0 3px 0 rgba(0, 0, 0, 0.35)",
            }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          {/* 队徽：AG 官方队标本体不改图（官方 logo 原样），
              不套任何外圈/底座（主人 2027-01-01 明确去掉玻璃
              圈）；队标本体放大显示，玻璃感直接覆在队标图形
              本身上——光泽层（.ag-toon-logo-gloss 的渐变）用
              队标自身的 alpha 蒙版裁剪，蒙版图直接内联在光泽
              层 style 上（与 img 同样按文档基址解析；写进外部
              CSS 的话相对路径会按样式表位置解析、多出一层
              assets/ 而 404，光泽层会被整体遮掉）。像隔着一
              层玻璃看队标。弹入登场。 */}
          <div className="ag-toon-pop relative text-center" style={{ animationDelay: "0.45s" }}>
            <span className="ag-toon-logo mx-auto" aria-hidden>
              <img src={logoAg} alt="" className="h-[72px] w-[72px] object-contain" draggable={false} />
              <span
                className="ag-toon-logo-gloss"
                style={{
                  WebkitMaskImage: `url(${logoAg})`,
                  maskImage: `url(${logoAg})`,
                }}
              />
            </span>
          </div>
          {/* 标题逐字弹跳入场：每字带小倾斜轮流落定。 */}
          <h2 className="ag-toon-title mt-3.5 text-center text-[34px] font-black leading-none sm:text-[37px]" aria-label="欢迎来到鲨银小屋">
            {WELCOME_TITLE_CHARS.map((ch, i) => (
              <span
                key={i}
                className="ag-toon-char"
                data-char={ch}
                style={{
                  animationDelay: `${0.53 + i * 0.055}s`,
                  ["--tilt" as string]: i % 2 === 0 ? "-2.2deg" : "1.8deg",
                }}
                aria-hidden
              >
                {ch}
              </span>
            ))}
          </h2>
          <div className="ag-toon-pop mt-3.5 flex items-center justify-center gap-2" style={{ animationDelay: "1.03s" }} aria-hidden>
            <span className="h-[2.5px] w-10 rounded-full" style={{ background: "linear-gradient(90deg, transparent, #f5c518)" }} />
            <span className="text-[14px] leading-none text-[#f5c518]">✦</span>
            <span className="h-[2.5px] w-2.5 rounded-full bg-[#ff2b47]" />
            <span className="text-[14px] leading-none text-[#ff8fa0]">✦</span>
            <span className="h-[2.5px] w-10 rounded-full" style={{ background: "linear-gradient(90deg, #f5c518, transparent)" }} />
          </div>
          <p
            className="ag-toon-pop ag-toon-intro mt-3.5 text-center text-[15px] font-bold leading-relaxed tracking-[0.06em]"
            style={{ animationDelay: "1.11s", color: "rgba(255, 235, 238, 0.92)" }}
          >
            {WELCOME_INTRO}
          </p>
          {/* 视频位（主人 2027-01-01 最终定版）：16:9 框里嵌
              回阿银 × 小鲨鱼封面（与页脚同图，铺满 + 轻暗角），
              框内有且只有一个播放键——封面中央的标准视频播
              放键（圆形半透明键 + 白色 ▶），没有文字按钮，
              框外也没有别的播放按钮。星芒在键后炸开、彩带从
              键处飞散、四角星光照旧——卡通登场劲儿不减。视
              频就绪后（WELCOME_VIDEO_SRC 非空）点播放键在框
              内原地把封面换成播放中的视频。 */}
          <div className="ag-toon-stage relative mt-5">
            <div
              className="relative w-full rounded-[20px] p-[3px]"
              style={{
                background: "linear-gradient(135deg, #f5c518 0%, #ff2b47 52%, #e60023 100%)",
                boxShadow: "0 14px 30px -12px rgba(230, 0, 35, 0.55), 0 4px 0 rgba(0, 0, 0, 0.3)",
              }}
            >
              <div
                className="relative aspect-video overflow-hidden rounded-[17px]"
                style={{
                  background:
                    "radial-gradient(120% 95% at 50% 0%, rgba(255, 43, 71, 0.16), transparent 55%), linear-gradient(180deg, #1d0d14 0%, #0d0509 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255, 196, 203, 0.22), inset 0 -14px 26px -18px rgba(245, 197, 24, 0.25)",
                }}
              >
                {WELCOME_VIDEO_SRC ? (
                  <video
                    ref={videoRef}
                    src={resolvedVideoUrl ?? WELCOME_VIDEO_SRC}
                    className="absolute inset-0 h-full w-full object-cover"
                    controls={playing}
                    playsInline
                    preload="auto"
                    poster={aYinSharkieScene}
                    aria-hidden={!playing}
                    onError={(e) => {
                      const s = e.currentTarget.getAttribute("src") ?? "";
                      if (s.startsWith("asset:")) return;
                      if (!playing) return;
                      fsRequestedRef.current = false;
                      setPlaying(false);
                      setVideoFailed(true);
                    }}
                  />
                ) : null}
                {!playing && (
                  <>
                    {/* 封面：阿银 × 小鲨鱼（与页脚「鲨银小屋」
                        同图），铺满整个 16:9 框；上面轻压一层
                        暗角，只为让中央播放键更醒目。 */}
                    <img
                      src={aYinSharkieScene}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                      draggable={false}
                    />
                    <span
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(90% 90% at 50% 50%, transparent 46%, rgba(10, 3, 6, 0.38) 100%), linear-gradient(180deg, rgba(13, 5, 9, 0.08), rgba(13, 5, 9, 0.2))",
                      }}
                      aria-hidden
                    />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative">
                      <span className="ag-toon-burst" aria-hidden />
                {/* 全弹窗唯一的播放键：标准视频播放键——封面
                    中央一颗圆形半透明键 + 白色 ▶，无文字。 */}
                <button
                  type="button"
                  onClick={handlePlay}
                  aria-label="播放本站介绍视频"
                  className={`${hopping ? "ag-toon-btn-hop" : "ag-toon-play"} relative flex h-[72px] w-[72px] items-center justify-center rounded-full text-white transition active:scale-95`}
                  style={{
                    background: "rgba(12, 4, 8, 0.55)",
                    border: "2px solid rgba(255, 255, 255, 0.9)",
                    boxShadow: "0 10px 26px -8px rgba(0, 0, 0, 0.6)",
                    backdropFilter: "blur(3px)",
                  }}
                >
                  <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor" aria-hidden>
                    <path d="M8.5 5.8v12.4c0 .9.98 1.46 1.74.98l9.3-6.2a1.14 1.14 0 0 0 0-1.96l-9.3-6.2A1.14 1.14 0 0 0 8.5 5.8Z" />
                  </svg>
                </button>
                <span aria-hidden>
                  {WELCOME_CONFETTI.map((c, i) => (
                    <span
                      key={i}
                      className="ag-toon-confetti"
                      style={{
                        ["--tx" as string]: c.tx,
                        ["--ty" as string]: c.ty,
                        ["--rot" as string]: c.rot,
                        animationDelay: c.d,
                        background: c.color,
                        borderRadius: c.round ? "9999px" : "2px",
                      }}
                    />
                  ))}
                </span>
                <span className="ag-toon-sparkle left-[-30px] top-[-10px] text-[15px] text-[#f5c518]" style={{ animationDelay: "1.15s" }} aria-hidden>✦</span>
                <span className="ag-toon-sparkle right-[-28px] top-[-8px] text-[12px] text-[#ff8fa0]" style={{ animationDelay: "1.29s" }} aria-hidden>✦</span>
                <span className="ag-toon-sparkle bottom-[-9px] left-[-20px] text-[12px] text-white" style={{ animationDelay: "1.41s" }} aria-hidden>✦</span>
                <span className="ag-toon-sparkle bottom-[-7px] right-[-22px] text-[14px] text-[#f5c518]" style={{ animationDelay: "1.23s" }} aria-hidden>✦</span>
                    </div>
                  </div>
                    {/* 视频未就绪时点播放键的占位提示：框底短暂
                        浮现一行小字，不是按钮，2.3 秒后消失。 */}
                    {teased && (
                      <span
                        className="absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-white"
                        style={{ background: "rgba(10, 3, 6, 0.62)" }}
                      >
                        介绍视频 · 敬请期待
                      </span>
                    )}
                    {/* 视频加载失败的回退提示（常驻到下次点击）：
                        封面和播放键都还在，点键即重试。 */}
                    {videoFailed && (
                      <span
                        className="absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-white"
                        style={{ background: "rgba(10, 3, 6, 0.62)" }}
                      >
                        视频加载失败，点播放键重试
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          {/* 视频框下方一行小字（主人 2027-01-01 定稿原文）：
              字小、色淡、不抢眼，随视频框之后轻轻亮相，弹窗底
              部就到这行为止。 */}
          <p
            className="ag-toon-pop mt-3 text-center text-[12.5px] leading-relaxed tracking-[0.05em]"
            style={{ animationDelay: "1.32s", color: "rgba(255, 235, 238, 0.55)" }}
          >
            点击视频，阿银和 Sharkie Muse 带你介绍小屋
          </p>
          {/* 底部大「关闭」按钮已按主人 2027-01-01 指示删除：
              关弹窗只用右上角 X（点遮罩同样只关这一次）；没有
              「不再提示」，每次进站都照常弹。按钮腾出的空间
              给了上面加回的 16:9 视频框。 */}
        </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * 「更新公告」弹窗（主人 2026-12-31 定名，与欢迎弹窗分开）：
 * 标题「更新公告」，样式与欢迎弹窗同标准（深色玻璃 + AG 红、
 * .ag-glass-title 红金大字号主标题、同套入场动效）。内容与
 * 样式按主人 2027-01-01 新规原样保留，只去掉自动触发：本
 * 弹窗永不自动弹，只能点右上角喇叭按钮打开；仍只留「不再
 * 提示」一个按钮选项（点了记下这条 ID 并记已读）；右上角
 * X 与点遮罩只是关掉这一次。未读提醒走喇叭红点（见
 * ANNOUNCEMENT_ID 处注释）。
 */
function AnnouncementDialog({
  onClose,
  onDismiss,
}: {
  onClose: () => void;
  onDismiss: () => void;
}) {
  const drag = useDraggableCard();
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex h-dvh items-center justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="更新公告"
    >
      <button
        type="button"
        aria-label="关闭更新公告弹窗"
        className="ag-welcome-backdrop absolute inset-0 h-full w-full cursor-default"
        style={{ background: "rgba(24, 8, 14, 0.52)", backdropFilter: "blur(6px)" }}
        onClick={onClose}
      />
      <div
        {...drag.handlers}
        className="ag-welcome-card relative w-full max-w-[424px] overflow-hidden rounded-[24px] text-white shadow-[var(--shadow-sm)]"
        style={{
          ...drag.style,
          background: "rgba(26, 11, 17, 0.88)",
          backdropFilter: "blur(20px) saturate(1.6)",
          WebkitBackdropFilter: "blur(20px) saturate(1.6)",
          border: "1px solid rgba(255, 122, 134, 0.35)",
        }}
      >
        <span
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: "linear-gradient(90deg, #e60023, #ff2b47 45%, #f5c518)" }}
          aria-hidden
        />
        <span
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(115deg, rgba(255, 150, 160, 0.16) 0%, rgba(255, 90, 105, 0.05) 32%, transparent 56%), radial-gradient(120% 62% at 50% -12%, rgba(255, 133, 143, 0.14), transparent 62%)",
            boxShadow:
              "inset 0 1.5px 0 rgba(255, 196, 203, 0.45), inset 0 -1px 0 rgba(255, 96, 112, 0.25), inset 14px 0 24px -14px rgba(255, 110, 122, 0.3), inset -14px 0 24px -14px rgba(255, 110, 122, 0.3)",
          }}
          aria-hidden
        />
        <span className="ag-welcome-sweep" aria-hidden />
        <div className="ag-dialog-pad relative p-5 pt-6 sm:p-6 sm:pt-7">
          <div className="ag-welcome-item relative text-center" style={{ animationDelay: "60ms" }}>
            <button
              type="button"
              aria-label="关闭"
              onClick={onClose}
              className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition active:scale-[0.92]"
              style={{ background: "rgba(255, 255, 255, 0.1)" }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
            <span
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-full"
              style={{ background: "rgba(255, 43, 71, 0.18)", color: "#ff5c72" }}
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5v3A1.5 1.5 0 0 0 4.5 15H6l5 4V5L6 9H4.5A1.5 1.5 0 0 0 3 10.5Z" fill="currentColor" stroke="none" />
                <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
                <path d="M18.2 7a7.5 7.5 0 0 1 0 10" />
              </svg>
            </span>
            <h2 className="ag-glass-title mt-3 text-[34px] font-black leading-tight sm:text-[40px]">更新公告</h2>
          </div>
          <ul className="mt-5 space-y-3.5">
            {ANNOUNCEMENT_ITEMS.map((item, i) => (
              <li
                key={item.title}
                className="ag-welcome-item flex gap-3"
                style={{ animationDelay: `${150 + i * 60}ms` }}
              >
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                  style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-black leading-snug">{item.title}</span>
                  <span
                    className="mt-1 block text-[15px] font-semibold leading-[1.75]"
                    style={{ color: "rgba(255, 255, 255, 0.88)" }}
                  >
                    {item.desc}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="ag-welcome-item mt-5" style={{ animationDelay: "380ms" }}>
            <button
              type="button"
              onClick={onDismiss}
              className="w-full rounded-full py-3 text-[15px] font-black text-[var(--on-accent)] transition active:scale-[0.98]"
              style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
            >
              不再提示
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** 自制浏览器菜单模拟图：五行，红框是要点的那一项。 */
function PwaMenuMock({
  rows,
}: {
  rows: Array<{ label: string; d: string; target?: boolean }>;
}) {
  return (
    <div
      aria-hidden
      className="mt-3 rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[15px] font-semibold"
    >
      {rows.map((row) =>
        row.target ? (
          <div
            key={row.label}
            className="my-1 flex items-center gap-3 rounded-2xl border-2 border-[var(--accent)] px-3 py-3 font-black"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[var(--accent)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path d="M12 9v6M9 12h6" />
            </svg>
            {row.label}
          </div>
        ) : (
          <div
            key={row.label}
            className="flex items-center gap-3 border-b border-[var(--border)] px-3 py-3 text-[var(--dim)] last:border-b-0"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={row.d} />
            </svg>
            {row.label}
          </div>
        ),
      )}
    </div>
  );
}

const pwaBar =
  "mt-4 flex items-center justify-between rounded-3xl border border-[var(--border)] bg-[var(--bg)] px-6 py-3 text-[var(--dim)]";
const pwaRing =
  "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[var(--accent)]";

/** PWA 说明页：每端三步，无多余注释。 */
function PwaGuide({ onBack }: { onBack: () => void }) {
  const stepNo =
    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[13px] font-black text-white";
  const card =
    "mt-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]";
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
      <main className="relative mx-auto w-full max-w-[760px] px-4 pb-12 pt-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回 AG Matchday 主页"
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-black shadow-[var(--shadow-sm)] transition active:scale-[0.98]"
        >
          ← 返回
        </button>
        <h1 className="mt-5 text-2xl font-black leading-tight sm:text-3xl">
          添加到主屏幕
        </h1>
        {/* PWA 介绍：单独一个框，放在安装步骤上面，不塞进步骤里。
            话术口径（主人 2027-01-01 修订）：「装到主屏幕当 App
            用」全平台（含安卓、华为）都成立；但「通知推送」仅
            苹果设备（iPhone/iPad）可用——国内安卓因谷歌推送通
            道不可用收不到推送，安卓用户请用邮箱提醒。两件事分
            开说清，不再写「安卓苹果华为都能用」把推送也包进去，
            底部也不再点名对国内安卓推送无效的浏览器。 */}
        <section className={card} aria-label="PWA 介绍">
          <h2 className="text-lg font-black">什么是 PWA？</h2>
          <p className="mt-2 text-[15px] font-semibold leading-relaxed">
            把 AG Matchday 装到主屏幕，一点就开，跟小程序、App 一样顺手，再也不用输网址啦。
          </p>
          <ul className="mt-3 space-y-2 text-[15px] font-semibold leading-relaxed">
            {[
              "比赛快开始，苹果设备能直接收到通知推送，不怕错过",
              "打开快，还能缓存，网络差的时候也能看赛程",
              "不用下载安装，不占手机空间，也不用过应用商店审核",
              "装到主屏幕当 App 用，安卓、苹果、华为都能用",
            ].map((line, i) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className={stepNo}>{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[15px] font-semibold leading-relaxed text-[var(--dim)]">
            通知推送仅苹果设备可用，需先添加到主屏幕；安卓收不到推送，请用邮箱提醒。
          </p>
        </section>
        <section className={card} aria-label="iPhone 手机添加方法">
          <h2 className="text-lg font-black">iPhone 手机</h2>
          <ol className="mt-3 space-y-3 text-[15px] font-semibold leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>1</span>
              <span>用浏览器打开 ag-matchday.cn</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>2</span>
              <span className="flex flex-wrap items-center gap-x-1.5">
                点分享按钮
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 shrink-0 text-[var(--accent)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M12 15V4" />
                  <path d="m7 8 5-5 5 5" />
                  <path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" />
                </svg>
                （底部）
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>3</span>
              <span>「添加到主屏幕」→「添加」</span>
            </li>
          </ol>
          {/* 自制模拟一：浏览器底部栏，红圈是分享按钮。 */}
          <div aria-hidden className={pwaBar}>
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m14 5-7 7 7 7" /></svg>
            <svg viewBox="0 0 24 24" className="h-7 w-7 opacity-50" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m10 5 7 7-7 7" /></svg>
            <span className={pwaRing}>
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-[var(--accent)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" /></svg>
            </span>
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4a2 2 0 0 1 2-2h12v18H7a2 2 0 0 0-2 2z M5 18a2 2 0 0 1 2-2h12" /></svg>
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
          </div>
          <PwaMenuMock
            rows={[
              { label: "将书签添加到…", d: "M5 4a2 2 0 0 1 2-2h12v18H7a2 2 0 0 0-2 2z M5 18a2 2 0 0 1 2-2h12" },
              { label: "添加到个人收藏", d: "m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z" },
              { label: "添加到快速备忘录", d: "M5 4h14v16H5z M8 15c2-4 3-4 4 0s2 4 4 0" },
              { label: "在页面上查找", d: "M6 3h9l4 4v14H6z M15 3v4h4 M11 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6z m2.2-2.2L15 16.5" },
              { label: "添加到主屏幕", d: "", target: true },
            ]}
          />
        </section>

        <section className={card} aria-label="安卓手机添加方法">
          <h2 className="text-lg font-black">安卓手机</h2>
          <ol className="mt-3 space-y-3 text-[15px] font-semibold leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>1</span>
              <span>用浏览器打开 ag-matchday.cn</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>2</span>
              <span>点浏览器右上角竖三点</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>3</span>
              <span>选「添加到主屏幕」或「安装应用」→ 确认</span>
            </li>
          </ol>
          {/* 自制模拟一：浏览器顶部栏，红圈是右上角菜单。 */}
          <div aria-hidden className={pwaBar}>
            <span className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14px] font-semibold">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              <span className="truncate">ag-matchday.cn</span>
            </span>
            <span className={`${pwaRing} ml-3`}>
              <span className="flex flex-col items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
              </span>
            </span>
          </div>
          <PwaMenuMock
            rows={[
              { label: "新建标签页", d: "M12 5v14M5 12h14" },
              { label: "历史记录", d: "M4 12a8 8 0 1 1 2.3 5.6M4 12H2m2 0 2-2M12 8v4l3 2" },
              { label: "下载内容", d: "M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" },
              { label: "设置", d: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1M7.7 16.3l-2.1 2.1" },
              { label: "添加到主屏幕", d: "", target: true },
            ]}
          />
        </section>

        <section className={card} aria-label="华为手机添加方法">
          <h2 className="text-lg font-black">华为手机</h2>
          <ol className="mt-3 space-y-3 text-[15px] font-semibold leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>1</span>
              <span>用浏览器打开 ag-matchday.cn</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>2</span>
              <span>点浏览器右下角四个点</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className={stepNo}>3</span>
              <span>「添加至桌面」→ 添加</span>
            </li>
          </ol>
          {/* 自制模拟：浏览器底部栏，红圈是右下角四个点。 */}
          <div aria-hidden className={pwaBar}>
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m14 5-7 7 7 7" /></svg>
            <svg viewBox="0 0 24 24" className="h-7 w-7 opacity-50" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m10 5 7 7-7 7" /></svg>
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m4 11 8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5" /></svg>
            <span className="flex h-7 w-9 items-center justify-center rounded-lg border-2 border-current text-[13px] font-black">99</span>
            <span className={pwaRing}>
              <span className="grid grid-cols-2 gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text)]" />
              </span>
            </span>
          </div>
          <PwaMenuMock
            rows={[
              { label: "添加书签", d: "m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z" },
              { label: "添加至桌面", d: "", target: true },
              { label: "分享", d: "M12 15V4m0 0L8 8m4-4 4 4M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" },
              { label: "翻译", d: "M4 6h9M8.5 4v2c0 4-2.5 7.5-5.5 9.5M6 9c1.5 3 4.5 5.5 8 6.5M13 20l4-9 4 9M14.5 16.5h5" },
              { label: "全屏浏览", d: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" },
            ]}
          />
        </section>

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
function SloganTag({ theme, variant, phone = false }: { theme: TeamTheme; variant: "hero" | "row" | "atlas"; phone?: boolean }) {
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
          : phone
            ? // 相关比赛手机端（主人 2026-12-31 晚定版）：口号
              // 必须一行完整显示——原省略号截断作废、「太长换
              // 两行」的办法也作废。手机端标签按内容自适应加
              // 宽（在本行左侧空间内）、字号再收一档到 11px、
              // nowrap 不换行不截断；标签组已由父行里的换行
              // 点强制另起一行，口号牌本身绝不折行；与右侧
              // 「X天」牌之间隔着列间 gap-3 的 12px 空隙。
              // 只落 MatchRow 的 phone 档，每日赛果/赛程的
              // LeagueRow 与平板/电脑仍走下面原分支。
              "whitespace-nowrap px-2 py-0.5 text-[11px] leading-[1.2] sm:px-2.5 sm:text-[15px]"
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
function DailyResults({ matches, now, updatedAt, liveUrl }: { matches: LeagueMatch[]; now: number; updatedAt: string | null; liveUrl?: string }) {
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
                    ? "ag-today-chip"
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
                    <span className="ag-today-chip inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11px] font-black leading-none">
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />
                      今天
                    </span>
                  )}
                  {group.items.some((m) => m.status === 1) && (
                    <span className="ag-red-chip rounded-full px-2 py-px text-[11px] font-black">直播中</span>
                  )}
                </h3>
              )}
              {/* 每场一张独立卡片：圆角描边 + 行距分开，不再连成一片。 */}
              <ul className="space-y-3 sm:space-y-4">
                {group.items.map((m) => (
                  <LeagueRow key={m.matchId} match={m} liveUrl={liveUrl} />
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
  expanded,
  onExpandedChange,
}: {
  league: { id: string; name: string; liveRoomUrl: string };
  matches: LeagueMatch[];
  updatedAt: string | null;
  now: number;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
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
    onExpandedChange(next);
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
                <span className="ag-today-chip inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11px] font-black leading-none">
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />
                      今天
                    </span>
              )}
              {day.items.some((m) => m.status === 1) && (
                <span className="ag-red-chip rounded-full px-2 py-px text-[11px] font-black">直播中</span>
              )}
            </h3>
            <ul className="space-y-3 sm:space-y-4">
              {day.items.map((m) => (
                <LeagueRow key={m.matchId} match={m} liveUrl={league.liveRoomUrl} />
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


/**
 * 意见反馈：页面右下角悬浮信封，点开简洁弹窗写意见，
 * 联系邮箱选填。提交到提醒服务器限频后发邮件给站长，
 * 收件地址只在服务端，前端不暴露。
 */
function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState(() => storedReminderEmail());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // 卡片可拖动（主人 2027-01-01 定）：本组件常驻，关掉时把
  // 偏移复位，重开回到居中默认位。
  const drag = useDraggableCard();
  useEffect(() => {
    if (!open) drag.reset();
  }, [open ]);

  useEffect(() => {
    if (open && !done) textareaRef.current?.focus();
  }, [open, done]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = message.trim();
    const contact = contactEmail.trim();
    if (text.length < 2) {
      setError("请先写下你的意见");
      textareaRef.current?.focus();
      return;
    }
    if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact)) {
      setError("联系邮箱格式不正确");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitFeedback(text, contact);
      setDone(true);
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  // 红色信封悬浮钮三端都挂（2026-12-30 曾按主人要求在手机
  // 端去掉，2026-12-31 主人同意恢复：手机版重新显示，平板/
  // 电脑保持原样）。
  return (
    <>
      <button
        type="button"
        aria-label="意见反馈"
        onClick={() => {
          setOpen(true);
          setDone(false);
          setError(null);
        }}
        className="bottom-safe-offset-5 fixed right-4 z-[70] flex h-12 w-12 items-center justify-center rounded-full text-[var(--on-accent)] shadow-[0_12px_28px_-10px_rgba(230,0,35,0.7)] transition active:scale-[0.94] sm:right-6"
        style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex h-dvh items-center justify-center p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="意见反馈"
          >
            <button
              type="button"
              aria-label="关闭意见反馈弹窗"
              className="absolute inset-0 h-full w-full cursor-default"
              style={{ background: "rgba(24, 8, 14, 0.52)", backdropFilter: "blur(6px)" }}
              onClick={() => setOpen(false)}
            />
            <div
              {...drag.handlers}
              className="relative w-full max-w-[480px] overflow-hidden rounded-[24px] text-[var(--text)] shadow-[var(--shadow-sm)]"
              style={{ ...drag.style, background: "var(--surface)", border: "1px solid var(--border)" }}
            >
              <span
                className="absolute inset-x-0 top-0 h-1"
                style={{ background: "linear-gradient(90deg, #e60023, #ff2b47 45%, #f5c518)" }}
                aria-hidden
              />
              <div className="p-6 pt-7 sm:p-7 sm:pt-8">
                <div className="relative text-center">
                  <button
                    type="button"
                    aria-label="关闭"
                    onClick={() => setOpen(false)}
                    className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-[0.92]"
                    style={{ background: "var(--accent-soft)" }}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                  <span
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-[var(--accent)]"
                    style={{ background: "var(--accent-soft)" }}
                    aria-hidden
                  >
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="2.5" />
                      <path d="m4 7 8 6 8-6" />
                    </svg>
                  </span>
                  <h2 className="mt-3 text-2xl font-black leading-none">意见反馈</h2>
                </div>
                {done ? (
                  <div className="mt-5 text-center">
                    <p className="text-base font-black">已收到，谢谢你的意见</p>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="mt-5 w-full rounded-full py-3 text-[15px] font-black text-[var(--on-accent)] transition active:scale-[0.98]"
                      style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                    >
                      完成
                    </button>
                  </div>
                ) : (
                  <form className="mt-6" onSubmit={(e) => void submit(e)} noValidate>
                    <label htmlFor="feedback-message" className="text-sm font-black">
                      你的意见
                    </label>
                    <textarea
                      {...FIELDS.submitFeedback.message}
                      ref={textareaRef}
                      id="feedback-message"
                      rows={4}
                      placeholder="想说什么都可以写在这里"
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        setError(null);
                      }}
                      className="mt-2 w-full resize-none rounded-2xl px-4 py-3 text-base font-semibold text-[var(--text)] outline-none"
                      style={{
                        background: "var(--bg)",
                        border: `1.5px solid ${error ? "var(--accent)" : "var(--border)"}`,
                      }}
                    />
                    <label htmlFor="feedback-email" className="mt-4 block text-sm font-black">
                      联系邮箱 <span className="font-semibold text-[var(--dim)]">（选填）</span>
                    </label>
                    <input
                      {...FIELDS.submitFeedback.contactEmail}
                      id="feedback-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={contactEmail}
                      onChange={(e) => {
                        setContactEmail(e.target.value);
                        setError(null);
                      }}
                      className="mt-2 w-full rounded-2xl px-4 py-3 text-base font-semibold text-[var(--text)] outline-none"
                      style={{ background: "var(--bg)", border: "1.5px solid var(--border)" }}
                    />
                    {error && (
                      <p className="mt-3 text-sm font-bold text-[var(--accent)]" role="alert">
                        {error}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      className="mt-5 w-full rounded-full py-3 text-[15px] font-black text-[var(--on-accent)] transition active:scale-[0.98] disabled:opacity-60"
                      style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                    >
                      {busy ? "提交中…" : "提交反馈"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * 每场未开始比赛的提醒铃铛（每日赛果与赛程安排共用同一行，
 * 所有比赛都能订，不只是 AG 的比赛）：一个小小的铃铛图标按钮
 * （无文字），绝对定位贴在 LeagueRow 的右上角。点铃铛打开
 * 订阅弹窗，两个渠道并行：邮箱（填邮箱提交到提醒服务器，
 * 双重确认后开赛前发邮件）与 PWA 通知（装成 PWA 并授权通知
 * 后，开赛前直接推送到设备）。任一渠道订好，铃铛变实心红。
 */
function MatchReminderButtons({
  match,
  inline,
}: {
  match: LeagueMatch;
  /** 相关比赛行用：铃铛由行右侧容器绝对定位钉在右上角，
   * 「X天」牌落在整行竖直居中并往左让出一档，两者距离自
   * 然拉开、不挤（主人 2026-12-31 定版，见 MatchRow）。 */
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState(() => storedSubscription(match.matchId));
  const [pushSub, setPushSub] = useState(() =>
    storedPushSubscription(match.matchId),
  );
  const matchup = `${match.camp1} vs ${match.camp2}`;
  const emailActive = Boolean(sub && !sub.pendingConfirmation);
  const anyActive = emailActive || Boolean(pushSub);
  return (
    <>
      <button
        type="button"
        aria-label={
          sub?.pendingConfirmation
            ? `待邮箱确认：${matchup}，确认邮件已发到 ${sub.email}`
            : sub
              ? `已订邮件提醒：${matchup}，开赛前 ${sub.leadMinutes ?? 30} 分钟发到 ${sub.email}`
              : pushSub
                ? `已订 PWA 推送提醒：${matchup}，开赛前 ${pushSub.leadMinutes ?? 30} 分钟推送`
                : `订阅开赛提醒：${matchup}`
        }
        onClick={() => setOpen(true)}
        className={`ag-expand-chip ${inline ? "relative" : "absolute right-2.5 top-1.5 sm:right-3.5 sm:top-2"} z-10 flex aspect-square h-7 min-h-0 w-7 min-w-0 shrink-0 items-center justify-center rounded-full p-0 leading-none transition active:scale-[0.92] sm:h-8 sm:w-8`}
        style={
          anyActive
            ? { background: "var(--accent)", color: "var(--on-accent)" }
            : sub?.pendingConfirmation
              ? { background: "var(--accent-soft)", color: "var(--accent)" }
              : undefined
        }
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" fill={anyActive ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
      </button>
      {open &&
        createPortal(
          <ReminderDialog
            match={match}
            sub={sub}
            onSubChange={setSub}
            pushSub={pushSub}
            onPushSubChange={setPushSub}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

/** 时钟式滚轮的一列（主人 2026-12-31 晚定，像苹果闹钟/计时器
 * 那样上下滚）：三行可见，中间一行是选中值，滚动停稳后回读
 * 吸附位置定值；点任意一行直接滚过去。滚动条隐藏，顶部/
 * 底部渐隐（theme.css 的 .ag-wheel）。 */
const WHEEL_ITEM_H = 40;

function WheelColumn({
  count,
  value,
  onChange,
  ariaLabel,
  format,
}: {
  count: number;
  value: number;
  onChange: (v: number) => void;
  ariaLabel: string;
  format: (v: number) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<number | null>(null);
  const mountedRef = useRef(false);

  // 外部改值（另一列联动等）时把滚轮滚到对应行；已对齐就不
  // 动，避免和用户正在滚的手指打架。首次定位直接到位（auto），
  // 不让访客看见滚轮从 0 慢慢爬到当前值；之后的变化才平滑滚。
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (Math.abs(el.scrollTop - value * WHEEL_ITEM_H) > 1) {
      el.scrollTo({
        top: value * WHEEL_ITEM_H,
        behavior: mountedRef.current ? "smooth" : "auto",
      });
    }
    mountedRef.current = true;
  }, [value]);

  const handleScroll = () => {
    if (settleTimer.current) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const idx = Math.min(count - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_ITEM_H)));
      if (idx !== value) onChange(idx);
    }, 90);
  };

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={ariaLabel}
      onScroll={handleScroll}
      className="ag-wheel w-[94px] overflow-y-auto overscroll-contain"
      style={{ height: WHEEL_ITEM_H * 3, scrollSnapType: "y mandatory" }}
    >
      <div style={{ height: WHEEL_ITEM_H }} aria-hidden />
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          role="option"
          aria-selected={i === value}
          aria-label={format(i)}
          onClick={() => onChange(i)}
          className={`flex w-full items-center justify-center whitespace-nowrap leading-none tabular-nums transition-colors ${
            i === value ? "text-[21px] font-black text-[var(--text)]" : "text-[16px] font-bold text-[var(--dim)]"
          }`}
          style={{ height: WHEEL_ITEM_H, scrollSnapAlign: "center" }}
        >
          {format(i)}
        </button>
      ))}
      <div style={{ height: WHEEL_ITEM_H }} aria-hidden />
    </div>
  );
}

/** 提前量滚轮选择器（主人 2026-12-31 晚定）：左列小时
 * （0–24）、右列分钟（0–59），滚到多少就是提前多久；24 小
 * 时封顶（24 时分钟锁 0），0 小时 0 分不算数（至少提前 1
 * 分钟）。原先滚轮上方还有一排 10/30/60 固定档按钮，主人看
 * 截图后定：两个控件管同一件事、重复又挤，固定档去掉，滚
 * 轮是唯一的时间选择，下方保留「开赛前 X 提醒」汇总句。
 * 邮箱与 PWA 共用这一个值，两边都按它发。 */
function LeadWheelPicker({
  lead,
  onChange,
}: {
  lead: LeadMinutes;
  onChange: (v: LeadMinutes) => void;
}) {
  const hours = Math.floor(lead / 60);
  const minutes = lead % 60;
  const setHours = (h: number) => {
    onChange(h >= 24 ? LEAD_MAX_MINUTES : Math.max(0, h * 60 + minutes));
  };
  const setMinutes = (m: number) => {
    if (hours >= 24) return;
    onChange(hours * 60 + m);
  };
  return (
    <div>
      {/* 液态玻璃框（主人 2026-12-31 晚追加）：两列滚轮整体
          框进站内同款玻璃（通透底 + 玻璃边 + 内侧高光，
          theme.css 的 .ag-wheel-frame），不再裸着。 */}
      <div className="ag-wheel-frame relative mx-auto mt-3 w-fit px-5 py-2.5">
        <div
          className="relative flex items-start justify-center gap-1"
          role="group"
          aria-label="滚轮选择提前时间"
        >
          {/* 中间选中行高亮带（滚轮从它下面穿过） */}
          <span
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl"
            style={{
              width: 208,
              height: WHEEL_ITEM_H,
              background: "var(--accent-soft)",
              border: "1px solid var(--border)",
            }}
            aria-hidden
          />
          <WheelColumn
            count={25}
            value={hours}
            onChange={setHours}
            ariaLabel="提前小时"
            format={(v) => `${v} 小时`}
          />
          <WheelColumn
            count={60}
            value={minutes}
            onChange={setMinutes}
            ariaLabel="提前分钟"
            format={(v) => `${v} 分`}
          />
        </div>
      </div>
      <p className="mt-2 text-center text-sm font-bold text-[var(--dim)]" aria-live="polite">
        {lead < LEAD_MIN_MINUTES ? (
          <span className="text-[var(--accent)]">至少提前 1 分钟</span>
        ) : (
          <>
            开赛前{" "}
            <span className="font-black text-[var(--text)]">
              {hours > 0 ? `${hours} 小时 ` : ""}
              {minutes > 0 || hours === 0 ? `${minutes} 分钟` : ""}
            </span>{" "}
            提醒
          </>
        )}
      </p>
    </div>
  );
}

function ReminderDialog({
  match,
  sub,
  onSubChange,
  pushSub,
  onPushSubChange,
  onClose,
}: {
  match: LeagueMatch;
  sub: StoredSubscription | null;
  onSubChange: (sub: StoredSubscription | null) => void;
  pushSub: StoredPushSubscription | null;
  onPushSubChange: (sub: StoredPushSubscription | null) => void;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(() => sub?.email ?? storedReminderEmail());
  const [lead, setLead] = useState<LeadMinutes>(() => sub?.leadMinutes ?? 30);
  const [phase, setPhase] = useState<"form" | "confirmation" | "done">(() =>
    sub?.pendingConfirmation ? "confirmation" : sub ? "done" : "form",
  );
  // 提醒方式二选一（主人 2026-12-31 晚定）：弹窗头部（铃铛
  // 图标、「开赛提醒」标题、对阵与时间）完全不动；从原「邮
  // 箱」标签往下先出直播三选一同款大卡片二选一（邮箱提醒 /
  // PWA 通知，各带对应图标），点哪张进哪张的表单，不再邮箱
  // 框与 PWA 开关上下堆放。时间滚轮两个方式共用，进各自表
  // 单后在下面选。
  const [channel, setChannel] = useState<"choose" | "email" | "push">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // 已订阅核对的结果说明：核对阴性或失败时在弹窗里摆一行
  // 可见原因（以前核对只默默改状态，出问题无从定位）。
  const [checkNote, setCheckNote] = useState<string | null>(null);
  // PWA 通知渠道：与邮箱相互独立，开关即订/退（授权通知在
  // 浏览器层面完成，不走邮箱那套双重确认）。
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushSupported] = useState(() => pushBrowserSupported());
  const [pushIssue] = useState(() => pushSupportIssue());
  // 安卓（含华为等国内安卓）收不到 PWA 通知推送：选择页的
  // PWA 通知卡置灰不可选、标注「仅苹果设备可用」，安卓用户
  // 走邮箱提醒（主人 2027-01-01 定）。苹果与电脑保持可选。
  const [androidDevice] = useState(() => isAndroidDevice());
  const inputRef = useRef<HTMLInputElement>(null);
  // 卡片可拖动（主人 2027-01-01 定，全站弹窗统一，见
  // useDraggableCard；滚轮 .ag-wheel 起手不起拖、照常滚）。
  const drag = useDraggableCard();
  const matchup = `${match.camp1} vs ${match.camp2}`;
  const meta = [whenLabel(match.startsAt), match.stage, match.address, `BO${match.bo}`]
    .filter(Boolean)
    .join(" · ");

  useEffect(() => {
    if (channel === "email" && phase === "form") inputRef.current?.focus();
  }, [channel, phase]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 已订阅状态核对（主人 2026-12-31 晚修订）：弹窗打开先
  // 拿记住的邮箱/本机推送端点去服务器核对——服务端有有效
  // 订阅就直接进对应视图：待确认（还没点确认邮件）进「请
  // 确认邮箱」、已确认进「已订阅」，两个状态分开如实显示。
  // 邮箱渠道核对拿到阴性时绝不在这里删本机记录：核对口径
  // 或时序对不上的一次假阴性就会把真实订阅的本机记录抹
  // 掉、之后再也认不回来（主人手机实测的根源）。明确阴性
  // 时摆一行可见原因，本机记录与待确认/已订阅显示原样保
  // 留；清除本机记录只发生在用户亲手输入邮箱后的失焦核对
  // 再次明确阴性、或用户实际退订时。接口不通同样不下结
  // 论，静默回落本机记录显示（原「暂时没核对到服务器记
  // 录」提示行已按主人 2027-01-01 指示删除）。
  useEffect(() => {
    let alive = true;
    const email0 = (sub?.email ?? storedReminderEmail()).trim();
    if (email0) {
      void checkEmailReminderStatus(email0, match).then((st) => {
        if (!alive) return;
        if (!st) {
          // 接口不通时静默回落本机记录显示，不再摆「暂时没核
          // 对到服务器记录」那行字（主人 2027-01-01 指示删）。
          return;
        }
        if (st.subscribed) {
          const next: StoredSubscription = {
            email: email0,
            token: "",
            leadMinutes: st.leadMinutes || 30,
            pendingConfirmation: st.pendingConfirmation,
          };
          rememberSubscription(match.matchId, next);
          onSubChange(next);
          setPhase(st.pendingConfirmation ? "confirmation" : "done");
          setCheckNote(null);
        } else {
          setCheckNote(`没查到 ${email0} 在这场比赛的订阅记录`);
        }
      });
    }
    void checkPushReminderStatus(match).then((st) => {
      if (!alive || !st) return;
      if (st.subscribed) {
        const next: StoredPushSubscription = {
          endpoint: st.endpoint,
          leadMinutes: st.leadMinutes || 30,
        };
        rememberPushSubscription(match.matchId, next);
        onPushSubChange(next);
      } else if (pushSub) {
        forgetPushSubscription(match.matchId);
        onPushSubChange(null);
      }
    });
    return () => {
      alive = false;
    };
    // 只在弹窗打开时核对一次：sub/pushSub 是打开那一刻的
    // 本机记录，正是这次核对的输入，不随核对结果重跑。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (lead < LEAD_MIN_MINUTES) {
      setError("提前时间至少选 1 分钟");
      return;
    }
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("邮箱格式不对");
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const result = await subscribeEmailReminder(value, match, lead);
      const next: StoredSubscription = {
        email: value,
        token: "",
        leadMinutes: lead,
        pendingConfirmation: result.verificationRequired,
      };
      rememberSubscription(match.matchId, next);
      onSubChange(next);
      setPhase(result.verificationRequired ? "confirmation" : "done");
      setCheckNote(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const cancelEmail = async () => {
    if (!sub || busy) return;
    setBusy(true);
    setError(null);
    try {
      await cancelEmailReminder(sub.email, match);
      forgetSubscription(match.matchId);
      onSubChange(null);
      setPhase("form");
      setNote("已取消这场的邮箱提醒");
    } catch (err) {
      setError(err instanceof Error ? err.message : "取消失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const togglePush = async () => {
    if (pushBusy) return;
    // 不支持的环境也要有点了就有反应：以前开关直接 disabled，
    // 点上去纹丝不动、只有一行小灰字，主人实测以为坏了
    // （2026-12-31）。现在点了一定把原因摆到眼前。
    if (!pushSupported) {
      setPushError(pushIssue ?? "当前环境不支持推送通知，请在已安装的 PWA 里开启");
      return;
    }
    setPushError(null);
    setPushBusy(true);
    try {
      if (pushSub) {
        await cancelPushReminder(match.matchId);
        onPushSubChange(null);
      } else {
        // 提前量用滚轮当前选的值（滚轮就在 PWA 这一步里）。
        if (lead < LEAD_MIN_MINUTES) {
          setPushError("提前时间至少选 1 分钟");
          setPushBusy(false);
          return;
        }
        const stored = await subscribePushReminder(match, lead);
        onPushSubChange(stored);
      }
    } catch (err) {
      setPushError(err instanceof Error ? err.message : "操作失败，请重试");
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex h-dvh items-center justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`开赛提醒：${matchup}`}
    >
      <button
        type="button"
        aria-label="关闭提醒弹窗"
        className="absolute inset-0 h-full w-full cursor-default"
        style={{ background: "rgba(24, 8, 14, 0.52)", backdropFilter: "blur(6px)" }}
        onClick={onClose}
      />
      <div
        {...drag.handlers}
        className="relative w-full max-w-[480px] overflow-hidden rounded-[24px] text-[var(--text)] shadow-[var(--shadow-sm)]"
        style={{ ...drag.style, background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <span
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: "linear-gradient(90deg, #e60023, #ff2b47 45%, #f5c518)" }}
          aria-hidden
        />
        <div className="p-6 pt-7 sm:p-7 sm:pt-8">
          <div className="relative text-center">
            <button
              type="button"
              aria-label="关闭"
              onClick={onClose}
              className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-[0.92]"
              style={{ background: "var(--accent-soft)" }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-[var(--accent)]"
              style={{ background: "var(--accent-soft)" }}
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
                <path d="M10 20a2 2 0 0 0 4 0" />
              </svg>
            </span>
            <h2 className="ag-reminder-title mt-3 text-[40px] leading-none">开赛提醒</h2>
            <span
              className="mx-auto mt-4 block h-1 w-14 rounded-full"
              style={{ background: "linear-gradient(90deg, #e60023, #ff2b47 45%, #f5c518)" }}
              aria-hidden
            />
            <p className="mt-4 text-base font-black leading-snug">{matchup}</p>
            <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--dim)]">{meta}</p>
          </div>

          {channel === "choose" ? (
            <div className="mt-6 flex flex-col gap-2.5">
              {/* 提醒方式二选一：与直播三选一同款大卡片（主人
                  2026-12-31 晚定），各带对应图标——邮箱提醒配
                  信封、PWA 通知配铃铛，跟各平台带官方图标一个
                  道理；标题下的小字说明已按主人 2027-01-01 指示
                  全部去掉，卡片只留图标+标题+右箭头。 */}
              <button
                type="button"
                onClick={() => {
                  if (sub?.leadMinutes) setLead(sub.leadMinutes);
                  setChannel("email");
                }}
                aria-label="选择邮箱提醒"
                className="flex items-center gap-3.5 rounded-2xl px-4 py-3.5 transition active:scale-[0.98]"
                style={{ background: "var(--accent-soft)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-white"
                  style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                  aria-hidden
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3.5 7.5 8.5 6 8.5-6" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-base font-black leading-tight">邮箱提醒</span>
                </span>
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[var(--dim)]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m9 5 7 7-7 7" />
                </svg>
              </button>
              <button
                type="button"
                disabled={androidDevice}
                onClick={() => {
                  if (pushSub?.leadMinutes) setLead(pushSub.leadMinutes);
                  setChannel("push");
                }}
                aria-label={androidDevice ? "PWA 通知（仅苹果设备可用）" : "选择 PWA 通知"}
                className={`flex items-center gap-3.5 rounded-2xl px-4 py-3.5 transition ${androidDevice ? "cursor-not-allowed opacity-55" : "active:scale-[0.98]"}`}
                style={{ background: "var(--accent-soft)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-white"
                  style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                  aria-hidden
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
                    <path d="M10 20a2 2 0 0 0 4 0" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="block text-base font-black leading-tight">PWA 通知</span>
                    {androidDevice && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-black leading-tight text-[var(--dim)]"
                        style={{ border: "1px solid var(--border)" }}
                      >
                        仅苹果设备可用
                      </span>
                    )}
                  </span>
                </span>
                {!androidDevice && (
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[var(--dim)]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                )}
              </button>
              {checkNote && (
                <p className="text-center text-xs font-semibold leading-relaxed text-[var(--dim)]" aria-live="polite">
                  {checkNote}
                </p>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setChannel("choose")}
                className="mt-5 flex items-center gap-1 text-sm font-bold text-[var(--dim)] transition active:scale-[0.97]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m15 5-7 7 7 7" />
                </svg>
                返回选择提醒方式
              </button>
              {channel === "email" ? (
                phase !== "form" && sub ? (
            <div className="mt-5 text-center">
              <span
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-[var(--on-accent)]"
                style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
                aria-hidden
              >
                <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <p className="mt-3 text-base font-black">
                {phase === "confirmation" ? "请确认邮箱" : "已订阅"}
              </p>
              <p className="mt-1 text-[15px] font-bold text-[var(--accent)]">
                开赛前 {sub.leadMinutes ?? 30} 分钟提醒
              </p>
              <p className="mt-2 break-all text-sm font-semibold leading-relaxed text-[var(--dim)]">
                {phase === "confirmation"
                  ? `确认邮件已发送至 ${sub.email}，打开邮件点确认链接后才会提醒。`
                  : `发送至 ${sub.email}`}
              </p>
              {error && (
                <p className="mt-3 text-sm font-bold text-[var(--accent)]" role="alert">{error}</p>
              )}
              {checkNote && !error && (
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--dim)]" aria-live="polite">{checkNote}</p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full rounded-full py-3 text-[15px] font-black text-[var(--on-accent)] transition active:scale-[0.98]"
                style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
              >
                完成
              </button>
              <div className="mt-3 flex items-center justify-center gap-5 text-sm font-bold text-[var(--dim)]">
                {phase === "confirmation" && (
                  <button
                    type="button"
                    disabled={busy}
                    className="py-1 disabled:opacity-50"
                    onClick={() => {
                      setEmail(sub.email);
                      setLead(sub.leadMinutes ?? 30);
                      setPhase("form");
                      setNote("点「提醒我」重新发送确认邮件");
                      setError(null);
                    }}
                  >
                    重新发送
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  className="py-1 disabled:opacity-50"
                  onClick={() => {
                    setPhase("form");
                    setError(null);
                  }}
                >
                  更换邮箱
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="py-1 disabled:opacity-50"
                  onClick={() => void cancelEmail()}
                >
                  取消订阅
                </button>
              </div>
            </div>
                ) : (
            <form className="mt-6" onSubmit={(e) => void submit(e)} noValidate>
              <label htmlFor={`reminder-email-${match.matchId}`} className="text-sm font-black">
                邮箱
              </label>
              <input
                {...FIELDS.subscribeReminder.email}
                ref={inputRef}
                id={`reminder-email-${match.matchId}`}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                onBlur={() => {
                  // 邮箱身份核对的主路径：填入订阅时用的邮箱，
                  // 失焦即去服务器核对——查到订阅就切到待确认/
                  // 已订阅视图（两个状态分开显示），不让访客重
                  // 复提交；明确查不到且填的正是本机记录里那个
                  // 邮箱时，才清掉本机记录回到未订阅（打开弹窗
                  // 时的自动核对阴性不清，防假阴性反噬）；核对
                  // 失败只显示原因，不动任何状态。
                  const value = email.trim();
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return;
                  void checkEmailReminderStatus(value, match).then((st) => {
                    if (!st) {
                      setCheckNote("核对没成功，请稍后再试");
                      return;
                    }
                    if (st.subscribed) {
                      const next: StoredSubscription = {
                        email: value,
                        token: "",
                        leadMinutes: st.leadMinutes || 30,
                        pendingConfirmation: st.pendingConfirmation,
                      };
                      rememberSubscription(match.matchId, next);
                      onSubChange(next);
                      setPhase(st.pendingConfirmation ? "confirmation" : "done");
                      setCheckNote(null);
                    } else {
                      if (
                        sub &&
                        sub.email.trim().toLowerCase() === value.toLowerCase()
                      ) {
                        forgetSubscription(match.matchId);
                        onSubChange(null);
                        setPhase("form");
                      }
                      setCheckNote(`没查到 ${value} 在这场比赛的订阅记录`);
                    }
                  });
                }}
                className="mt-2 w-full rounded-2xl px-4 py-3 text-base font-semibold text-[var(--text)] outline-none"
                style={{
                  background: "var(--bg)",
                  border: `1.5px solid ${error ? "var(--accent)" : "var(--border)"}`,
                }}
              />
              <p className="mt-5 text-sm font-black">提前提醒</p>
              <LeadWheelPicker lead={lead} onChange={setLead} />
              {error ? (
                <p className="mt-3 text-sm font-bold text-[var(--accent)]" role="alert">{error}</p>
              ) : note ? (
                <p className="mt-3 text-sm font-bold text-[var(--dim)]" aria-live="polite">{note}</p>
              ) : null}
              {checkNote && !error && (
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--dim)]" aria-live="polite">{checkNote}</p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="mt-5 w-full rounded-full py-3 text-[15px] font-black text-[var(--on-accent)] transition active:scale-[0.98] disabled:opacity-60"
                style={{ background: "linear-gradient(135deg, #e60023, #ff2b47)" }}
              >
                {busy ? "提交中…" : "提醒我"}
              </button>
            </form>
                )
              ) : (
                <div>
                  <p className="mt-5 text-sm font-black">提前提醒</p>
                  <LeadWheelPicker lead={lead} onChange={setLead} />
          <div className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-left">
                <p className="text-sm font-black">PWA 通知</p>
                {pushSub && (
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[var(--dim)]">
                    {`已开启 · 开赛前 ${pushSub.leadMinutes ?? 30} 分钟推送到这台设备`}
                  </p>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(pushSub)}
                aria-label={`PWA 通知：${matchup}`}
                disabled={pushBusy}
                onClick={() => void togglePush()}
                className="relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50"
                style={{
                  background: pushSub
                    ? "linear-gradient(135deg, #e60023, #ff2b47)"
                    : "var(--border)",
                }}
              >
                <span
                  className="absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all"
                  style={{ left: pushSub ? "26px" : "3px" }}
                  aria-hidden
                />
              </button>
            </div>
            {!pushSupported && !pushError && (
              <p className="mt-2 text-left text-xs font-semibold leading-relaxed text-[var(--dim)]">
                {pushIssue ?? "当前环境不支持推送通知，请在已安装的 PWA 里开启"}
              </p>
            )}
            {pushError && (
              <p className="mt-2 text-left text-sm font-bold text-[var(--accent)]" role="alert">
                {pushError}
              </p>
            )}
          </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// memo + 逐字段比较：30 秒轮询每次都换新对象，没变的行不重渲染，
// 两队图标静止不动；比分/状态真变了才更新那一行。
const LeagueRow = memo(
  function LeagueRow({ match, liveUrl }: { match: LeagueMatch; liveUrl?: string }) {
  const [platformOpen, setPlatformOpen] = useState(false);
  const parts = dateParts(match.startsAt);
  const isAg = match.camp1 === "成都AG超玩会" || match.camp2 === "成都AG超玩会";
  const live = match.status === 1;
  const finished = match.status === 2;
  const upcoming = !live && !finished && new Date(match.startsAt).getTime() > Date.now();
  // KPL 赛程主队在前：camp1 主场、camp2 客场，两队队名下面
  // 各带一行小字标明；左边时间牌与展开/计数标签统一浅粉深红。
  const theme1 = teamTheme(match.camp1);
  const theme2 = teamTheme(match.camp2);
  const loser1 = finished && match.score1 < match.score2;
  const loser2 = finished && match.score2 < match.score1;
  return (
    <li
      className={`ag-league-row relative overflow-hidden px-4 pb-5 pt-6 sm:px-7 sm:pb-6 sm:pt-7 ${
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
      {/* 行内排松（主人 2026-12-30 圈注：队名、队标、比分牌挤成
          一团）：中间一团的横向间距整体拉开——列间 gap 加大、
          比分牌列加宽、队名与队标之间留白加大；纵向行距也放
          松一档。每日赛果与赛程安排共用 LeagueRow，一处生效。 */}
      <div className="relative grid grid-cols-[44px_minmax(0,1fr)_52px_minmax(0,1fr)_58px] items-center gap-x-2.5 gap-y-3 sm:grid-cols-[64px_minmax(0,1fr)_92px_minmax(0,1fr)_82px] sm:gap-x-6 sm:gap-y-4">
        <span className="ag-expand-chip ag-time-chip row-span-2 self-center whitespace-nowrap text-center text-[13px] font-black leading-none tabular-nums sm:text-base">{parts.time}</span>
        {/* Phone: big logo over the name, centered; sm+: name + logo in a row. */}
        <span className="flex min-w-0 flex-col items-center gap-2 sm:flex-row sm:justify-end sm:gap-5">
          <span className="order-2 flex min-w-0 flex-col items-center gap-1 sm:order-1 sm:items-end">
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
          className={`ag-score-chip whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-center font-black tabular-nums sm:px-3 ${
            live
              ? "ag-score-live text-base sm:text-xl"
              : finished
                ? "ag-score-finished text-base sm:text-xl"
                : "ag-score-vs text-[13px] italic sm:text-base"
          }`}
        >
          {live || finished ? `${match.score1} : ${match.score2}` : "VS"}
        </span>
        <span className="flex min-w-0 flex-col items-center gap-2 sm:flex-row sm:gap-5">
          <span
            className="flex"
            style={{ "--badge-glow": `color-mix(in srgb, ${theme2.frame} 38%, transparent)` } as CSSProperties}
          >
            <TeamBadge theme={theme2} size={{ base: 44, sm: 46 }} />
          </span>
          <span className="flex min-w-0 flex-col items-center gap-1 sm:items-start">
            <span className={`whitespace-nowrap text-center text-[11px] font-black leading-tight sm:text-left sm:text-[17px] ${loser2 ? "text-[var(--dim)]" : ""}`}>{match.camp2}</span>
            <span className="text-[10px] font-bold leading-none tracking-[0.2em] text-[var(--dim)] sm:text-[11px]">客场</span>
          </span>
        </span>
        {/* 状态牌在网格右列跨两行居中；未开始的行（右上角有
            铃铛）牌子往下、往左让开铃铛的位置。已结束的对勾牌
            也带同样的左移量，和时钟/播放牌对齐成一列。
            状态只用圆图标、无文字：未开始=时钟、比赛中=播放、
            已结束=对勾，一眼区分；AG 那场未开始时淡红底红图标。
            比赛中（直播中）的播放牌是按钮（主人 2026-12-31 追
            加定）：点开和首页大卡片播放按钮同一个三平台选择弹
            窗（哔哩哔哩 / 虎牙 / 抖音，LivePlatformChooser），
            不再直跳 KPL 官网直播播放页；按钮外观、位置与原来
            的链接完全一致。liveUrl 在这里只作「有官方直播入口」
            的开关，保持原来的显隐条件不变。每日赛果与赛程安排
            共用 LeagueRow，一处生效。 */}
        {live && liveUrl ? (
          <button
            type="button"
            onClick={() => setPlatformOpen(true)}
            aria-label={`比赛中，选择平台看直播：${match.camp1} 对 ${match.camp2}`}
            title="选择平台看直播"
            className="ag-status-pill ag-status-live-link row-span-2 inline-flex -translate-x-4 items-center justify-center justify-self-center self-center rounded-full p-1 transition active:scale-90 sm:-translate-x-5 sm:p-1.5"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M10.2 8.8v6.4l5.4-3.2-5.4-3.2Z" fill="currentColor" stroke="none" />
            </svg>
          </button>
        ) : (
        <span
          role="img"
          aria-label={live ? "比赛中" : finished ? "已结束" : "未开始"}
          title={live ? "比赛中" : finished ? "已结束" : "未开始"}
          className={`ag-status-pill row-span-2 inline-flex items-center justify-center justify-self-center self-center rounded-full p-1 sm:p-1.5 ${
            !live && !finished
              ? "mt-3.5 -translate-x-4 sm:mt-4 sm:-translate-x-5"
              : finished
                ? "-translate-x-4 sm:-translate-x-5"
                : ""
          } ${
            live
              ? "ag-status-live"
              : finished
                ? "ag-status-finished"
                : isAg
                  ? "ag-status-ag"
                  : "ag-status-plain"
          }`}
        >
          {live ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M10.2 8.8v6.4l5.4-3.2-5.4-3.2Z" fill="currentColor" stroke="none" />
            </svg>
          ) : finished ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="8.5" />
              <path d="m8.2 12.4 2.6 2.6 5-5.2" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 8v4.5l3 2" />
            </svg>
          )}
        </span>
        )}
        <p className="col-start-2 col-end-5 row-start-2 truncate text-center text-[11px] font-semibold leading-none tracking-wide text-[var(--dim)] sm:text-xs">
          {[match.stage, match.address, `BO${match.bo}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {/* 提醒铃铛：只有未开始的比赛有，绝对定位贴在行右上角。 */}
      {upcoming && <MatchReminderButtons match={match} />}
      {platformOpen && <LivePlatformChooser onClose={() => setPlatformOpen(false)} />}
    </li>
    );
  },
  (prev, next) =>
    prev.liveUrl === next.liveUrl &&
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
function StandingsSection({
  standings,
  expanded,
  onExpandedChange,
}: {
  standings: Standings;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const toggle = () => {
    const next = !expanded;
    onExpandedChange(next);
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
  // Column widths per width band: phone widened (stat columns + gaps
  // loosened so 排名/胜负/小局/净胜/积分/升降 don't crowd on narrow
  // screens; header and rows share this string so both breathe);
  // sm–lg single column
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
    "grid grid-cols-[18px_30px_minmax(0,1fr)_28px_30px_24px_26px_26px] items-center gap-x-1 " +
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
      <div className={`ag-standings-head ${cols} px-4 pb-2 pt-2.5 text-[10px] font-bold tracking-[0.02em] text-[var(--dim)] sm:px-[26px] sm:text-[13px] sm:tracking-[0.08em] lg:px-[16px] lg:text-[10px] lg:tracking-[0.02em] xl:px-[20px] xl:text-[11px]`}>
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
                className={`ag-standing-row relative ${cols} rounded-[14px] px-2 py-2.5 sm:px-3 sm:py-3 lg:px-2 lg:py-2.5 ${isAg ? "ag-standings-ag-shimmer " : ""}${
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

/** 三个平台的官方 App 图标（主人 2026-12-31 定，不自绘、不
 * 用近似图）：哔哩哔哩标准版粉色电视图标、虎牙与抖音取自
 * App Store 官方商店图标（开发者提交的正式图标），来源与
 * 核实记录在 DATA-PLAN.md。 */
const PLATFORM_ICONS: Record<string, string> = {
  bilibili: platformBilibiliIcon,
  huya: platformHuyaIcon,
  douyin: platformDouyinIcon,
};

/** 同步把文本写进剪贴板：临时 textarea +
 * execCommand("copy")，全程同步返回——安卓抖音分支在
 * 同一次点击里复制完立刻顶层导航，不能用 await 异步
 * clipboard API 错过手势时机。失败静默（复制只是备用，
 * 跳转才是主路）。 */
function copyTextSync(text: string): void {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    document.execCommand("copy");
    ta.remove();
  } catch {
    // 复制失败不拦跳转。
  }
}

/**
 * 点平台选项（主人 2026-12-31 追加）：先试唤起对应 App
 * （appUrl 官方 scheme 直达），页面没被切走（没装 App /
 * 唤起被拦）就在 2.1 秒后自动回退打开网页版，访客不会卡在
 * 空白页；虎牙同日晚些经主人真机实测补上了房间级 scheme。
 * 没有 appUrl 的平台才直接开网页版。
 * 等待时长 2026-12-31 晚由 1.6 秒放宽到 2.1 秒（主人定）：
 * OPPO 等慢唤醒机型有系统确认弹窗/后台冻结，唤起慢半拍时
 * 1.6 秒没切走会被误判失败、多开网页版；2.1 秒给唤起留足
 * 余量，B 站/虎牙共用这一处定时器、统一生效。
 *
 * 抖音按访客设备分流（主人 2026-12-31 晚定）：iOS
 * （iPhone/iPad）保持短链顶层导航——在点击手势的同步
 * 调用链里对官方短链做顶层导航，装了抖音的设备由系统
 * universal link 接管、进 App 直达直播间，没装或未触发
 * 就打开网页版播放页，同样定位到这间房（单次导航，没
 * 有回退定时器；iPad 已真机验收通过，本分支逐字不
 * 动）。安卓是「点一次 = 复制 + 跳转」（主人同日深夜
 * 定）：点击时先用 execCommand 同步把短链写进剪贴板，
 * 紧接着在同一次点击里立即顶层导航到 reflow 地址
 * （androidUrl），中间没有任何 await 或定时延迟——上
 * 一版剪贴板方案失败就失败在复制走了异步等待、错过了
 * 跳转的手势时机（链接复制上了，人却没自动跳走）。落
 * 到 reflow 页后，点浏览器上方弹出的打开请求跳
 * z.douyin.com、再点打开APP 就进官方直播间（主人亲手
 * 在华为上验证过的链路）；剪贴板里的短链留作备用。不
 * 加任何提示文案阻塞跳转。电脑/其他直接打开短链网页版。
 * 例外（主人同日深夜补）：房间目标带 roomDate，访客本地
 * 日期不是当天时不走上面任何分支，一律顶层导航打开
 * profileUrl（KPL 官方账号主页，优先 App、其次网址）。
 */
function openLivePlatform(p: LivePlatformLink): void {
  if (p.iosTopLevel || p.androidUrl) {
    // 抖音房间目标只对 roomDate 当天有效（主人 2026-12-31
    // 深夜定）：访客本地日期不是当天，即没人换上当天链
    // 接，一律顶层导航打开 KPL 官方账号主页 profileUrl
    // ——装了抖音的设备由系统 app/universal link 优先进
    // App 里的官方账号主页，没装或未触发则打开网页版主
    // 页，主页上有当天直播入口（优先 App、其次网址）。
    // 必须留在点击手势的同步调用链里，universal link 才
    // 接管进 App。日期等于 roomDate 时走下面原有分流，
    // 逐字不动。
    if (p.profileUrl && p.roomDate) {
      const now = new Date();
      const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      if (localDate !== p.roomDate) {
        window.location.href = p.profileUrl;
        return;
      }
    }
    const ua = navigator.userAgent;
    // iPadOS 13+ 的 Safari 可能报 Mac UA，用触点数兜底识别。
    const isIOS =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    if (isIOS && p.iosTopLevel) {
      // 与 topLevel 分支同一条路：必须留在点击手势的同步
      // 调用链里，universal link 才接管进 App。
      window.location.href = p.url;
      return;
    }
    if (isAndroid && p.androidUrl) {
      // 点一次 = 复制 + 跳转，全程同步、无 await：先同步
      // 复制短链，紧接着顶层导航到 reflow 地址。落到
      // reflow 页后，浏览器弹出的打开请求经 z.douyin.com
      // 进官方直播间（主人华为亲手验证过的链路）。
      copyTextSync(p.url);
      window.location.href = p.androidUrl;
      return;
    }
    // 电脑/其他：直接打开短链网页版。
    openLivePlatform({ ...p, iosTopLevel: false, androidUrl: undefined, appUrl: undefined });
    return;
  }
  if (p.topLevel) {
    // 必须留在点击手势的同步调用链里：隔了异步/定时器，
    // iOS 与多数 WebView 会把这次导航当成非用户触发，
    // universal link / app link 就不再接管进 App。
    window.location.href = p.url;
    return;
  }
  const openWeb = () => {
    // 不带 noopener 才能拿到返回值判断有没有被拦：定时器里
    // 的 window.open 在 iOS Safari 等浏览器会被弹窗拦截返
    // 回 null，这时改用本页跳转兜底——点了至少能到网页版
    // 直播间，而不是毫无反应地卡住。打开成功则手动断开
    // opener，防对方页面反向劫持本页（效果同 noopener）。
    const w = window.open(p.url, "_blank");
    if (w) {
      try {
        w.opener = null;
      } catch {
        // 个别浏览器不让改 opener，忽略。
      }
    } else {
      window.location.href = p.url;
    }
  };
  if (!p.appUrl) {
    openWeb();
    return;
  }
  let settled = false;
  const timer = window.setTimeout(() => {
    if (!settled && !document.hidden) {
      settled = true;
      openWeb();
    }
  }, 2100);
  const onVisibility = () => {
    if (document.hidden) {
      // App 已唤起、页面切到后台：取消回退，别再多开一个网页。
      settled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.setTimeout(() => document.removeEventListener("visibilitychange", onVisibility), 4000);
  window.location.href = p.appUrl;
}

/**
 * 看直播的平台选择弹窗（主人 2026-12-31 定）：大卡片播放按钮
 * 点开后弹这三个选项——哔哩哔哩 / 虎牙 / 抖音（地址与核实
 * 记录在 kpl.ts 的 LIVE_PLATFORM_LINKS）。样式沿用站内其它
 * 弹窗的同一套：三端居中（手机端按可视区域居中，主人
 * 2027-01-01 手机端专项改定）、毛玻璃遮罩、顶部红
 * 金渐变线；顶部播放按钮照大卡片上原直播播放按钮的样子
 * （.ag-watch-live 红渐变胶囊 + 呼吸光圈，主人同日定）。
 */
function LivePlatformChooser({ onClose }: { onClose: () => void }) {
  const drag = useDraggableCard();
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex h-dvh items-center justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="选择看直播的平台"
    >
      <button
        type="button"
        aria-label="关闭平台选择弹窗"
        className="absolute inset-0 h-full w-full cursor-default"
        style={{ background: "rgba(24, 8, 14, 0.52)", backdropFilter: "blur(6px)" }}
        onClick={onClose}
      />
      <div
        {...drag.handlers}
        className="relative w-full max-w-[480px] overflow-hidden rounded-[24px] text-[var(--text)] shadow-[var(--shadow-sm)]"
        style={{ ...drag.style, background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <span
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: "linear-gradient(90deg, #e60023, #ff2b47 45%, #f5c518)" }}
          aria-hidden
        />
        <div className="p-6 pt-7 sm:p-7 sm:pt-8">
          <div className="relative text-center">
            <button
              type="button"
              aria-label="关闭"
              onClick={onClose}
              className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-[0.92]"
              style={{ background: "var(--accent-soft)" }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
            {/* 与大卡片上原直播播放按钮同款：.ag-watch-live 红
                渐变胶囊 + 呼吸扩散光圈 + 白色播放三角，尺寸
                也照原按钮（px-9 py-[13px]、sm 起 px-12
                py-[18px]，三角 h-6/sm:h-8）。 */}
            <span
              className="ag-watch-live mx-auto inline-flex items-center justify-center rounded-full px-9 py-[13px] text-white sm:px-12 sm:py-[18px]"
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 sm:h-8 sm:w-8" fill="currentColor" aria-hidden>
                <path d="M8.5 5.8v12.4c0 .9.98 1.46 1.74.98l9.3-6.2a1.14 1.14 0 0 0 0-1.96l-9.3-6.2A1.14 1.14 0 0 0 8.5 5.8Z" />
              </svg>
            </span>
            <h2 className="mt-4 text-xl font-black leading-snug">选择您心怡的平台观看直播</h2>
          </div>
          <div className="mt-5 flex flex-col gap-2.5">
            {LIVE_PLATFORM_LINKS.map((p) => {
              const icon = PLATFORM_ICONS[p.id];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    openLivePlatform(p);
                    onClose();
                  }}
                  aria-label={`去${p.name}看直播`}
                  className="flex items-center gap-3.5 rounded-2xl px-4 py-3.5 transition active:scale-[0.98]"
                  style={{ background: "var(--accent-soft)" }}
                >
                  {icon ? (
                    <img
                      src={icon}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-[10px] object-cover"
                      draggable={false}
                    />
                  ) : (
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-black text-white"
                      style={{ background: "#e60023" }}
                      aria-hidden
                    >
                      {p.name.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block text-base font-black leading-tight">{p.name}</span>
                    <span className="block text-xs font-semibold text-[var(--dim)]">{p.sub}</span>
                  </span>
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[var(--dim)]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function NextMatch({ match, liveUrl }: { match: Match; liveUrl?: string }) {
  const device = deviceKind();
  const [platformOpen, setPlatformOpen] = useState(false);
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
  const showScore = c.live || liveNow || finished;
  // 拆开的比分：主队数字挂主队口号下、客队数字挂客队口号下（无冒号）。
  const homeScore = match.agHome ? match.scoreAg : match.scoreOpp;
  const awayScore = match.agHome ? match.scoreOpp : match.scoreAg;
  return (
    <section
      aria-label="下一场比赛"
      className={`ag-hero ag-poster relative overflow-hidden rounded-[var(--radius)] text-[#f2f3f5] ${
        // 手机端海报内边距，只落在 phone 档，iPad/电脑不动。
        // 2026-12-31 主人定：海报下边缘往上收（pb-8 → pb-5），
        // 配合下方日期胶囊与倒计时牌收小，整张海报从底部压
        // 矮一点，省出的空间让吉祥物底层图显得更铺满。
        device === "phone" ? "px-5 pb-5 pt-5" : "px-5 pb-5 pt-4"
      }`}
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
      {/* VS：特别大，钉在整张海报的正中（横竖都以海报本身为
          准居中，不只是两队之间），电光闪烁动画在 .ag-vs-big
          里。定位层只管居中、动画在内层字上，互不抢 transform。
          手机端不走这一层（theme.css 里 phone 档隐藏它）：手
          机版 VS 改由下方两列网格内的 .ag-vs-layer-phone 承
          载，按主人 2026-12-31 更正的标准与队标同高度竖直
          居中。 */}
      <div className="ag-vs-layer pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" aria-hidden>
        <p className="ag-vs-big">VS</p>
      </div>
      <div className="relative">
        <div className={`relative z-10 flex flex-wrap items-center gap-x-2.5 text-sm ${device === "phone" ? "gap-y-2.5" : "gap-y-1.5"}`}>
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

        {/* 左右两整列（队标+队名+口号+比分）整体再往下放一点
            （主人 2026-12-30 圈注：所有端都下移）；下移量按三
            端版本分别取值（平板/电脑版 mt-20），各端独立可调。
            手机版 2026-12-30 排松：下移放到 5rem、两列列距
            gap-3，配合 theme.css 里 phone 档 VS 字号收小一档，
            名牌/口号不再压在 VS 上。VS 已挪到海报正中的定位
            层，这里只剩两列，比分仍正对各自队标下方。 */}
        <div className={`${device === "phone" ? "mt-[5rem] gap-3" : "mt-20 gap-1"} relative grid grid-cols-[1fr_1fr] items-start text-center sm:gap-2`}>
          {/* 手机端 VS（主人 2026-12-31 更正标准）：落在两个
              队标正中间，竖直中心与队标中心同高——网格第一
              行就是队标行（队标 84px、从网格顶起），定位见
              theme.css 的 .ag-vs-layer-phone（top = 42px =
              队标半高）。大小仍是 phone 档 .ag-vs-big 的缩小
              档，不遮队标、不压队名。平板/电脑不渲染这层，
              仍走海报正中那层。 */}
          {device === "phone" && (
            <div className="ag-vs-layer-phone" aria-hidden>
              <p className="ag-vs-big">VS</p>
            </div>
          )}
          <TeamSide theme={home} side="home" score={showScore ? homeScore : null} phone={device === "phone"} />
          <TeamSide theme={away} side="away" score={showScore ? awayScore : null} phone={device === "phone"} />
        </div>

        {/* 底部中央一块（主人定稿）：整块上提居中；播放按钮与倒计时
            二选一（主人 2026-12-30 定）：未开始只显示倒计时牌、进行
            中只显示播放按钮、已结束两个都不显示。播放按钮在上（呼
            吸扩散光圈，一眼看出正在直播）、日期胶囊在下；手机端按
            钮略小、与日期的间距收一点（mt-5，sm 起 mt-8 保持原
            样），比分数字的位置不动。2026-12-31 主人改定：播放按钮
            不再直跳 KPL 官网直播间，点开先弹三平台选择（哔哩哔哩 /
            虎牙 / 抖音），访客选哪个就先试唤起该平台 App、唤起不
            成自动回退网页版直播间（地址与唤起方式在 kpl.ts 的
            LIVE_PLATFORM_LINKS 与 openLivePlatform，逐一核实过）。
            liveUrl 在这里只作「有官方直播入口」的开关，保持原
            来的显隐条件不变。 */}
        {liveNow && liveUrl && (
          <div className={`${device === "phone" ? "mt-6" : "mt-3"} text-center sm:mt-4`}>
            <p>
              <button
                type="button"
                onClick={() => setPlatformOpen(true)}
                aria-label="选择平台看直播"
                className="ag-watch-live inline-flex items-center justify-center rounded-full px-9 py-[13px] text-white transition active:scale-95 sm:px-12 sm:py-[18px]"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 sm:h-8 sm:w-8" fill="currentColor" aria-hidden>
                  <path d="M8.5 5.8v12.4c0 .9.98 1.46 1.74.98l9.3-6.2a1.14 1.14 0 0 0 0-1.96l-9.3-6.2A1.14 1.14 0 0 0 8.5 5.8Z" />
                </svg>
              </button>
            </p>
          </div>
        )}
        {platformOpen && <LivePlatformChooser onClose={() => setPlatformOpen(false)} />}
        <p className={`${showScore ? (liveNow && liveUrl ? (device === "phone" ? "mt-7 sm:mt-8" : "mt-5 sm:mt-8") : device === "phone" ? "mt-5 sm:mt-4" : "mt-3 sm:mt-4") : device === "phone" ? "mt-5" : "mt-5"} text-center`}>
          {/* 手机端（主人 2026-12-31 定）：日期胶囊相对收小一档
              （字号/内边距只在 phone 档变小），并把上方间距从
              mt-9 收到 mt-5，随海报底部一起上收；sm 起保持原样。 */}
          <span className={`inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full border border-white/15 bg-black/35 font-black text-[#f2f3f5] ${device === "phone" ? "px-3 py-1 text-[13px]" : "px-4 py-1.5 text-base"}`}>
            {whenLabel(match.startsAt)}
          </span>
        </p>

        {/* 倒计时简洁高级的一整块玻璃牌（不再是四个呆黑盒子）：
            「距离开始」收进牌内顶部，不会被海报光晕挡住；暖白
            大数字、淡金冒号分隔，天/时/分/秒小字在下。 */}
        {showScore ? (
          <div className={`${device === "phone" ? "mt-7" : "mt-5"} text-center`}>
            {/* 比分数字已拆到两队口号下面，这里只给读屏留一份完整比分。 */}
            {homeScore !== null && awayScore !== null && (
              <span className="sr-only">
                {finished ? "最终比分" : "实时比分"} {homeScore} 比 {awayScore}
              </span>
            )}
            {finished && (
              <p className={`inline-block rounded-full px-3 py-1 text-xs font-black ${agWon ? "ag-red-chip" : "bg-white/10 text-[#c9ced6]"}`}>
                {agWon ? "AG 胜" : "AG 负"}
              </p>
            )}
            {/* 直播播放按钮已按定稿挪到日期上方渲染（见上方），这里不再重复。 */}
          </div>
        ) : (
          <div
            className={`ag-count-plate mx-auto px-3 pt-2 sm:px-4 ${
              // 手机端（主人 2026-12-31 定）：倒计时牌相对收小
              // （牌面变窄、与日期胶囊的间距收紧、底部变薄），
              // 牌内数字/小字号在 theme.css 的 [data-device=
              // "phone"] 作用域里同步收一档；非 phone 保持原样。
              device === "phone" ? "mt-4 w-[82%] max-w-[308px] pb-3" : "mt-3.5 w-[90%] max-w-[360px] pb-2.5"
            }`}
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
  score,
  phone,
}: {
  theme: TeamTheme;
  side: "home" | "away";
  /** 直播/结束时挂在口号下面的本队比分数字（拆开比分，无冒号）。 */
  score?: number | null;
  /** 手机端排松（主人 2026-12-30 加急）：列内各段间距只在 phone 档放大。 */
  phone?: boolean;
}) {
  const isAg = theme.name === AG_TEAM.name;
  return (
    <div className="min-w-0">
      <div className="relative flex items-end justify-center">
        <span className="relative shrink-0">
          {/* 队标后的队色光晕圆盘只在平板/电脑渲染，手机端不渲染
              （主人 2026-12-31 报「队标下面红底又来了」）：圆盘
              112px 比手机队标（84px）每边多出 14px，下方探出的
              一截全靠 blur-2xl 模糊成柔光才看不出来；部分手机
              浏览器/WebView 对 filter: blur 的实现弱化或丢弃
              时，探出的一截就成了一块硬红底（有的手机异常、
              有的正常，正是这个分设备差异）。手机端从根上不
              渲染圆盘，红底无从出现；队标牌自身的红圈、红边
              框与其它红色元素都不动。 */}
          {!phone && (
            <span
              className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
              style={{ background: `${theme.primary}8c` }}
              aria-hidden
            />
          )}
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
      <div className={`${phone ? "mt-[1.375rem]" : "mt-3"} flex justify-center sm:mt-3.5`}>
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
            className={`${isAg ? "ag-slogan-sign-ag" : "ag-slogan-sign-opp"} ${phone ? "mt-3.5" : "mt-1.5"} inline-block whitespace-nowrap px-1 py-0.5 text-center leading-[1.15] sm:mt-2`}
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
      {/* 本队比分数字：挂在口号下面再往下放一点点（主人
          2026-12-30：mt-1.5/2 → mt-2.5/3.5），水平对齐以本队
          队标为准——正对着队标的正下方、按队标中心对齐（队标
          在本列正中、数字位移归零后同落在这条中线上，手机和
          大屏一致；不按口号对，口号长短两队不一样）。艺术体
          大字，颜色用本队队色（左主场、右客场，scorePalette
          按 theme 推渐变与光晕）。 */}
      {score !== null && score !== undefined && (
        <p
          className={`ag-live-score ${phone ? "mt-4" : "mt-2.5"} text-center sm:mt-3.5 ${side === "home" ? "ag-live-score-home" : "ag-live-score-away"}`}
          style={scorePalette(theme)}
          aria-hidden
        >
          {score}
        </p>
      )}
    </div>
  );
}

function MatchRow({
  match,
  now,
  divider,
  soft,
  reminderMatch,
}: {
  match: Match;
  now: number;
  divider: boolean;
  /** 液态玻璃版（相关比赛）：独立玻璃卡，队色晕染上叠镜面光泽。 */
  soft?: boolean;
  /** 相关比赛的开赛提醒（主人 2026-12-31 追加）：传入这场
   * 对应的联赛比赛行，未开始时右上角挂同款铃铛，点开是同
   * 一个订阅弹窗（邮箱 + PWA 通知）。铃铛钉右上角，
   * 「X天」牌竖直居中并往左让一档，两者不挤。 */
  reminderMatch?: LeagueMatch;
}) {
  const parts = dateParts(match.startsAt);
  const opp = teamTheme(match.opponent);
  const played = match.status === 2;
  const liveNow = match.status === 1;
  const phone = deviceKind() === "phone";
  // 已打完的结果只用一个标签表达（主人 2026-12-30 定版）：
  // 文案按净胜局写——+3 完胜 / +2 大胜 / +1 小胜 / -1 小败 /
  // -2 大败 / -3 惨败；不显示比分数字、不写「AG 胜」。标签放
  // 行右侧，与未开始行的「还有X天」牌同大小、同位置，字色用
  // 对手队色（见 resultChipStyle）。元信息行的口号/主场/轮次/
  // 城市标签已打完也要照常显示（同日主人看截图澄清：那排标签
  // 是上一版误删的，恢复显示，三端一致）。
  const margin = (match.scoreAg ?? 0) - (match.scoreOpp ?? 0);
  const resultLabel = !played
    ? ""
    : margin >= 3
      ? "完胜"
      : margin === 2
        ? "大胜"
        : margin === 1
          ? "小胜"
          : margin === -1
            ? "小败"
            : margin === -2
              ? "大败"
              : "惨败";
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
  // 已打完结果标签的样式：字色用对手队色（主人 2026-12-30 定：
  // 标签字体颜色改成对手队色），主色向深色压一档保住在浅底上
  // 的对比（TTG 天蓝这类亮色不压会发飘）；底色是同队色浅晕染
  // + 内描边，托住队色字、和行里的队色晕染呼应。
  const resultChipStyle: CSSProperties = {
    color: `color-mix(in srgb, ${opp.primary} 82%, ${opp.deep})`,
    background: `linear-gradient(112deg, color-mix(in srgb, ${opp.primary} 20%, transparent), color-mix(in srgb, ${opp.accent} 16%, transparent))`,
    boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${opp.primary} 42%, transparent), 0 6px 14px -8px ${opp.primary}b3`,
  };
  // 手机端标签排布收一档（主人 2026-12-30：相关比赛那排标签
  // 摆得难看）：phone 档 chip 字号 10.5px、内边距 px-1.5、
  // 行内 gap-x-2，加上行宽让位（见 li 的 phone 分支），让
  // 主场/第一轮/城市三个标签并进同一行，不再把城市挤到第三
  // 行单独吊着；平板/电脑保持 11px / px-2.5 原样。
  const metaChipClass = soft
    ? `shrink-0 whitespace-nowrap rounded-full ${phone ? "px-1.5 text-[10.5px]" : "px-2.5 text-[11px]"} py-[3px] font-black leading-none${urgent ? " ag-gold-chip" : ""}`
    : `ag-tinted-chip shrink-0 whitespace-nowrap rounded-full ${phone ? "px-1.5 text-[10.5px]" : "px-2.5 text-[11px]"} py-[3px] font-black leading-none text-[color-mix(in_srgb,var(--chip-a)_42%,var(--dim))]`;
  const metaChipStyle = soft && !urgent ? teamChipStyle : undefined;
  // 行右侧牌的统一固定尺寸（主人 2026-12-30 看截图纠正）：
  // 已打完的结果标签用这一份固定宽高，文字在牌内居中；
  // 三端同一规格（手机一档、平板/电脑一档）。
  const sideChipClass = `flex h-7 w-[84px] shrink-0 items-center justify-center whitespace-nowrap rounded-full text-[11px] font-black sm:h-8 sm:w-[92px] sm:text-xs`;
  // 「X天」牌尺寸取中间档（主人 2026-12-31 两轮看图定）：
  // 最初的固定大牌（84×28 / 92×32）显得过大，改回的自适应
  // 小牌（约 64×28）又太小——最终高、宽都介于两者之间：
  // 手机 74×28、平板/电脑 82×30，固定宽高、文字居中。牌
  // 仍落在右侧容器里竖直居中（位置不动，只调大小）；结
  // 果标签仍走 sideChipClass。
  const untilChipClass = `flex h-7 w-[74px] shrink-0 items-center justify-center whitespace-nowrap rounded-full text-xs font-black sm:h-[30px] sm:w-[82px]`;
  // 「完胜」等结果牌的手机端尺寸（主人 2026-12-31 晚补）：
  // 原 sideChipClass 手机 84×28 比「X天」牌 74×28 明显大，
  // 主人要求长宽向「X天」牌看齐、视觉一样大——phone 档改
  // 74×28、字号同为 12px；位置仍在原处（右缘与 X天 牌对
  // 齐不变），文案与对手队色规则不动，X天 牌本身不变；
  // 平板/电脑仍走 sideChipClass 原规格。
  const resultChipClass = phone
    ? `flex h-7 w-[74px] shrink-0 items-center justify-center whitespace-nowrap rounded-full text-xs font-black`
    : sideChipClass;
  return (
    <li
      className={`ag-row relative flex items-center text-[var(--text)] sm:gap-4 sm:pl-5 sm:pr-4 ${
        // 手机端（主人 2026-12-30）：行高 py-5 放松一档；横向
        // 内边距/列距/日期牌宽/右侧牌内边距各收一点，把宽度让
        // 给中间标签列——那排标签（口号/主场/第一轮/城市）才
        // 能两行内整齐排完、不掉行不贴边。只落 phone 档，
        // iPad/电脑走 sm: 与原 base 不动。
        phone ? "gap-3 py-5 pl-3 pr-2" : "gap-2.5 py-3.5 pl-3 pr-2.5"
      } ${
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
        className={`${phone ? "w-[42px]" : "w-[46px]"} shrink-0 rounded-xl px-1 py-1.5 text-center sm:w-[52px] ${urgent ? "ag-gold-chip" : "ag-tinted-chip"}`}
      >
        <p className={`text-[11px] font-black tracking-[0.08em] ${urgent ? "text-black/60" : "text-[var(--dim)]"}`}>{parts.monthEn}</p>
        <p className="text-[23px] font-black leading-none tabular-nums">{parts.day}</p>
        <p className={`mt-0.5 text-[11px] font-bold ${urgent ? "text-black/60" : "text-[var(--dim)]"}`}>{parts.weekday}</p>
      </div>
      <TeamBadge theme={opp} size={{ base: 50, sm: 68 }} />
      <div className="min-w-0 flex-1">
        {/* 队名（主人 2026-12-31 晚补报）：手机端原 truncate 把
            武汉eStarPro、上海RNG.M 这类长队名切成省略号。手机
            端改字号收一档 + 不截断、单行完整显示（最长队名实
            测可放下）；平板/电脑仍走原 truncate 分支不动。 */}
        <p className={`${phone ? "whitespace-nowrap text-[15px]" : "truncate text-base"} font-black leading-snug sm:text-lg`}>
          <span className="mr-1.5 text-sm font-black" style={{ color: `color-mix(in srgb, ${opp.primary} 72%, var(--text))` }}>vs</span>
          {match.opponent}
        </p>
        {/* 时间、口号、主场/客场、第一轮、城市同一行（原排版）；
            一行一个全宽排，侧栏和全屏都不挤，手机窄了自然换行。
            已打完的场次这排标签照常显示（主人 2026-12-30 看截
            图澄清恢复，三端一致），结果只由右侧的结果标签表
            达。手机端这排的间距单独收一档摆整齐（见
            metaChipClass 的 phone 分支，仅 phone）。 */}
        <p className={`${phone ? "mt-2.5 gap-x-1.5 gap-y-2" : "mt-1.5 gap-x-3 gap-y-2"} flex flex-wrap items-center text-[13px] font-semibold text-[var(--dim)] sm:gap-x-4`}>
          <span className="shrink-0 tabular-nums">{parts.time}</span>
          <SloganTag theme={opp} variant="row" phone={phone} />
          {/* 手机端排布统一（主人 2026-12-31 晚定）：未开始行
              口号长，标签组被挤成「主场+第一轮一行、成都单独
              一行」，与已打完行（时间+口号一行、三个标签同行）
              不一致。phone 档在标签组前加一个整行宽的零高换
              行点，强制标签组永远另起一行：顺序、间距、对齐、
              位置、大小与已打完行完全一致；已打完行本来就是
              这个结构，不受影响。平板/电脑不加。 */}
          {phone && <span className="h-0 basis-full" aria-hidden />}
          {/* 主场/客场与第一轮、城市共用同一份队色 chip（见 AgVenueTag）。 */}
          <AgVenueTag agHome={match.agHome} className={metaChipClass} style={metaChipStyle} />
          {stageShort && <span className={metaChipClass} style={metaChipStyle}>{stageShort}</span>}
          {match.address && <span className={metaChipClass} style={metaChipStyle}>{match.address}</span>}
        </p>
      </div>
      {played ? (
        // 已打完：右边只留这一个结果标签，不显示比分数字
        // （主人 2026-12-30 定版）。尺寸走 sideChipClass 的
        // 固定宽高（「X天」牌 2026-12-31 已改回小尺寸，两
        // 牌不再同宽高）；样式走 resultChipStyle（字色对
        // 手队色）。
        <span
          className={resultChipClass}
          style={resultChipStyle}
        >
          {resultLabel}
        </span>
      ) : liveNow ? (
        <p className="shrink-0 text-right">
          <span className="block text-[22px] font-black tabular-nums leading-none">
            {match.agHome ? `${match.scoreAg} : ${match.scoreOpp}` : `${match.scoreOpp} : ${match.scoreAg}`}
          </span>
          <span className={`ag-red-chip ${phone ? "mt-2" : "mt-1.5"} inline-block rounded-full px-2 py-px text-[11px] font-black`}>
            进行中
          </span>
        </p>
      ) : until ? (
        reminderMatch && new Date(match.startsAt).getTime() > now ? (
          // 右侧区域（主人 2026-12-31 定版）：「X天」牌落
          // 在整行的竖直居中位置；铃铛不排在这块区域里，
          // 而是绝对定位到整行（li 自带 relative）的右上
          // 角角落——比牌更靠上、更靠右，两者彻底分开。
          // 容器 self-stretch 撑满行高，牌用 items-center
          // 居中；牌的样式（队色实底/金牌）不动，尺寸走
          // untilChipClass 小牌。手机端位置更正（主人同日
          // 晚改口）：原 pr-7 把牌往左让一档，主人要求只改
          // 位置——手机端 pr 收为 0，牌右缘与下面已打完行
          // 「完胜」牌的右缘对齐（同为行内 pr-2 处）；牌的
          // 大小/样式/文字/颜色一律不动，平板/电脑仍 pr-11。
          <div className="flex shrink-0 items-center self-stretch pr-0 sm:pr-11">
            <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2">
              <MatchReminderButtons match={reminderMatch} inline />
            </div>
            <span
              className={`${untilChipClass} ${urgent ? "ag-gold-chip" : ""}`}
              style={urgent ? undefined : teamChipStyle}
            >
              {until}
            </span>
          </div>
        ) : (
          <span
            className={`${untilChipClass} ${urgent ? "ag-gold-chip" : ""}`}
            style={urgent ? undefined : teamChipStyle}
          >
            {until}
          </span>
        )
      ) : (
        <span className="ag-tinted-chip shrink-0 rounded-full px-3 py-1.5 text-xs font-black text-[var(--dim)]">
          比分待更新
        </span>
      )}
    </li>
  );
}
