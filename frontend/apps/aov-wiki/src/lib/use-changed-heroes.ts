import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { keepFormsTogether } from "@aov/ui/lib/hero-form-changes"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery, type HeroListForm, type HeroListItem } from "./hero-api"
import { useHeroForms } from "./hero-form-index"
import { heroFormPath } from "./hero-forms"
import { parseChangeSummary } from "./wiki-change-format"
import { usePublishedChanges } from "./wiki-patch-changes"

/** A hero the version in force changed; `to` and `hero` are missing while the hero has no published profile yet. */
export interface ChangedHero {
  id: string
  name: string
  kind: string
  /** The sentence of the notes that says what changed. */
  summary: string
  /** How many separate changes the notes list. */
  count: number
  hero?: HeroListItem
  shown?: HeroListItem | HeroListForm
  to?: string
}

/**
 * The heroes the version in force changed, with what the notes say about each, in the order readers look for them.
 * Names and pictures come from the hero list; a change recorded for a form opens that form (ADR-024).
 */
export function useChangedHeroes() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const changes = usePublishedChanges("HERO")
  const index = useHeroForms()
  const published = catalog.data?.items ?? []
  const heroes = new Map(published.map((hero) => [hero.id, hero]))
  const forms = new Map(
    published.flatMap((hero) => (hero.forms ?? []).map((form) => [form.id, { hero, form }] as const)),
  )
  const notes = new Map<string, { summary: string; count: number }>()
  for (const row of changes.patches.flatMap((patch) => patch.rows)) {
    const id = row.heroId ?? row.subject?.id
    if (!id) continue
    const previous = notes.get(id)
    const summary = parseChangeSummary(row.summary).text
    notes.set(id, {
      summary: previous?.summary || summary,
      count: (previous?.count ?? 0) + (row.changes?.length ?? 0),
    })
  }

  const list: ChangedHero[] = []
  for (const subject of changes.subjects.values()) {
    const owner = forms.get(subject.id)
    const hero = heroes.get(subject.id) ?? owner?.hero
    // Each form is a hero of its own here, with its own picture; the part a hero's forms share has none, since the
    // hero's pictures are one form's, and never brings the hero on its own (ADR-024).
    const shared = !owner && !!hero?.forms?.length
    const shown = shared ? undefined : (owner?.form ?? hero)
    const name = (shown ?? hero)?.name ?? subject.name ?? ""
    if (!name) continue
    const kind =
      subject.kind === "RELEASE"
        ? (index.launchOf({ heroId: subject.id, introducesHero: true }) ?? "UPDATED")
        : subject.kind
    list.push({
      id: subject.id,
      name,
      kind,
      summary: notes.get(subject.id)?.summary ?? "",
      count: notes.get(subject.id)?.count ?? 0,
      hero,
      shown,
      to: hero && scope.href(owner ? heroFormPath(hero.code, owner.form.formKey, hero.forms) : `/hero/${hero.code}`),
    })
  }
  list.sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind) || a.name.localeCompare(b.name, scope.locale))
  // A hero's forms stand next to each other, where the first of them stands, in the hero's order (ADR-024).
  const order = (entry: ChangedHero) => {
    const at = entry.hero?.forms?.findIndex((form) => form.id === entry.id) ?? -1
    return at >= 0 ? at : (entry.hero?.forms?.length ?? 0)
  }
  const heroesInOrder = keepFormsTogether(
    list,
    (entry) => (entry.hero?.forms?.length ? entry.hero.id : undefined),
    order,
  )

  return {
    heroes: heroesInOrder,
    // Names and pictures come from the hero list, so the rows wait for it instead of showing raw codes first.
    pending: (changes.pending && !list.length) || catalog.isPending,
    failed: changes.failed,
    retry: changes.retry,
  }
}

/** How many heroes each kind of change touched, in the readers' order. */
export function kindTally(heroes: ChangedHero[]) {
  const tally = new Map<string, number>()
  for (const hero of heroes) tally.set(hero.kind, (tally.get(hero.kind) ?? 0) + 1)
  return new Map([...tally].sort(([a], [b]) => changeKindRank(a) - changeKindRank(b)))
}
