import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import type { Plugin, ResolvedConfig } from "vite"
import {
  streamHeadHtml,
  streamOrigin,
  streamShellHead,
  streamSiteUrl,
  STREAM_SITE_TEXT,
} from "./src/lib/stream-head.ts"

const SITE_CARDS = fileURLToPath(new URL("./scripts/site-cards.mts", import.meta.url))

const HEAD = /<!-- seo:head -->[\s\S]*?<!-- \/seo:head -->/
const HEAD_END = "<!-- /seo:head -->"

const withHead = (html: string, tags: string) =>
  html.replace(HEAD, () => `<!-- seo:head -->\n    ${tags}\n    ${HEAD_END}`)

/**
 * Emits 200.html with every build: the app shell, kept out of search results, that the proxy serves for any address
 * without a static page of its own (ADR-062, as the Wiki's in ADR-022). It carries the site's words and wide card, so
 * a link to such an address still has a preview. index.html is home until the prerender writes it. A build without a
 * public address is never indexed at all. Once the files are written, the site's own cards are drawn beside them from
 * its name and logo (scripts/site-cards.mts). The preview server follows the same lookup as the proxy.
 */
export function seoShell(): Plugin {
  let config: ResolvedConfig
  return {
    name: "stream-seo-shell",
    configResolved(resolved) {
      config = resolved
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entry = bundle["index.html"]
        if (!entry || entry.type !== "asset") return
        const html = String(entry.source)
        if (!HEAD.test(html)) this.error(`index.html has no seo:head block ending with ${HEAD_END}.`)
        const siteUrl = streamSiteUrl(streamOrigin(config.env.VITE_WIKI_URL), config.base)
        // A competition published since the last prerender shows up here until the next one, an unknown address for good.
        this.emitFile({ type: "asset", fileName: "200.html", source: withHead(html, streamShellHead(siteUrl)) })
        const [title, description] = [STREAM_SITE_TEXT.title[0], STREAM_SITE_TEXT.description[0]]
        entry.source = withHead(
          html,
          streamHeadHtml({ title, description, path: "/", home: true, locale: "vi-VN" }, siteUrl),
        )
      },
    },
    // A script of its own, run by Node: the drawing library is the Wiki's and stays out of Vite's config.
    closeBundle() {
      if (config.command !== "build") return
      const outDir = path.resolve(config.root, config.build.outDir)
      execFileSync(
        process.execPath,
        ["--experimental-strip-types", "--disable-warning=ExperimentalWarning", SITE_CARDS, outDir],
        { stdio: "inherit" },
      )
    },
    configurePreviewServer(server) {
      const distDir = path.resolve(config.root, config.build.outDir)
      const base = config.base.endsWith("/") ? config.base : `${config.base}/`
      server.middlewares.use((request, _response, next) => {
        const [pathname = "/", query] = (request.url ?? "/").split("?")
        const own = pathname.startsWith(base) ? pathname.slice(base.length - 1) : pathname
        const isPage = !own.startsWith("/api/") && !path.extname(own)
        if (isPage && (request.method === "GET" || request.method === "HEAD")) {
          const target = path.posix.join(decodeURI(own), "index.html")
          const served = `${base}${(existsSync(path.join(distDir, target)) ? target : "/200.html").slice(1)}`
          request.url = query === undefined ? served : `${served}?${query}`
        }
        next()
      })
    },
  }
}
