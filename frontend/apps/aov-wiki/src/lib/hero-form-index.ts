import { formLaunchKind, groupHeroChanges, type HeroChangeGroup } from "@aov/ui/lib/hero-form-changes"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery, heroReleasesQuery } from "./hero-api"
import { formLabelFromKey, formLabelOf, type FormLabel } from "./hero-form-labels"
import { heroFormPath } from "./hero-forms"
import type { PublishedChange } from "./published-change-subjects"
import { changeSetKind } from "./wiki-change-format"

/** A hero a list names, with its pictures; a form is told by its label under its hero's name. */
export interface HeroLook {
  id: string
  code: string
  name: string
  image?: string
  portrait?: string
  /** The page the entry opens: the hero's, or its form's. */
  path: string
}

/**
 * The heroes of the market as patch lists need them: which hero holds each form, what each form is called beside its
 * hero, and whether a change set that brings a form into the game brings the hero or a new form of it (ADR-024). Names
 * are today's, so a form recorded under an older name ("Flowborn Ad") reads as it does now. A form not yet in the list
 * (one still on the test server) is known by the hero its row names.
 */
export function useHeroForms() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const releases = useQuery(heroReleasesQuery(scope.region))
  const items = catalog.data?.items ?? []
  const heroes = new Map(items.map((hero) => [hero.id, hero]))
  const owners = new Map(items.flatMap((hero) => (hero.forms ?? []).map((form) => [form.id, { hero, form }] as const)))
  const days = new Map((releases.data?.releases ?? []).map((entry) => [entry.heroId, entry.releasedOn]))

  /** The hero that holds a form, by the form's id or by the holder its row names. */
  const holderOf = (row: Pick<PublishedChange, "heroId" | "holderId">) =>
    (row.heroId ? owners.get(row.heroId)?.hero : undefined) ?? (row.holderId ? heroes.get(row.holderId) : undefined)

  /** What a form is called beside its hero; undefined for a hero without forms. */
  const labelOf = (
    row: Pick<PublishedChange, "heroId" | "holderId" | "formKey" | "heroCode">,
  ): FormLabel | undefined => {
    const holder = holderOf(row)
    if (!holder) return undefined
    const forms = holder.forms ?? []
    const form = forms.find((entry) => entry.id === row.heroId)
    if (form) return formLabelOf(holder, form, forms, scope.locale)
    return formLabelFromKey(row.formKey ?? row.heroCode?.replace(`${holder.code}-`, "") ?? "", forms, scope.locale)
  }

  /** How a list names a change set: today's name of its hero, a form named as its hero followed by its label. */
  const nameOf = (row: Pick<PublishedChange, "heroId" | "holderId" | "formKey" | "heroCode">) => {
    const holder = holderOf(row)
    const label = labelOf(row)
    if (holder && label) return `${holder.name} ${label.label}`
    return (row.heroId ? heroes.get(row.heroId)?.name : undefined) ?? row.heroCode ?? ""
  }

  /**
   * The kind a list shows for a change set: its own, except that bringing a form into the game reads as the hero's
   * release for its first form and as a new form for a later one. The shared part of a hero with forms never brings
   * the hero on its own: its forms do.
   */
  const kindOf = (row: PublishedChange & { changes?: { changeKind?: string | null }[] }) => {
    const kind = changeSetKind(row) ?? "UPDATED"
    if (!row.introducesHero && kind !== "RELEASE") return kind
    const holder = holderOf(row)
    if (!holder || !row.heroId) return "RELEASE"
    const siblings = [...(holder.forms ?? []).map((form) => form.id), row.heroId]
    return formLaunchKind(row.heroId, siblings, (id) => days.get(id))
  }

  /** The picture and page of the hero a group stands for; a form's group opens the form that changed first. */
  const lookOf = <R extends PublishedChange>(group: HeroChangeGroup<R>): HeroLook | undefined => {
    const hero = heroes.get(group.heroId)
    if (!hero) return undefined
    const first = group.forms[0]
    const form = first && hero.forms?.find((entry) => entry.id === first.heroId)
    return {
      id: hero.id,
      code: hero.code,
      name: hero.name,
      image: hero.head?.currentVersion?.url ?? hero.portrait?.currentVersion?.url,
      portrait: hero.portrait?.currentVersion?.url,
      path: heroFormPath(hero.code, group.own ? null : form?.formKey, hero.forms),
    }
  }

  /**
   * The pictures of a hero's forms, in the forms' order: only the forms named, when some are, else every form. A hero
   * without forms has none. Lists show these rather than the hero's own picture, which is one form's.
   */
  const formLooks = (heroId: string, only: readonly (string | null | undefined)[] = []) => {
    const named = only.filter((id): id is string => !!id)
    return (heroes.get(heroId)?.forms ?? [])
      .filter((form) => !named.length || named.includes(form.id))
      .map((form) => ({
        id: form.id,
        image: form.head?.currentVersion?.url ?? form.portrait?.currentVersion?.url,
        portrait: form.portrait?.currentVersion?.url,
      }))
  }

  /** A patch's hero change sets gathered by the hero readers know. */
  const group = <R extends PublishedChange>(rows: readonly R[]) =>
    groupHeroChanges(rows, (heroId) => {
      const holder = owners.get(heroId)?.hero
      return holder && { id: holder.id, code: holder.code }
    })

  /** The page of one change set's hero: a form opens its place on its hero's page. */
  const pathOf = (row: Pick<PublishedChange, "heroId" | "holderId" | "formKey" | "heroCode">) => {
    const holder = holderOf(row)
    if (holder) return heroFormPath(holder.code, labelOf(row)?.formKey, holder.forms)
    const hero = row.heroId ? heroes.get(row.heroId) : undefined
    return hero ? `/hero/${hero.code}` : row.heroCode ? `/hero/${row.heroCode}` : null
  }

  return {
    ready: !catalog.isPending,
    heroes,
    holderOf,
    labelOf,
    nameOf,
    kindOf,
    lookOf,
    formLooks,
    group,
    pathOf,
  }
}

export type HeroForms = ReturnType<typeof useHeroForms>
