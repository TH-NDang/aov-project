import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const app = fileURLToPath(new URL("..", import.meta.url))
const frontend = path.join(app, "../..")
const ui = path.join(frontend, "packages/ui")

/** A junction needs no special right on Windows; elsewhere the kind of link is ignored. */
const link = (from: string, to: string) => symlink(from, to, "junction")

/** Runs Node in `cwd` as the image does, with the font where the image has it. */
const node = (cwd: string, ...args: string[]) =>
  promisify(execFile)(
    process.execPath,
    ["--experimental-strip-types", "--disable-warning=ExperimentalWarning", ...args],
    {
      cwd,
      env: { ...process.env, SHARE_FONTS_DIR: path.join(ui, "node_modules/@fontsource/be-vietnam-pro/files") },
    },
  )

/**
 * The web image carries the scripts, the sources and the drawing library, and none of the app's packages
 * (infra/web/Dockerfile). A script that reaches a file importing React runs here in the workspace and stops there.
 */
test("the prerender job starts with what the web image carries", async (t) => {
  const job = await mkdtemp(path.join(tmpdir(), "aov-web-image-"))
  t.after(() => rm(job, { recursive: true, force: true }))
  await Promise.all([
    cp(path.join(app, "package.json"), path.join(job, "package.json")),
    cp(path.join(app, "scripts"), path.join(job, "scripts"), { recursive: true }),
    cp(path.join(app, "src"), path.join(job, "src"), { recursive: true }),
    cp(path.join(ui, "package.json"), path.join(job, "packages/ui/package.json")),
    cp(path.join(ui, "src/lib"), path.join(job, "packages/ui/src/lib"), { recursive: true }),
    mkdir(path.join(job, "node_modules/@aov"), { recursive: true }),
  ])
  await link(path.join(job, "packages/ui"), path.join(job, "node_modules/@aov/ui"))
  await node(
    job,
    "--input-type=module",
    "-e",
    'await import("./scripts/prerender-job.mts"); await import("./scripts/prerender.mts")',
  )
})

test("the share service starts with what the web image carries, Stream's part of it too", async (t) => {
  const job = await mkdtemp(path.join(tmpdir(), "aov-web-image-"))
  t.after(() => rm(job, { recursive: true, force: true }))
  const copy = (file: string) => cp(path.join(frontend, file), path.join(job, file), { recursive: true })
  await Promise.all([
    copy("apps/aov-wiki/package.json"),
    copy("apps/aov-wiki/scripts"),
    copy("apps/aov-wiki/src"),
    copy("apps/aov-stream/package.json"),
    copy("apps/aov-stream/scripts"),
    copy("apps/aov-stream/src/lib"),
    copy("apps/aov-stream/src/assets/stream-owl.svg"),
    copy("packages/ui/package.json"),
    copy("packages/ui/src/lib"),
    copy("packages/ui/src/assets/gameplay-art.svg"),
    copy("packages/community-contracts/package.json"),
    copy("packages/community-contracts/src"),
    mkdir(path.join(job, "node_modules/@aov"), { recursive: true }),
    mkdir(path.join(job, "node_modules/@napi-rs"), { recursive: true }),
  ])
  await link(path.join(job, "packages/ui"), path.join(job, "node_modules/@aov/ui"))
  await link(path.join(job, "packages/community-contracts"), path.join(job, "node_modules/@aov/community-contracts"))
  await link(await realpath(path.join(ui, "node_modules/react")), path.join(job, "node_modules/react"))
  const canvas = await realpath(path.join(app, "node_modules/@napi-rs/canvas"))
  await link(canvas, path.join(job, "node_modules/@napi-rs/canvas"))

  const { stdout } = await node(job, "apps/aov-wiki/scripts/share-server.mts", "--self-check")
  assert.match(stdout, /^Draws a card of \d+ bytes/)
})
