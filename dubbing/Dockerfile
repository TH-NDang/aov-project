# syntax=docker/dockerfile:1
# The dubbing program with its screen (ADR-088). Build context is the root of the repository; what of it is sent along
# is in Dockerfile.dockerignore. Models are fetched into the volume on first use, so the image carries none.
FROM node:22-bookworm-slim AS screen
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true
RUN corepack enable
WORKDIR /repo/frontend
COPY frontend/ ./
RUN --mount=type=cache,id=aov-pnpm-store,target=/pnpm-store \
    pnpm install --frozen-lockfile --store-dir /pnpm-store --filter "@aov/dubbing..."
RUN pnpm --filter @aov/dubbing run build

FROM python:3.13-slim-bookworm
RUN apt-get update \
    && apt-get install --yes --no-install-recommends ffmpeg libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.14 /uv /usr/local/bin/uv
WORKDIR /app
COPY dubbing/pyproject.toml dubbing/uv.lock dubbing/README.md dubbing/.python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY dubbing/dub ./dub
COPY --from=screen /repo/dubbing/dub/web ./dub/web
RUN uv sync --frozen --no-dev --no-editable \
    && useradd --uid 10001 --no-create-home dub \
    && install --directory --owner dub /data
ENV DUB_HOME=/data \
    PYTHONUNBUFFERED=1
USER dub
VOLUME /data
EXPOSE 8790
CMD ["/app/.venv/bin/dub", "--host", "0.0.0.0", "--no-open"]
