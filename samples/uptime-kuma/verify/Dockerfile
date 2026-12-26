# Uptime Kuma from its source, small: without Chromium, MariaDB and the web app. The adapter speaks to the server only.
FROM node:26-trixie-slim AS build
WORKDIR /app
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1 JOBS=3
COPY .npmrc package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run precompile-server && mkdir -p data dist && echo '<html><head></head><body></body></html>' > dist/index.html

FROM node:26-trixie-slim
WORKDIR /app
ENV NODE_ENV=production UPTIME_KUMA_IS_CONTAINER=1
COPY --from=build /app /app
CMD ["node", "server/server.js"]
