/**
 * The silhouettes of gameplay concepts (gameplayIcons of @aov/ui) for a drawn picture, read from the same file as the
 * page's, so a stat looks alike on both.
 */
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { Path2D, type SKRSContext2D } from "@napi-rs/canvas"
import type { GameplayIconName } from "@aov/ui/components/gameplay-icons"

interface Glyph {
  /** The side of the square its path is drawn in. */
  side: number
  path: Path2D
  rule: "evenodd" | "nonzero"
}

const glyphs = new Map<string, Glyph>()
const artwork = readFileSync(fileURLToPath(import.meta.resolve("@aov/ui/assets/gameplay-art.svg")), "utf8")
for (const [, id, side, inside] of artwork.matchAll(
  /<symbol id="([^"]+)" viewBox="0 0 (\d+) \d+"[^>]*>(.*?)<\/symbol>/gs,
)) {
  const path = inside!.match(/\bd="([^"]+)"/)?.[1]
  if (path)
    glyphs.set(id!, {
      side: Number(side),
      path: new Path2D(path),
      rule: inside!.includes('fill-rule="evenodd"') ? "evenodd" : "nonzero",
    })
}

/** The names of the file are the icons' own, in the case of an id: `critDamage` is `crit-damage`. */
const idOf = (name: GameplayIconName) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** Draws the silhouette in the context's fill color. */
export function drawGameplayIcon(context: SKRSContext2D, name: GameplayIconName, x: number, y: number, size: number) {
  const glyph = glyphs.get(idOf(name))
  if (!glyph) throw new Error(`No silhouette named ${name}.`)
  context.save()
  context.translate(x, y)
  context.scale(size / glyph.side, size / glyph.side)
  context.fill(glyph.path, glyph.rule)
  context.restore()
}
