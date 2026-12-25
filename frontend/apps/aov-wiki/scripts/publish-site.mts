/**
 * Replaces a live static site with a new build while the proxy keeps serving it (ADR-022; ADR-021, addenda of
 * 18/11/2026 and 09/12/2026). The Wiki's prerender job and the job that publishes Stream and Admin both go through here.
 */
import { copyFile, mkdir, readdir, readFile, rename, rm, rmdir, stat, writeFile } from "node:fs/promises"
import path from "node:path"

const COPY_CONCURRENCY = 32

/** Lists the bundle of the live release and when each earlier bundle file left it; it belongs to no build. */
export const PUBLISHED_BUNDLE = ".published-bundle.json"

/** What jobs write into the site themselves, beside any build: a publish leaves these files where they are. */
const SITE_FILES = [PUBLISHED_BUNDLE, "official-links-status.json"]

/**
 * How long a bundle file stays once a release without it went out. A tab opened before keeps loading the parts of its
 * own release for that long, through every release that comes out meanwhile; only after that does it need a new page.
 */
export const BUNDLE_KEEP_MS = 7 * 24 * 60 * 60 * 1000

async function filesIn(root: string, folder = ""): Promise<string[]> {
  const entries = await readdir(path.join(root, folder), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const relative = path.join(folder, entry.name)
      return entry.isDirectory() ? filesIn(root, relative) : Promise.resolve([relative])
    }),
  )
  return nested.flat()
}

async function sameFile(left: string, right: string) {
  const [a, b] = await Promise.all([stat(left), stat(right).catch(() => null)])
  if (!b || a.size !== b.size) return false
  const [leftBytes, rightBytes] = await Promise.all([readFile(left), readFile(right)])
  return leftBytes.equals(rightBytes)
}

async function removeEmptyFolders(root: string, folder = ""): Promise<void> {
  const entries = await readdir(path.join(root, folder), { withFileTypes: true })
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => removeEmptyFolders(root, path.join(folder, entry.name))),
  )
  if (folder && !(await readdir(path.join(root, folder))).length) await rmdir(path.join(root, folder))
}

const toPosix = (file: string) => file.split(path.sep).join("/")
const isBundle = (file: string) => toPosix(file).startsWith("assets/")
const isPage = (file: string) => file.endsWith(".html")

/**
 * The files of a build in the order they go out: everything else first, the pages last, because a page names the
 * bundle files it loads and a reader who gets a new page must find them already there.
 */
export function pagesLast(files: string[]): string[][] {
  return [files.filter((file) => !isPage(file)), files.filter(isPage)]
}

/** What the site keeps of its releases: the live bundle, and when each earlier bundle file left it. */
type Releases = { live: Set<string>; retired: Map<string, number> }

/**
 * The releases a site has published, in posix paths. A list from before the retirement times names the live bundle
 * only; a site published before any list existed keeps every bundle file it has as its live one.
 */
async function releasesOf(siteDir: string, present: string[]): Promise<Releases> {
  const retired = new Map<string, number>()
  try {
    const listed: unknown = JSON.parse(await readFile(path.join(siteDir, PUBLISHED_BUNDLE), "utf8"))
    const record = Array.isArray(listed) ? { live: listed } : (listed as { live?: unknown; retired?: unknown })
    if (record && Array.isArray(record.live)) {
      if (record.retired && typeof record.retired === "object") {
        for (const [file, at] of Object.entries(record.retired)) {
          const time = typeof at === "string" ? Date.parse(at) : NaN
          if (Number.isFinite(time)) retired.set(file, time)
        }
      }
      return { live: new Set(record.live.filter((file): file is string => typeof file === "string")), retired }
    }
  } catch {
    /* No list yet: fall through. */
  }
  return { live: new Set(present.filter(isBundle).map(toPosix)), retired }
}

/** Bundle files are named by their content, so a new build of different code brings different names. */
function sameRelease(built: string[], live: Set<string>) {
  const bundle = built.filter(isBundle).map(toPosix)
  return bundle.length === live.size && bundle.every((file) => live.has(file))
}

/** Whether `siteDir` already serves the bundle of `distDir`: the same release, where only pages would change. */
export async function servesBundleOf(distDir: string, siteDir: string) {
  const present = await filesIn(siteDir).catch(() => [])
  const { live } = await releasesOf(
    siteDir,
    present.filter((file) => file !== PUBLISHED_BUNDLE),
  )

  return sameRelease(await filesIn(distDir), live)
}

export interface PublishOptions {
  /** The moment of this publish, from which a bundle file that leaves the live release counts its time. */
  now?: number
  keepMs?: number
}

/**
 * Makes `siteDir` hold what `distDir` holds while the proxy keeps serving it. New files arrive before old ones leave,
 * the pages after the bundle they load, and each file is swapped by a rename, so any page a reader gets still finds the
 * bundle it refers to. A bundle file of an earlier release stays for `keepMs` after the release without it went out,
 * so a tab that opened it can still load its parts later. A bundle file the site cannot place in any release counts
 * from now. Publishing the live release again, with new pages only, leaves those times as they are.
 */
export async function publishSite(
  distDir: string,
  siteDir: string,
  { now = Date.now(), keepMs = BUNDLE_KEEP_MS }: PublishOptions = {},
) {
  const wanted = await filesIn(distDir)
  await mkdir(siteDir, { recursive: true })
  const before = (await filesIn(siteDir)).filter((file) => file !== PUBLISHED_BUNDLE)
  const { retired: retiredBefore } = await releasesOf(siteDir, before)
  const bundle = new Set(wanted.filter(isBundle).map(toPosix))

  const retired = new Map<string, number>()
  for (const file of before.filter(isBundle).map(toPosix)) {
    if (bundle.has(file)) continue
    const since = retiredBefore.get(file) ?? now
    if (now - since < keepMs) retired.set(file, since)
  }

  for (const wave of pagesLast(wanted)) {
    const queue = [...wave]
    await Promise.all(
      Array.from({ length: COPY_CONCURRENCY }, async () => {
        for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
          const target = path.join(siteDir, file)
          if (await sameFile(path.join(distDir, file), target)) continue
          await mkdir(path.dirname(target), { recursive: true })
          const incoming = `${target}.${process.pid}.incoming`
          await copyFile(path.join(distDir, file), incoming)
          await rename(incoming, target)
        }
      }),
    )
  }

  const kept = new Set([...wanted.map(toPosix), ...retired.keys(), ...SITE_FILES])
  const present = await filesIn(siteDir)
  await Promise.all(present.filter((file) => !kept.has(toPosix(file))).map((file) => rm(path.join(siteDir, file))))
  await removeEmptyFolders(siteDir)

  const list = path.join(siteDir, PUBLISHED_BUNDLE)
  const record = {
    live: [...bundle],
    retired: Object.fromEntries([...retired].map(([file, since]) => [file, new Date(since).toISOString()])),
  }
  await writeFile(`${list}.${process.pid}.incoming`, JSON.stringify(record))
  await rename(`${list}.${process.pid}.incoming`, list)
}
