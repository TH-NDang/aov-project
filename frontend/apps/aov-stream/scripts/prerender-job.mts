/**
 * One run of Stream's prerender job in the Docker stack, as the Wiki's is (ADR-022 and its addendum of 19/11/2026). It
 * renders into this image's own dist first and replaces what the proxy serves only after that worked, so a failing API
 * leaves the site as it is. A new release is the exception: it goes out even without pages, because the backends it was
 * built for are already serving. This job is also how a new Stream build goes out (ADR-062).
 */
import { stat } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { publishSite, servesBundleOf } from "../../aov-wiki/scripts/publish-site.mts"
import { parseStreamUrl } from "../src/lib/seo/site-url.ts"

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

type Renderer = typeof import("./prerender.mts")

/**
 * The renderer is loaded inside the job's error handling, so a fault in its code or a module missing from the image
 * still lets a new release out. Only this file, publish-site.mts and site-url.ts must load for that; the source rules
 * in lint/ keep packages out of them.
 */
const loadPrerender = (): Promise<Renderer> => import("./prerender.mts")

/** Prerendering failed on a new release, which went out without prerendered pages so that its bundle meets its API. */
export class ReleasedWithoutPages extends Error {}

export interface PrerenderJobOptions {
  distDir: string
  siteDir: string
  siteUrl: string
  apiBase: string
  retryDelayMs?: number
  loadRenderer?: () => Promise<Renderer>
}

export async function runPrerenderJob({
  distDir,
  siteDir,
  loadRenderer = loadPrerender,
  ...source
}: PrerenderJobOptions) {
  // The first run has nothing to protect, and the site has to work even if the API does not answer yet.
  if (!(await exists(path.join(siteDir, "200.html")))) await publishSite(distDir, siteDir)
  const newRelease = !(await servesBundleOf(distDir, siteDir))

  let renderer: Renderer | undefined
  try {
    renderer = await loadRenderer()
    const { pages } = await renderer.prerender({ distDir, ...source })
    await publishSite(distDir, siteDir)
    return pages.length
  } catch (error) {
    // A new system has no competition yet. On a site that had some, the same answer is a fault to report.
    const nothingPublished = renderer !== undefined && error instanceof renderer.NothingPublished
    if (nothingPublished && !(await exists(path.join(siteDir, "competitions")))) {
      await publishSite(distDir, siteDir)
      return 0
    }
    if (!newRelease) throw error

    // The old bundle may not read what the new backends answer, and its pages load that bundle: both go.
    await publishSite(distDir, siteDir)
    throw new ReleasedWithoutPages(
      `${error instanceof Error ? error.message : String(error)}\nThe new bundle went out without prerendered pages, ` +
        "so Stream matches the API. Pages come back with the next run that works.",
      { cause: error },
    )
  }
}

async function main() {
  const siteUrl = parseStreamUrl(process.env.VITE_STREAM_URL)
  const apiBase = process.env.COMMUNITY_API_TARGET
  const siteDir = process.env.STREAM_SITE_DIR
  if (!siteUrl || !apiBase || !siteDir)
    throw new Error("Set VITE_STREAM_URL, COMMUNITY_API_TARGET and STREAM_SITE_DIR.")

  const distDir = fileURLToPath(new URL("../dist", import.meta.url))
  const pages = await runPrerenderJob({ distDir, siteDir, siteUrl, apiBase })

  console.log(
    pages
      ? `Published ${pages} prerendered pages for ${siteUrl}.`
      : "Nothing is published yet, so Stream went out without prerendered pages.",
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    if (!(error instanceof ReleasedWithoutPages)) console.error("Stream keeps the pages it had.")
    process.exitCode = 1
  })
}
