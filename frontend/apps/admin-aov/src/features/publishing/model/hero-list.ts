import { changeSetKind } from "@aov/ui/lib/hero-history"
import type { HeroPublishReadiness } from "@/lib/api/publishing-api"
import type { Position, Role } from "@/lib/hero-types"
import type { PublicHero } from "@/lib/public-heroes"
import { matchesQuery } from "@/lib/text"
import type { PublicationOverview } from "../api/publication-overview"
import type { RecordedChangeSet } from "../components/patch-changes/patch-change-lines"
import type { HeroScope } from "./hero-location"
import { readinessRows, type ReadinessRow } from "./publish-readiness"

export interface HeroListRow {
  id: string
  code: string
  name: string
  headUrl: string | null
  roles: readonly Role[]
  positions: readonly Position[]
  published: boolean
  /** The draft on the server, with how much still keeps it from being published. */
  draft?: { missing: number }
  /** Edited on this device and not sent yet. */
  unsaved: boolean
  /** What the patch in play did to the hero. */
  changed?: string
}

interface HeroListSources {
  heroes: HeroPublishReadiness[]
  overview: Pick<PublicationOverview, "variants">
  locale: string
  /** Roles and lanes, which the publishing list does not carry. */
  published?: readonly PublicHero[]
  changes?: readonly RecordedChangeSet[]
  /** The drafts kept on this device, as `<hero>:<revision>`. */
  unsaved?: readonly string[]
}

const worked = (row: ReadinessRow) => row.draft ?? row.published

/** Every hero an editor opens, by name. A hero that holds forms is opened through its forms, so it has no row. */
export function heroListRows({
  heroes,
  overview,
  locale,
  published = [],
  changes = [],
  unsaved = [],
}: HeroListSources): HeroListRow[] {
  const facts = new Map(published.map((hero) => [hero.id, hero]))
  const kinds = new Map<string, string>()
  for (const change of changes) kinds.set(change.heroId, changeSetKind(change) ?? "OTHER")
  for (const { id, formIds } of heroes)
    for (const form of formIds ?? []) if (kinds.has(id) && !kinds.has(form)) kinds.set(form, kinds.get(id)!)
  const kept = new Set(unsaved)
  const rows = new Map<string, HeroListRow>()
  const playable = heroes.filter((hero) => !hero.formIds?.length)
  for (const row of readinessRows(playable, overview, locale)) {
    const before = rows.get(row.heroId)
    const fact = facts.get(row.heroId)
    rows.set(row.heroId, {
      id: row.heroId,
      code: row.code,
      name: row.name,
      headUrl: row.headUrl,
      roles: fact?.roles ?? [],
      positions: fact?.positions ?? [],
      published: !!before?.published || !!row.published,
      draft: before?.draft ?? (row.draft && { missing: row.blockers.length }),
      unsaved: !!before?.unsaved || kept.has(`${row.heroId}:${worked(row)?.id}`),
      changed: kinds.get(row.heroId),
    })
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"))
}

const inScope = (row: HeroListRow, scope: HeroScope) =>
  scope === "all" || (scope === "patch" ? !!row.changed : !!row.draft || row.unsaved)

export const countScopes = (rows: readonly HeroListRow[]) => ({
  patch: rows.filter((row) => inScope(row, "patch")).length,
  editing: rows.filter((row) => inScope(row, "editing")).length,
})

interface HeroListFilter {
  scope: HeroScope
  roles: readonly Role[]
  positions: readonly Position[]
  /** The heroes with a warning left from their import, once asked for. */
  warned?: ReadonlySet<string>
}

export function filterHeroRows(rows: readonly HeroListRow[], filter: HeroListFilter, query: string) {
  const { scope, roles, positions, warned } = filter
  return rows.filter(
    (row) =>
      inScope(row, scope) &&
      (!roles.length || row.roles.some((role) => roles.includes(role))) &&
      (!positions.length || row.positions.some((position) => positions.includes(position))) &&
      (!warned || warned.has(row.id)) &&
      matchesQuery(query, row.name, row.code),
  )
}
