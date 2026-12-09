import { changeKindRank, countChangeKinds } from "@aov/ui/lib/change-kinds"
import { useQueries } from "@tanstack/react-query"
import { useWikiContext, type WikiPatch } from "../../context/wiki-context"
import { changeSetKind } from "../../lib/wiki-change-format"
import { patchChangesQuery, releaseDateValue, type PatchChangeRow, type PatchRelease } from "../../lib/updates-api"

export interface HeroFace {
  name: string
  /** The round head picture. */
  image?: string
  /** The tall card picture, for scenes that stand heroes up. */
  portrait?: string
}

/** A hero that is a form of another hero names its holder, whose picture stands in when the form has none listed. */
export type HeroRow = PatchChangeRow & { holderId?: string }

/** A hero one update changed, as the head of the list draws it. */
export interface StopHero extends HeroFace {
  key: string
  kind: string
}

/** One update as the head of the list draws it: its day, its heroes ordered by kind, and how many of each kind. */
export interface ShowcaseStop {
  release: PatchRelease
  variant?: WikiPatch
  /** The day the market got it, as written or as a moment; null when it has none. */
  day: string | null
  current: boolean
  /** The season it belongs to, by name. */
  season?: string
  heroes: StopHero[]
  tally: { kind: string; count: number }[]
  /** The number of heroes it changed, pictured or not. */
  total: number
  href: string
  loading: boolean
}

/**
 * The updates a head of the list shows, each with the heroes it changed. It reads the same notes each row of the list
 * reads, so the head costs no request of its own.
 */
export function useShowcaseStops(
  picked: readonly PatchRelease[],
  variants: ReadonlyMap<string, WikiPatch>,
  faces: ReadonlyMap<string, HeroFace>,
): ShowcaseStop[] {
  const scope = useWikiContext()
  const seasons = scope.options?.seasons ?? []
  const changes = useQueries({ queries: picked.map((release) => patchChangesQuery(scope, release, "HERO")) })
  return picked.map((release, index) => {
    const variant = variants.get(release.variantId)
    const rows: HeroRow[] = changes[index]?.data ?? []
    const heroes = rows
      .flatMap((row) => {
        const face = faces.get(row.heroId ?? "") ?? faces.get(row.holderId ?? "")
        const kind = changeSetKind(row) ?? "UPDATED"
        return face ? [{ ...face, key: row.heroId ?? face.name, kind }] : []
      })
      .sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))
    return {
      release,
      variant,
      day: releaseDateValue(variant?.regionalDate, release.effectiveAt),
      current: Boolean(variant?.isCurrent),
      season: seasons.find((season) => season.id === variant?.seasonId)?.displayName,
      heroes,
      tally: countChangeKinds(rows.map((row) => changeSetKind(row) ?? "UPDATED")),
      total: rows.length,
      href: scope.href(`/updates/${release.code}`),
      loading: changes[index]?.isPending ?? true,
    }
  })
}
