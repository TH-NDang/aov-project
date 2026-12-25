/**
 * Draws the site's own cards into the build, after Vite (`pnpm build`): one for each language, from the name and logo
 * the header shows. A page without a picture of its own names the card of its language (SITE_CARD_FILES).
 * `node … scripts/site-cards.mts <folder>` draws them into another folder than dist.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { loadImage } from "@napi-rs/canvas"
import { SITE_CARD_FILES } from "../src/lib/share-cards.ts"
import { WIKI_LOGO } from "../src/lib/wiki-logo.ts"
import { registerFonts } from "./share/canvas.mts"
import { drawSiteCard } from "./share/draw-site.mts"

const app = fileURLToPath(new URL("..", import.meta.url))
const target = path.resolve(app, process.argv[2] ?? "dist")
/** The languages of the cards, in the order of SITE_CARD_FILES. */
const LOCALES = ["vi-VN", "en-US"] as const

registerFonts()
const logo = await loadImage(await readFile(path.join(app, "public", WIKI_LOGO.large)))
for (const [at, file] of SITE_CARD_FILES.entries()) {
  const card = path.join(target, file)
  await mkdir(path.dirname(card), { recursive: true })
  await writeFile(card, await drawSiteCard(LOCALES[at]!, logo))
}
console.log(`Drew ${SITE_CARD_FILES.length} site cards into ${path.relative(app, target) || "."}.`)
