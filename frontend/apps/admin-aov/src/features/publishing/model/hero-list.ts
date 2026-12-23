import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { changeSetKind } from "@aov/ui/lib/hero-history"
import type { HeroPublishReadiness } from "@/lib/api/publishing-api"
import type { Position, Role } from "@/lib/hero-types"
import type { PublicHero } from "@/lib/public-heroes"
import type { PatchOrder } from "@/lib/patch-order"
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
  /** What a patch still to come does to the hero, such as the one on the test server. */
  coming?: HeroChange
  /** Every version of the hero belongs to such a patch: players cannot pick the hero yet. */
  onlyComing: boolean
}

interface HeroChange {
  kind: string
  summary?: string | null
}

interface HeroListSources {
  heroes: HeroPublishReadiness[]
  overview: Pick<PublicationOverview, "variants">
  locale: string
  /** Roles and lanes, which the publishing list does not carry. */
  published?: readonly PublicHero[]
  changes?: readonly RecordedChangeSet[]
  /** The changes of the patch still to come. */
  comingChanges?: readonly RecordedChangeSet[]
  /** Whether a patch follows the one in play. */
  isLater?: PatchOrder["isLater"]
  /** The drafts kept on this device, as `<hero>:<revision>`. */
  unsaved?: readonly string[]
}

const worked = (row: ReadinessRow) => row.draft ?? row.published

/** What a recorded change comes down to; the hero a patch brings is new, whatever its lines say. */
export const heroChangeKind = (set: RecordedChangeSet) =>
  set.introducesHero ? "RELEASE" : (changeSetKind(set) ?? "OTHER")

/** What a patch did to each hero. A change to the part a hero's forms share counts for every form without its own. */
function changesOf(sets: readonly RecordedChangeSet[], heroes: readonly HeroPublishReadiness[]) {
  const changes = new Map<string, HeroChange>()
  for (const set of sets) changes.set(set.heroId, { kind: heroChangeKind(set), summary: set.summary })
  for (const { id, formIds } of heroes)
    for (const form of formIds ?? []) if (changes.has(id) && !changes.has(form)) changes.set(form, changes.get(id)!)
  return changes
}

/** Every hero an editor opens, by name. A hero that holds forms is opened through its forms, so it has no row. */
export function heroListRows({
  heroes,
  overview,
  locale,
  published = [],
  changes = [],
  comingChanges = [],
  isLater = () => false,
  unsaved = [],
}: HeroListSources): HeroListRow[] {
  const facts = new Map(published.map((hero) => [hero.id, hero]))
  const now = changesOf(changes, heroes)
  const coming = changesOf(comingChanges, heroes)
  const versions = new Map(
    heroes.map((hero) => [hero.id, hero.revisions.filter((version) => version.state !== "DISCARDED")]),
  )
  const kept = new Set(unsaved)
  const rows = new Map<string, HeroListRow>()
  const playable = heroes.filter((hero) => !hero.formIds?.length)
  for (const row of readinessRows(playable, overview, locale)) {
    const before = rows.get(row.heroId)
    const fact = facts.get(row.heroId)
    const own = versions.get(row.heroId) ?? []
    const onlyComing = own.length > 0 && own.every((version) => isLater(version.effectiveFromPatchVariantId))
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
      changed: now.get(row.heroId)?.kind,
      coming: coming.get(row.heroId) ?? (onlyComing ? { kind: "RELEASE" } : undefined),
      onlyComing,
    })
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"))
}

const SCOPES: Record<HeroScope, (row: HeroListRow) => boolean> = {
  all: () => true,
  patch: (row) => !!row.changed,
  coming: (row) => !!row.coming,
  editing: (row) => !!row.draft || row.unsaved,
}
const inScope = (row: HeroListRow, scope: HeroScope) => SCOPES[scope](row)

export const countScopes = (rows: readonly HeroListRow[]) => ({
  patch: rows.filter((row) => inScope(row, "patch")).length,
  coming: rows.filter((row) => inScope(row, "coming")).length,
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

/** The heroes a patch changes, by what it does to them in the order readers look for; the others in one list. */
export function groupHeroRows(rows: readonly HeroListRow[], scope: HeroScope) {
  if (scope !== "coming") return [{ key: "all", label: "", rows }]
  const kindOf = (row: HeroListRow) => row.coming?.kind ?? "OTHER"
  const kinds = [...new Set(rows.map(kindOf))]
  return kinds
    .sort((a, b) => changeKindRank(a) - changeKindRank(b))
    .map((kind) => ({
      key: kind,
      label: kind === "OTHER" ? "Khác" : changeKindLabel(kind, "vi-VN"),
      rows: rows.filter((row) => kindOf(row) === kind),
    }))
}
