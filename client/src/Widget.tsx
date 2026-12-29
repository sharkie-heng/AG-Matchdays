import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { countdownTo, whenShort, type Match } from "./format";
import { Glance, WidgetFrame } from "./widget-kit";

function shortTag(m: Match, now: number): string {
  const c = countdownTo(m.startsAt, now);
  if (m.scoreAg !== null && m.scoreOpp !== null) {
    const score = m.agHome ? `${m.scoreAg}:${m.scoreOpp}` : `${m.scoreOpp}:${m.scoreAg}`;
    return m.status === 1 ? `直播 ${score}` : score;
  }
  if (c.live) return "进行中";
  if (c.days > 0) return `${c.days}天后`;
  if (c.hours > 0) return `${c.hours}小时后`;
  return `${c.minutes}分钟后`;
}

export function Widget() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const query = useQuery({
    queryKey: ["matches"],
    queryFn: () => api.listMatches({}),
  });
  const matches = query.data?.matches ?? [];
  const next =
    matches.find((m) => m.status === 1) ??
    matches.find((m) => m.status === 0 && new Date(m.startsAt).getTime() + 4 * 3600_000 > now);
  const rest = matches.filter((m) => m !== next && m.status === 0);

  return (
    <WidgetFrame surface>
      {query.isPending ? (
        <Glance label="AG下一场" value="…" caption="加载赛程" />
      ) : next ? (
        <Glance
          label="AG下一场"
          value={next.opponent}
          tag={shortTag(next, now)}
          caption={`${whenShort(next.startsAt)} · ${next.agHome ? "主场" : "客场"}`}
          rows={rest.slice(0, 4).map((m) => ({
            id: String(m.id),
            title: m.opponent,
            detail: whenShort(m.startsAt),
          }))}
        />
      ) : (
        <Glance label="AG下一场" value="暂无比赛" caption="新赛程公布后自动更新" />
      )}
    </WidgetFrame>
  );
}
