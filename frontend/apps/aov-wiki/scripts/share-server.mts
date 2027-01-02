/**
 * Entry point of the share-cards container (infra/compose.yaml, ADR-066, ADR-067, ADR-087): it describes and draws
 * shared builds, lineups and places of the patch notes, describes shared skins, draws the pictures of the armory's
 * pages, and does the same for Stream's links into a match (ADR-104).
 * `node … scripts/share-server.mts --self-check` draws one card with nothing in it and exits, so an image without the
 * drawing library or its fonts fails its build check instead of the first shared link.
 */
import { streamLinks } from "../../aov-stream/scripts/share/stream-links.mts"
import { parseStreamUrl } from "../../aov-stream/src/lib/seo/site-url.ts"
import { DEFAULT_WIKI_LOCALE } from "@aov/ui/lib/wiki-routes"
import { sharedBuildSkin } from "../src/features/warehouse/build/shared-build.ts"
import { parseSiteUrl } from "../src/lib/seo/site-url.ts"
import { cardStore } from "./share/card-store.mts"
import { shareCatalogs, shareGuides, shareHeroArt, shareSkins } from "./share/catalog.mts"
import { registerFonts } from "./share/canvas.mts"
import { drawBuild } from "./share/draw-build.mts"
import { sharePatches } from "./share/patches.mts"
import { pictureReader } from "./share/pictures.mts"
import { createShareServer } from "./share/server.mts"

registerFonts()

if (process.argv.includes("--self-check")) {
  const nothing = { items: null, path: null, set: null, slots: null, spell: null }
  const empty = {
    ...{ query: nothing, hero: null, items: [], enchantments: [], arcana: [], spell: null },
    ...{ look: null, skin: null },
  }
  const card = await drawBuild(empty, "vi-VN", () => Promise.resolve(null))
  console.log(`Draws a card of ${card.length} bytes.`)
  process.exit(0)
}

const siteUrl = parseSiteUrl(process.env.VITE_WIKI_URL)
const { WIKI_API_TARGET: apiBase, WIKI_SITE_DIR: siteDir, MEDIA_PUBLIC_BASE_URL: mediaBase } = process.env
if (!siteUrl || !apiBase || !siteDir || !mediaBase)
  throw new Error("Set VITE_WIKI_URL, WIKI_API_TARGET, WIKI_SITE_DIR and MEDIA_PUBLIC_BASE_URL.")
const streamUrl = parseStreamUrl(process.env.VITE_STREAM_URL)
const { COMMUNITY_API_TARGET: communityApi, STREAM_SITE_DIR: streamDir } = process.env
if (!streamUrl || !communityApi || !streamDir)
  throw new Error("Set VITE_STREAM_URL, COMMUNITY_API_TARGET and STREAM_SITE_DIR.")

const port = Number(process.env.PORT ?? 8097)
const catalogOf = shareCatalogs(apiBase)
const heroArtOf = shareHeroArt(apiBase)
const skinsOf = shareSkins(apiBase)
const cards = cardStore(pictureReader(mediaBase))
const server = createShareServer({
  siteDir,
  siteUrl,
  catalogOf,
  skinsOf,
  heroArtOf,
  guideOf: shareGuides(apiBase),
  patches: sharePatches(apiBase, catalogOf),
  cards,
  streamLink: streamLinks({
    siteDir: streamDir,
    siteUrl: streamUrl,
    communityApi,
    wikiApi: apiBase,
    cards,
    heroArtOf,
    skinArtOf: async (key, heroCode) => {
      const skin = (await skinsOf(DEFAULT_WIKI_LOCALE)).get(key)
      return skin?.heroCode === heroCode ? sharedBuildSkin(skin) : null
    },
  }),
})
server.listen(port, () => console.log(`share-cards listens on ${port} for ${siteUrl}`))

for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => server.close(() => process.exit(0)))
