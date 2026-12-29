// 数据入口：Muse 面板版优先走服务端 action（服务端拉 KPL 接口、
// 缓存并算积分榜）；GitHub Pages 静态版没有服务端，浏览器直连 KPL
// 官网接口实时拉取（接口允许跨域，见 kpl.ts）。静态域名直接走直连，
// 其他环境服务端失败一次后也切到直连，页面不中断。

import { api } from "./api";
import { fetchKplDirect, type MatchesData } from "./kpl";

const host = typeof window !== "undefined" ? window.location.hostname : "";
let directMode =
  host === "ag-matchday.cn" ||
  host === "www.ag-matchday.cn" ||
  host.endsWith(".github.io");

export async function loadMatches(): Promise<MatchesData> {
  if (!directMode) {
    try {
      return await api.listMatches({});
    } catch {
      directMode = true;
    }
  }
  return fetchKplDirect();
}
