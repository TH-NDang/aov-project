/**
 * Entry point of the share-cards container (infra/compose.yaml, ADR-066, ADR-067): it describes and draws shared builds
 * and lineups, describes shared skins, and draws the pictures of the armory's pages.
 * `node … scripts/share-server.mts --self-check` draws one card with nothing in it and exits, so an image without the
 * drawing library or its fonts fails its build check instead of the first shared link.
 */
import { fileURLToPath } from "node:url"
import { parseSiteUrl } from "../src/lib/seo/site-url.ts"
import { shareCatalogs, shareGuides, shareSkins } from "./share/catalog.mts"
import { registerFonts } from "./share/canvas.mts"
import { drawBuild } from "./share/draw-build.mts"
import { pictureReader } from "./share/pictures.mts"
import { createShareServer } from "./share/server.mts"

const fontsDir =
  process.env.SHARE_FONTS_DIR ??
  fileURLToPath(new URL("../../../packages/ui/node_modules/@fontsource/be-vietnam-pro/files", import.meta.url))
registerFonts(fontsDir)

if (process.argv.includes("--self-check")) {
  const nothing = { items: null, set: null, slots: null, spell: null }
  const empty = { query: nothing, hero: null, items: [], enchantments: [], arcana: [], spell: null }
  const card = await drawBuild(empty, "vi-VN", () => Promise.resolve(null))
  console.log(`Draws a card of ${card.length} bytes.`)
  process.exit(0)
}

const siteUrl = parseSiteUrl(process.env.VITE_WIKI_URL)
const { WIKI_API_TARGET: apiBase, WIKI_SITE_DIR: siteDir, MEDIA_PUBLIC_BASE_URL: mediaBase } = process.env
if (!siteUrl || !apiBase || !siteDir || !mediaBase)
  throw new Error("Set VITE_WIKI_URL, WIKI_API_TARGET, WIKI_SITE_DIR and MEDIA_PUBLIC_BASE_URL.")

const port = Number(process.env.PORT ?? 8097)
const server = createShareServer({
  siteDir,
  siteUrl,
  catalogOf: shareCatalogs(apiBase),
  skinsOf: shareSkins(apiBase),
  guideOf: shareGuides(apiBase),
  picture: pictureReader(mediaBase),
})
server.listen(port, () => console.log(`share-cards listens on ${port} for ${siteUrl}`))

for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => server.close(() => process.exit(0)))
