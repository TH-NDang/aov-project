import { useMemo, type CSSProperties } from "react"
import { arcanaSectorCenter, arcanaSlotPlace } from "@aov/ui/lib/arcana-wheel"
import { useWikiContext } from "../../context/wiki-context"
import { ARCANA_PAGE_SLOTS, addArcana, fillArcana, type ArcanaPiece } from "@aov/ui/lib/arcana-page"
import { arcanaPageTotals, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { byColor, colorsOf, statsOf, type PageArcana } from "./build/arcana-page-model"
import {
  ARCANA_COLORS,
  ARCANA_FAMILIES,
  arcanaRows,
  type ArcanaColor,
  type ArcanaFamily,
  type WarehouseArcana,
} from "./use-item-catalog"
import { useShowcaseTurn } from "../../lib/use-showcase-turn"
import { pageArcanaOf } from "./build/build-arcana"
import { CatalogShowcase, type ShowcaseIntro } from "../../components/catalog-showcase"
import { warehouseImage, type PublishedWarehouseRecord } from "../../lib/warehouse-types"
import "./warehouse-showcase-arcana.css"

/** One line of the page on show: its gem for the light behind it, and the picture in each of its ten slots. */
interface SceneLine {
  color: ArcanaColor
  glow: string | null
  slots: (string | null)[]
}

interface ArcanaScene {
  key: string
  /** The family the sample page serves. */
  family: ArcanaFamily
  lines: SceneLine[]
  totals: ArcanaStat[]
  /** The page's level, as the core of the game's wheel shows it: the tiers of its pieces added up, 90 for a full tier III page. */
  level: number
}

/**
 * The arcana's head: an arcana page set out on a stand, three lines of ten slots filled with the game's gems. It shows a
 * sample page for each stat family in turn.
 */
export function ArcanaShowcase({ intro, entries }: { intro: ShowcaseIntro; entries: PublishedWarehouseRecord[] }) {
  const { locale } = useWikiContext()
  const { tier, pool, arcana } = useMemo(() => pageArcanaOf(entries), [entries])
  const samples = useMemo(() => samplePages(pool, arcana, tier, locale), [pool, arcana, tier, locale])
  const { scene, leaving } = useShowcaseTurn(samples, picturesOfScene)
  return <CatalogShowcase {...intro} scene={scene && <ArcanaScene scene={scene} leaving={leaving} />} />
}

function picturesOfScene(scene: ArcanaScene) {
  return [...new Set(scene.lines.flatMap((line) => line.slots.filter((url): url is string => !!url)))]
}

/** The three spokes between the thirds, turned from pointing down: towards the lower left, the top and the lower right. */
const SPOKES = [0, 120, 240]

function ArcanaScene({ scene, leaving }: { scene: ArcanaScene; leaving: boolean }) {
  return (
    <div key={scene.key} className="wiki-arcana-scene" data-leaving={leaving || undefined}>
      <div className="wiki-arcana-scene-wheel">
        <span className="wiki-arcana-scene-rim" />
        {SPOKES.map((angle) => (
          <span key={angle} className="wiki-arcana-scene-spoke" style={{ "--spoke": `${angle}deg` } as CSSProperties} />
        ))}
        {scene.lines.map((line, row) => {
          // Each third's light shines from its middle, between its two rings.
          const center = arcanaSectorCenter(line.color)
          return (
            line.glow && (
              <img
                key={`glow-${line.color}`}
                className="wiki-arcana-scene-glow"
                src={line.glow}
                alt=""
                decoding="async"
                style={
                  { "--piece-x": `${center.x}%`, "--piece-y": `${center.y}%`, "--piece-order": row } as CSSProperties
                }
              />
            )
          )
        })}
        <span className="wiki-arcana-scene-core">{scene.level}</span>
        {scene.lines.flatMap((line, row) =>
          line.slots.map((url, index) => {
            const place = arcanaSlotPlace(line.color, index)
            const style = {
              "--piece-x": `${place.x}%`,
              "--piece-y": `${place.y}%`,
              "--piece-order": row * ARCANA_PAGE_SLOTS + index,
            } as CSSProperties
            return url ? (
              <img
                key={`${line.color}-${index}`}
                className="wiki-arcana-scene-gem"
                src={url}
                alt=""
                decoding="async"
                style={style}
              />
            ) : (
              <span key={`${line.color}-${index}`} className="wiki-arcana-scene-slot" style={style} />
            )
          }),
        )}
      </div>
    </div>
  )
}

/** A page drawn as the scene shows it: each color's pieces in place, the free slots left empty. */
function sceneOf(
  key: string,
  family: ArcanaFamily,
  page: ArcanaPiece[],
  pool: WarehouseArcana[],
  arcana: PageArcana[],
): ArcanaScene {
  const ordered = byColor(page, arcana)
  const lines = ARCANA_COLORS.map((color) => {
    const pictures = ordered.flatMap((piece) => {
      const entry = pool.find((candidate) => candidate.code === piece.id)
      return entry?.content.color === color
        ? Array.from({ length: piece.count }, () => warehouseImage(entry) ?? null)
        : []
    })
    const gem = pool.find((entry) => entry.content.color === color)
    return {
      color,
      glow: pictures[0] ?? (gem ? (warehouseImage(gem) ?? null) : null),
      slots: Array.from({ length: ARCANA_PAGE_SLOTS }, (_, index) => pictures[index] ?? null),
    }
  })
  const level = page.reduce(
    (total, piece) => total + piece.count * (pool.find((entry) => entry.code === piece.id)?.content.tier ?? 0),
    0,
  )
  return { key, family, lines, totals: arcanaPageTotals(page, statsOf(arcana)), level }
}

/**
 * One full sample page per stat family: in each color the family's first two arcana, seven and three pieces, or ten of
 * the only one; a color without the family takes its first arcana. Left out unless every piece has a picture.
 */
function samplePages(pool: WarehouseArcana[], arcana: PageArcana[], tier: number, locale: string) {
  const rows = arcanaRows(pool, { color: "", tier: String(tier), stats: [] }, locale)
  const colorOf = colorsOf(arcana)
  return ARCANA_FAMILIES.flatMap((family) => {
    let page: ArcanaPiece[] = []
    for (const color of ARCANA_COLORS) {
      const inColor = rows.filter(({ entry }) => entry.content.color === color)
      const own = inColor.filter((row) => row.family === family)
      const picks = (own.length ? own : inColor).map(({ entry }) => entry)
      if (picks.length > 1 && own.length > 1)
        page = addArcana(addArcana(page, colorOf, picks[0].code, 7), colorOf, picks[1].code, 3)
      else if (picks[0]) page = fillArcana(page, colorOf, picks[0].code)
    }
    const scene = sceneOf(family, family, page, pool, arcana)
    return scene.lines.every((line) => line.slots.every(Boolean)) ? [scene] : []
  })
}
