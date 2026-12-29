// GitHub Pages 静态构建时替代 @hatch/space-sdk/client 的垫片
// （scripts/build-static.mjs 里做模块别名）。静态站没有 Muse 宿主：
// 安全区顶栏不需要画，服务端 action 不存在——调用直接抛错，
// data.ts 随即切到浏览器直连 KPL 接口。

import { QueryClient } from "@tanstack/react-query";

export const spaceQueryClient = new QueryClient();

export function SafeAreaTopScrim(): null {
  return null;
}

export function createActionClient<T>(): T {
  return new Proxy(
    {},
    {
      get: () => () => {
        throw new Error("静态站无服务端 action");
      },
    },
  ) as T;
}

export type ApiRequest<TActions, TName extends keyof TActions> =
  TActions[TName] extends { request: infer R } ? R : never;
export type ApiResponse<TActions, TName extends keyof TActions> =
  TActions[TName] extends { response: infer R } ? R : never;
