import { execFile } from "node:child_process"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import { promisify } from "node:util"

const app = fileURLToPath(new URL("..", import.meta.url))
const frontend = path.join(app, "../..")

/**
 * Stream's job runs from the web image, which carries the repository's layout for it and only the packages
 * infra/web/Dockerfile copies: the shared libraries' sources, the community contracts and React. A script that reaches
 * another package runs here in the workspace and stops there.
 */
test("the prerender job starts with what the web image carries", async (t) => {
  const job = await mkdtemp(path.join(tmpdir(), "aov-stream-image-"))
  t.after(() => rm(job, { recursive: true, force: true }))
  const copy = (from: string, to = from) => cp(path.join(frontend, from), path.join(job, to), { recursive: true })
  await Promise.all([
    copy("apps/aov-stream/package.json"),
    copy("apps/aov-stream/scripts"),
    copy("apps/aov-stream/src/lib"),
    copy("apps/aov-wiki/scripts/publish-site.mts"),
    copy("packages/ui/package.json"),
    copy("packages/ui/src/lib"),
    copy("packages/community-contracts/package.json"),
    copy("packages/community-contracts/src"),
    mkdir(path.join(job, "node_modules/@aov"), { recursive: true }),
  ])
  // A junction needs no special right on Windows; elsewhere the kind of link is ignored.
  await symlink(path.join(job, "packages/ui"), path.join(job, "node_modules/@aov/ui"), "junction")
  await symlink(
    path.join(job, "packages/community-contracts"),
    path.join(job, "node_modules/@aov/community-contracts"),
    "junction",
  )
  const react = await realpath(path.join(frontend, "packages/ui/node_modules/react"))
  await symlink(react, path.join(job, "node_modules/react"), "junction")

  const scripts = path.join(job, "apps/aov-stream/scripts")
  const load = ["prerender-job.mts", "prerender.mts"]
    .map((file) => `await import(${JSON.stringify(pathToFileURL(path.join(scripts, file)).href)})`)
    .join(";")
  await promisify(execFile)(
    process.execPath,
    ["--experimental-strip-types", "--disable-warning=ExperimentalWarning", "--input-type=module", "-e", load],
    { cwd: job },
  )
})
