# syntax=docker/dockerfile:1
# Static builds of the three frontend apps (spec 01, section 3.4) and the one-shot jobs that publish them into the volumes
# Caddy serves, so a new frontend goes live without a new proxy container (ADR-021, addendum of 18/11/2026; ADR-022).
# Build context is frontend/.
# Images are not bundled: every public picture is a Media URL (ADR-030), so no Git LFS file is needed here.

FROM node:22-bookworm-slim AS frontend
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true
RUN corepack enable
WORKDIR /workspace/frontend
COPY . .
RUN --mount=type=cache,id=aov-pnpm-store,target=/pnpm-store \
    pnpm install --frozen-lockfile --store-dir /pnpm-store

# Frontend configuration is compiled in, so changing the origin needs a rebuild.
ARG VITE_AUTH_ISSUER
ARG VITE_WIKI_URL
ARG VITE_STREAM_URL
ARG VITE_ADMIN_URL
ARG VITE_IMAGE_RESIZE
ENV VITE_AUTH_ISSUER=$VITE_AUTH_ISSUER \
    VITE_WIKI_URL=$VITE_WIKI_URL \
    VITE_STREAM_URL=$VITE_STREAM_URL \
    VITE_ADMIN_URL=$VITE_ADMIN_URL \
    VITE_IMAGE_RESIZE=$VITE_IMAGE_RESIZE
RUN pnpm --filter @aov/aov-wiki run build
RUN pnpm --filter @aov/aov-stream run build --base=/stream/
RUN pnpm --filter @aov/admin-aov run build --base=/admin/

# What share-cards draws with (ADR-066): the canvas library with its binary for this platform, and the Wiki's font.
RUN mkdir -p /share/node_modules /share/fonts \
    && cp -rL node_modules/.pnpm/@napi-rs+canvas@*/node_modules/@napi-rs /share/node_modules/ \
    && cp packages/ui/node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-*-[67]00-normal.woff2 /share/fonts/

# Three one-shot jobs of Compose run from this image, web-publish (Admin), wiki-prerender (the Wiki) and
# stream-prerender (Stream, ADR-062), the two prerender jobs needing the API and so unable to render while images
# build, and one service: share-cards, which describes and draws the links people share of both apps.
FROM node:22-bookworm-slim AS web
WORKDIR /job
COPY --from=frontend /workspace/frontend/apps/aov-wiki/package.json ./
COPY --from=frontend /workspace/frontend/apps/aov-wiki/dist ./dist
COPY --from=frontend /workspace/frontend/apps/aov-wiki/scripts ./scripts
COPY --from=frontend /workspace/frontend/apps/aov-wiki/src ./src
# The prerender scripts import @aov/ui/lib/*. Node strips TypeScript types only outside node_modules, so the package
# lives in packages/ui and node_modules holds a link to it; Node follows the link to the real path.
COPY --from=frontend /workspace/frontend/packages/ui/package.json ./packages/ui/
COPY --from=frontend /workspace/frontend/packages/ui/src/lib ./packages/ui/src/lib
# The silhouettes of the stats, which share-cards draws beside a build's figures.
COPY --from=frontend /workspace/frontend/packages/ui/src/assets/gameplay-art.svg ./packages/ui/src/assets/
RUN mkdir -p node_modules/@aov && ln -s ../../packages/ui node_modules/@aov/ui
COPY --from=frontend /share/node_modules ./node_modules
COPY --from=frontend /share/fonts ./fonts
ENV SHARE_FONTS_DIR=/job/fonts
# Stream's job and share-cards keep the repository's layout, so the scripts of the two apps reach each other as they do
# there: the job needs the Wiki's publish-site.mts, and share-cards is the Wiki's service with Stream's part. The
# renderer reads only src/lib and the community contracts, linked the same way as @aov/ui, and React, which @aov/ui's
# time-zone module imports for its hooks; React has no dependencies, and COPY follows the link of pnpm's layout.
COPY --from=frontend /workspace/frontend/apps/aov-stream/package.json ./apps/aov-stream/
COPY --from=frontend /workspace/frontend/apps/aov-stream/dist ./apps/aov-stream/dist
COPY --from=frontend /workspace/frontend/apps/aov-stream/scripts ./apps/aov-stream/scripts
COPY --from=frontend /workspace/frontend/apps/aov-stream/src/lib ./apps/aov-stream/src/lib
# The owl of the top bar, which share-cards draws on Stream's cards.
COPY --from=frontend /workspace/frontend/apps/aov-stream/src/assets/stream-owl.svg ./apps/aov-stream/src/assets/
COPY --from=frontend /workspace/frontend/apps/aov-wiki/package.json ./apps/aov-wiki/
COPY --from=frontend /workspace/frontend/apps/aov-wiki/scripts ./apps/aov-wiki/scripts
COPY --from=frontend /workspace/frontend/apps/aov-wiki/src ./apps/aov-wiki/src
COPY --from=frontend /workspace/frontend/packages/community-contracts/package.json ./packages/community-contracts/
COPY --from=frontend /workspace/frontend/packages/community-contracts/src ./packages/community-contracts/src
RUN ln -s ../../packages/community-contracts node_modules/@aov/community-contracts
COPY --from=frontend /workspace/frontend/packages/ui/node_modules/react ./node_modules/react
COPY --from=frontend /workspace/frontend/apps/admin-aov/dist ./apps/admin
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "scripts/prerender-job.mts"]
