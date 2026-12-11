import { changeKindRank } from "@aov/ui/lib/change-kinds"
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
  /**
   * For a card that stands for several forms of a hero (ADR-024), those forms in the hero's order: each is drawn in its
   * own picture, since the hero's own picture is one form's.
   */
  forms?: HeroListForm[]
  to?: string
}

/**
 * The heroes the version in force changed, with what the notes say about each, in the order readers look for them.
 * Names and pictures come from the hero list; a change recorded for a form opens that form (ADR-024).
 */
export function useChangedHeroes() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const index = useHeroForms()
  const changes = usePublishedChanges("HERO")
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
  // A hero with forms is one card for each way its forms changed; a way only one form took shows that form (ADR-024).
  const byHero = new Map<string, ChangedHero>()
  for (const subject of changes.subjects.values()) {
    const owner = forms.get(subject.id)
    const hero = heroes.get(subject.id) ?? owner?.hero
    const kind =
      owner && subject.kind === "RELEASE" ? index.kindOf({ heroId: subject.id, introducesHero: true }) : subject.kind
    const shown = owner?.form ?? hero
    const name = owner ? index.nameOf({ heroId: subject.id }) : (shown?.name ?? subject.name ?? "")
    if (!name) continue
    const entry: ChangedHero = {
      id: subject.id,
      name,
      kind,
      summary: notes.get(subject.id)?.summary ?? "",
      count: notes.get(subject.id)?.count ?? 0,
      hero,
      shown,
      forms: owner ? [owner.form] : undefined,
      to: hero && scope.href(owner ? heroFormPath(hero.code, owner.form.formKey, hero.forms) : `/hero/${hero.code}`),
    }
    const together = owner && byHero.get(`${owner.hero.id}:${kind}`)
    if (together && owner) {
      Object.assign(together, {
        id: `${owner.hero.id}:${kind}`,
        name: owner.hero.name,
        summary: together.summary || entry.summary,
        count: together.count + entry.count,
        shown: owner.hero,
        forms: (owner.hero.forms ?? []).filter(
          (form) => form.id === owner.form.id || together.forms?.some((each) => each.id === form.id),
        ),
        to: scope.href(`/hero/${owner.hero.code}`),
      })
      continue
    }
    if (owner) byHero.set(`${owner.hero.id}:${kind}`, entry)
    list.push(entry)
  }
  list.sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind) || a.name.localeCompare(b.name, scope.locale))

  return {
    heroes: list,
    // Names and pictures come from the hero list, so the rows wait for it instead of showing raw codes first.
    pending: (changes.pending && !list.length) || catalog.isPending,
    failed: changes.failed,
    retry: changes.retry,
  }
}

/** The pictures a changed hero's card draws: its own, or each of the forms it stands for, side by side. */
export function changedHeroPictures(hero: ChangedHero, kind: "head" | "portrait") {
  const own = (entry: HeroListItem | HeroListForm | undefined) =>
    kind === "portrait"
      ? (entry?.portrait?.currentVersion?.url ?? entry?.head?.currentVersion?.url)
      : (entry?.head?.currentVersion?.url ?? entry?.portrait?.currentVersion?.url)
  return hero.forms && hero.forms.length > 1 ? hero.forms.map(own) : [own(hero.shown)]
}

/** How many heroes each kind of change touched, in the readers' order. */
export function kindTally(heroes: ChangedHero[]) {
  const tally = new Map<string, number>()
  for (const hero of heroes) tally.set(hero.kind, (tally.get(hero.kind) ?? 0) + 1)
  return new Map([...tally].sort(([a], [b]) => changeKindRank(a) - changeKindRank(b)))
}
