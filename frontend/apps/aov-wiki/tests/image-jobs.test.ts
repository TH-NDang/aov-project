import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const app = fileURLToPath(new URL("..", import.meta.url))
const ui = path.join(app, "../../packages/ui")

/**
 * The web image carries the scripts, the sources and the drawing library, and none of the app's packages
 * (infra/web/Dockerfile). A script that reaches a file importing React runs here in the workspace and stops there.
 */
test("the prerender job and the share service start with what the web image carries", async (t) => {
  const job = await mkdtemp(path.join(tmpdir(), "aov-web-image-"))
  t.after(() => rm(job, { recursive: true, force: true }))
  await Promise.all([
    cp(path.join(app, "package.json"), path.join(job, "package.json")),
    cp(path.join(app, "scripts"), path.join(job, "scripts"), { recursive: true }),
    cp(path.join(app, "src"), path.join(job, "src"), { recursive: true }),
    cp(path.join(ui, "package.json"), path.join(job, "packages/ui/package.json")),
    cp(path.join(ui, "src/lib"), path.join(job, "packages/ui/src/lib"), { recursive: true }),
    cp(path.join(ui, "src/assets/gameplay-art.svg"), path.join(job, "packages/ui/src/assets/gameplay-art.svg")),
    mkdir(path.join(job, "node_modules/@aov"), { recursive: true }),
    mkdir(path.join(job, "node_modules/@napi-rs"), { recursive: true }),
  ])
  // A junction needs no special right on Windows; elsewhere the kind of link is ignored.
  await symlink(path.join(job, "packages/ui"), path.join(job, "node_modules/@aov/ui"), "junction")
  const canvas = await realpath(path.join(app, "node_modules/@napi-rs/canvas"))
  await symlink(canvas, path.join(job, "node_modules/@napi-rs/canvas"), "junction")

  const run = (...args: string[]) =>
    promisify(execFile)(
      process.execPath,
      ["--experimental-strip-types", "--disable-warning=ExperimentalWarning", ...args],
      {
        cwd: job,
        env: {
          ...process.env,
          SHARE_FONTS_DIR: path.join(ui, "node_modules/@fontsource/be-vietnam-pro/files"),
        },
      },
    )
  const load = 'await import("./scripts/prerender-job.mts"); await import("./scripts/prerender.mts")'
  const [, share] = await Promise.all([
    run("--input-type=module", "-e", load),
    run("scripts/share-server.mts", "--self-check"),
  ])
  assert.match(share.stdout, /^Draws a card of \d+ bytes/)
})
