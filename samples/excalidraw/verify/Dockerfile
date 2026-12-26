# The app, a small page that uses the npm package, and a browser to drive them. Build it from the top of the Excalidraw repo.
FROM node:22-bookworm-slim AS build
WORKDIR /src
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 GOMAXPROCS=3 NODE_OPTIONS=--max-old-space-size=3072 HUSKY=0
RUN corepack enable
COPY . .
# without the examples
RUN --mount=type=cache,id=verify-excalidraw-pnpm,target=/pnpm pnpm install --frozen-lockfile --store-dir /pnpm --package-import-method copy --filter excalidraw-monorepo --filter excalidraw-app... --filter './packages/*'
RUN pnpm build:app:docker
# The host app: only the component, and its API as window.api.
COPY <<EOF excalidraw-app/host/index.html
<!doctype html><title>host</title><style>#root{height:100vh}</style><div id="root"></div><script type="module" src="./main.tsx"></script>
EOF
COPY <<EOF excalidraw-app/host/main.tsx
import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, serializeAsJSON } from "@excalidraw/excalidraw";
const w = window as any;
w.serializeAsJSON = serializeAsJSON;
createRoot(document.getElementById("root")!).render(
  <Excalidraw onExcalidrawAPI={(api: any) => { w.api = api; }} onChange={(all: any) => { w.last = all; }} />,
);
EOF
COPY <<EOF excalidraw-app/host.config.mts
import { defineConfig } from "vite";
import svgr from "vite-plugin-svgr";
import { woff2BrowserPlugin } from "../scripts/woff2/woff2-vite-plugins";
export default defineConfig({ root: "host", base: "/host/", envDir: "../../", resolve: { conditions: ["excalidraw-source"] },
  css: { preprocessorOptions: { scss: { api: "modern-compiler" } } }, plugins: [woff2BrowserPlugin(), svgr()], build: { outDir: "build" } });
EOF
RUN cd excalidraw-app && pnpm exec vite build --config host.config.mts

FROM node:22-bookworm-slim AS run
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip && pip install --break-system-packages --no-cache-dir playwright==1.58.0 && playwright install --with-deps --only-shell chromium && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/excalidraw-app/build /site
COPY --from=build /src/excalidraw-app/host/build /site/host
