// GitHub Pages 静态版入口：只渲染 App 本体（无 Muse 宿主、
// 无 widget），数据由 data.ts 直连 KPL 官网接口实时拉取。

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App, initTheme } from "../client/src/App";
import "../client/src/theme.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
});

initTheme();
const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing root element");
}
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        <App />
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
