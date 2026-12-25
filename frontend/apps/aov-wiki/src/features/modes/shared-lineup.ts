import { localeText } from "@aov/ui/lib/locale-text"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { modeMeta, SITE_NAME, type PageMeta } from "../../lib/seo/page-meta.ts"
import { cardLocale, SHARE_CARD } from "../../lib/share-cards.ts"
import { decodeLineup, encodeLineup, traitCounts, type GuideContent } from "./auto-chess-model.ts"

/**
 * A lineup of the auto-chess mode as the preview of its link tells it (ADR-067). The builder keeps the lineup in its
 * address, like the Build page keeps a build, so the share service writes it into the page's head and draws it as the
 * preview's picture; the app writes the same head, so its share panel shows that preview.
 */
export interface SharedLineup {
  mode: { code: string; name: string }
  /** The lineup as its address keeps it, with only the units and emblems the guide knows. */
  query: string
  units: { code: string; name: string; cost: number; carry: boolean; portrait?: string }[]
  /** The factions and classes the lineup counts, those that reach a tier first. */
  traits: { code: string; name: string; count: number; reached: boolean; icon?: string }[]
}

/** A published guide as the public API answers it, with only what a shared lineup reads. */
export interface SharedGuide {
  modeCode: string
  modeName: string
  content: Pick<GuideContent, "units" | "traits">
  images: Record<string, { url: string } | undefined>
}

/** Where the picture of a lineup is drawn: `/share/lineup/vi/co-lien-quan.jpg?u=…`. */
export const SHARED_LINEUP_PATH = "/share/lineup"
/** The guide's tab that builds a lineup; its address keeps the lineup. */
export const BUILDER_TAB = "builder"

export function readSharedLineup(search: string, guide: SharedGuide): SharedLineup {
  const { units, emblems } = decodeLineup(search, guide.content)
  const known = new Map(guide.content.units.map((unit) => [unit.code, unit]))
  const image = (id: string | null | undefined) => (id ? guide.images[id]?.url : undefined)
  return {
    mode: { code: guide.modeCode, name: guide.modeName },
    query: encodeLineup(units, emblems),
    units: units.map(({ unitCode, carry }) => {
      const unit = known.get(unitCode)!
      return { code: unit.code, name: unit.name, cost: unit.cost, carry, portrait: image(unit.portraitAssetId) }
    }),
    traits: traitCounts(
      guide.content,
      units.map((unit) => unit.unitCode),
      emblems,
    ).map(({ trait, count, reachedTier }) => ({
      code: trait.code,
      name: trait.name,
      count,
      reached: reachedTier >= 0,
      icon: image(trait.iconAssetId),
    })),
  }
}

export function sharedLineupPicture(lineup: SharedLineup, prefix: string) {
  return `${SHARED_LINEUP_PATH}/${prefix}/${encodeURIComponent(lineup.mode.code)}.jpg?${lineup.query}`
}

/**
 * How a link to a lineup is described: its picture shows the units and the factions they make, its text names them.
 * The path keeps the lineup, as a build's does: Facebook reads the preview again from `og:url`.
 */
export function sharedLineupMeta(lineup: SharedLineup, locale: string): PageMeta {
  const text = localeText(locale)
  const page = modeMeta({ code: lineup.mode.code, name: lineup.mode.name, hasGuide: true }, locale)
  const heading = text(`Đội hình ${lineup.mode.name}`, `${lineup.mode.name} lineup`)
  const units = lineup.units.map((unit) => (unit.carry ? `${unit.name} (${text("chủ lực", "carry")})` : unit.name))
  const traits = lineup.traits.filter((trait) => trait.reached).map((trait) => `${trait.name} ${trait.count}`)
  return {
    ...page,
    heading,
    title: `${heading} | ${SITE_NAME}`,
    description: [
      `${text("Quân cờ", "Units")}: ${units.join(", ")}.`,
      traits.length ? `${text("Phe & Nghề", "Factions & Classes")}: ${traits.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    path: `/modes/${encodeURIComponent(lineup.mode.code)}/${BUILDER_TAB}?${lineup.query}`,
    image: { url: sharedLineupPicture(lineup, wikiPrefix(cardLocale(locale))), ...SHARE_CARD, alt: heading },
    noindex: true,
  }
}
