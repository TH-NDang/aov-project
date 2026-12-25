/**
 * Draws Stream's own cards into the build, once Vite has written it (seo-shell.mts runs this): one for each language,
 * from the name and the owl the top bar shows, with the Wiki's drawing of its own card. A page without a picture of
 * its own names the card of its language (STREAM_SITE_CARDS), so a new name or logo needs no new picture.
 * `node … scripts/site-cards.mts <folder>` draws them into another folder than dist.
 */
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { registerFonts } from "../../aov-wiki/scripts/share/canvas.mts"
import { drawSiteCard, readLogo } from "../../aov-wiki/scripts/share/draw-site.mts"
import { STREAM_SITE_CARDS } from "../src/lib/stream-head.ts"

const app = fileURLToPath(new URL("..", import.meta.url))
const target = path.resolve(app, process.argv[2] ?? "dist")
/** The languages of the cards, in the order of STREAM_SITE_CARDS. */
const LOCALES = ["vi-VN", "en-US"] as const

registerFonts()
const owl = await readLogo(path.join(app, "src/assets/stream-owl.svg"))
await mkdir(target, { recursive: true })
for (const [at, file] of STREAM_SITE_CARDS.entries())
  await writeFile(path.join(target, file), await drawSiteCard(LOCALES[at]!, owl, "stream"))
console.log(`Drew ${STREAM_SITE_CARDS.length} site cards into ${path.relative(app, target) || "."}.`)
