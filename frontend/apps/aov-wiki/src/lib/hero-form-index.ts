import { formLaunchKind, keepFormsTogether, type LaunchKind } from "@aov/ui/lib/hero-form-changes"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery, heroReleasesQuery } from "./hero-api"
import { formLabelFromKey, formLabelOf, type FormLabel } from "./hero-form-labels"
import { heroFormPath } from "./hero-forms"
import type { PublishedChange } from "./published-change-subjects"
import { changeSetKind } from "./wiki-change-format"

type RowSubject = Pick<PublishedChange, "heroId" | "holderId" | "formKey" | "heroCode">
type KindRow = PublishedChange & { changes?: { changeKind?: string | null }[] }

/** A form of a hero as a switch lists it: its label and own picture, and the page it opens. */
export interface FormSwitchEntry extends FormLabel {
  id: string
  /** The form's place on its hero's page. */
  path: string
}

/**
 * The heroes of the market as patch lists need them (ADR-024). Each form of a hero such as Flowborn stands on its own
 * in a list, under its full name and with its own picture; the hero that holds the forms has no picture of its own
 * there and never comes out on its own. Names are today's, so a form recorded under an older name ("Flowborn Ad")
 * reads as it does now. A form not yet in the list (one still on the test server) is known by the hero its row names.
 */
export function useHeroForms() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const releases = useQuery(heroReleasesQuery(scope.region))
  const items = catalog.data?.items ?? []
  const heroes = new Map(items.map((hero) => [hero.id, hero]))
  const owners = new Map(items.flatMap((hero) => (hero.forms ?? []).map((form) => [form.id, { hero, form }] as const)))
  const days = new Map((releases.data?.releases ?? []).map((entry) => [entry.heroId, entry.releasedOn]))

  /** Whether a hero holds forms, so a change set of its own is about the part its forms share. */
  const isHolder = (heroId: string | null | undefined) => !!heroId && !!heroes.get(heroId)?.forms?.length

  /** The hero that holds a form, by the form's id or by the holder its row names. */
  const holderOf = (row: Pick<PublishedChange, "heroId" | "holderId">) =>
    (row.heroId ? owners.get(row.heroId)?.hero : undefined) ?? (row.holderId ? heroes.get(row.holderId) : undefined)

  /** What a form is called beside its hero; undefined for a hero without forms. */
  const labelOf = (row: RowSubject): FormLabel | undefined => {
    const holder = holderOf(row)
    if (!holder) return undefined
    const forms = holder.forms ?? []
    const form = forms.find((entry) => entry.id === row.heroId)
    if (form) return formLabelOf(holder, form, forms, scope.locale)
    return formLabelFromKey(row.formKey ?? row.heroCode?.replace(`${holder.code}-`, "") ?? "", forms, scope.locale)
  }

  /** How a list names a change set's hero: today's name, a form's being its hero's followed by its label. */
  const nameOf = (row: RowSubject) => {
    const holder = holderOf(row)
    const label = labelOf(row)
    if (holder && label) return `${holder.name} ${label.label}`
    return (row.heroId ? heroes.get(row.heroId)?.name : undefined) ?? row.heroCode ?? ""
  }

  /**
   * Whether a change set brings its hero into the game, and how: a hero's first form is the hero's release, a later
   * form is a new form. The part a hero's forms share never brings the hero on its own: its forms do.
   */
  const launchOf = (row: KindRow): LaunchKind | null => {
    if (!row.introducesHero && changeSetKind(row) !== "RELEASE") return null
    if (isHolder(row.heroId)) return null
    const holder = holderOf(row)
    if (!holder || !row.heroId) return "RELEASE"
    const siblings = [...(holder.forms ?? []).map((form) => form.id), row.heroId]
    return formLaunchKind(row.heroId, siblings, (id) => days.get(id))
  }

  /** The one kind a list shows for a change set: its launch when it brings a hero or a form, else its own. */
  const kindOf = (row: KindRow) => {
    const kind = changeSetKind(row) ?? "UPDATED"
    return launchOf(row) ?? (kind === "RELEASE" ? "UPDATED" : kind)
  }

  /**
   * The forms of a change set's hero, for a switch between them: every form of the hero holding the row's form, or of
   * the hero whose shared part the row is. Empty for a hero without forms.
   */
  const formsOf = (row: Pick<PublishedChange, "heroId" | "holderId">): FormSwitchEntry[] => {
    const holder = holderOf(row) ?? (isHolder(row.heroId) ? heroes.get(row.heroId!) : undefined)
    const forms = holder?.forms ?? []
    return holder
      ? forms.map((form) => ({
          ...formLabelOf(holder, form, forms, scope.locale),
          id: form.id,
          path: heroFormPath(holder.code, form.formKey, forms),
        }))
      : []
  }

  /** The hero that holds a change set's form, or whose shared part it is; undefined for a hero without forms. */
  const holderIdOf = (row: Pick<PublishedChange, "heroId" | "holderId">) =>
    holderOf(row)?.id ?? (isHolder(row.heroId) ? row.heroId : undefined)

  /** Where a change set stands among its hero's: its form's order, the shared part after every form. */
  const formOrderOf = (row: Pick<PublishedChange, "heroId" | "holderId">) => {
    const holder = holderOf(row) ?? (isHolder(row.heroId) ? heroes.get(row.heroId!) : undefined)
    const forms = holder?.forms ?? []
    const at = forms.findIndex((form) => form.id === row.heroId)
    return at >= 0 ? at : forms.length
  }

  /** A list of change sets with the forms of each hero next to each other, in the hero's order (ADR-024). */
  const together = <R extends Pick<PublishedChange, "heroId" | "holderId">>(rows: readonly R[]) =>
    keepFormsTogether(rows, holderIdOf, formOrderOf)

  /** The page of one change set's hero: a form opens its place on its hero's page. */
  const pathOf = (row: RowSubject) => {
    const holder = holderOf(row)
    if (holder) return heroFormPath(holder.code, labelOf(row)?.formKey, holder.forms)
    const hero = row.heroId ? heroes.get(row.heroId) : undefined
    return hero ? `/hero/${hero.code}` : row.heroCode ? `/hero/${row.heroCode}` : null
  }

  return {
    ready: !catalog.isPending,
    heroes,
    isHolder,
    holderOf,
    holderIdOf,
    formOrderOf,
    labelOf,
    nameOf,
    launchOf,
    kindOf,
    formsOf,
    pathOf,
    together,
  }
}

export type HeroForms = ReturnType<typeof useHeroForms>
