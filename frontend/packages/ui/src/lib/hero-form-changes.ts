import { changeKindRank } from "./change-kinds.ts"

/**
 * Heroes with forms (ADR-024) in a patch's notes. A hero such as Flowborn is one hero to readers; each of its forms
 * (marksman, mage, tank…) is a hero of its own in the data, with its own change set per patch, and the hero that holds
 * them may have a change set for its shared part. Lists that name heroes gather those change sets under the one hero
 * readers know, so a hero with forms is named once however many of its forms a patch touched.
 */

/** The fields of a patch's hero change set that tell which hero it is about and whether it holds it as a form. */
export interface HeroChangeSubject {
  heroId?: string | null
  heroCode?: string | null
  holderId?: string | null
  holderCode?: string | null
  formKey?: string | null
}

/** One hero's change sets in a patch, its forms' gathered under it. */
export interface HeroChangeGroup<R> {
  /** The hero readers know: the hero that holds the forms, or the hero the change set is about. */
  heroId: string
  heroCode: string | null
  /** Whether the hero holds forms, so its change sets are told form by form. */
  hasForms: boolean
  /** The change set of the hero itself; for a hero with forms, the one of its shared part. */
  own: R | null
  /** The change sets of its forms, in the order the patch lists them. */
  forms: R[]
}

/** The change sets of a group in reading order: the hero's own (or shared) part first, then its forms. */
export const groupRows = <R>(group: HeroChangeGroup<R>): R[] => (group.own ? [group.own, ...group.forms] : group.forms)

/**
 * Gathers a patch's hero change sets by hero, in the order the patch first names each hero. A change set of a form
 * joins its holder; the holder's own change set, if any, becomes the group's shared part. A row without a hero is left
 * out. `holderOf` names the holder of a hero when the rows do not carry it.
 */
export function groupHeroChanges<R extends HeroChangeSubject>(
  rows: readonly R[],
  holderOf?: (heroId: string) => { id: string; code?: string | null } | undefined,
): HeroChangeGroup<R>[] {
  const groups = new Map<string, HeroChangeGroup<R>>()
  const holders = new Set(rows.flatMap((row) => (row.holderId ? [row.holderId] : [])))
  for (const row of rows) {
    if (!row.heroId) continue
    const holder = row.holderId
      ? { id: row.holderId, code: row.holderCode ?? null }
      : (holderOf?.(row.heroId) ?? undefined)
    const heroId = holder?.id ?? row.heroId
    let group = groups.get(heroId)
    if (!group) {
      group = {
        heroId,
        heroCode: holder ? (holder.code ?? null) : (row.heroCode ?? null),
        hasForms: !!holder || holders.has(heroId),
        own: null,
        forms: [],
      }
      groups.set(heroId, group)
    }
    if (holder) {
      group.hasForms = true
      group.forms.push(row)
    } else if (!group.own) {
      group.own = row
      group.heroCode ??= row.heroCode ?? null
      group.hasForms ||= holders.has(heroId)
    }
  }
  return [...groups.values()]
}

/** How a change set that brings a hero or a form into the game reads. */
export type LaunchKind = "RELEASE" | "NEW_FORM"

/**
 * Whether a form's arrival brings the hero itself or a new form of a hero readers already have. The hero comes out with
 * its first form; a form is new when another form of the same hero came out before it, or came out at all while this
 * one has no day yet (a form still on the test server). With no day for any form, every form reads as the hero's
 * release.
 */
export function formLaunchKind(
  formId: string,
  siblings: readonly string[],
  releasedOn: (heroId: string) => string | null | undefined,
): LaunchKind {
  const own = releasedOn(formId) ?? null
  const earlier = siblings.some((sibling) => {
    if (sibling === formId) return false
    const day = releasedOn(sibling)
    return !!day && (own === null || day < own)
  })
  return earlier ? "NEW_FORM" : "RELEASE"
}

/**
 * The kinds a hero's change sets show, each once, in reading order. A hero changed the same way in every form shows one
 * kind; a hero whose forms went different ways shows each way, so it can stand under every kind a list sorts by.
 */
export function groupKinds(kinds: readonly (string | null | undefined)[]): string[] {
  const unique = [...new Set(kinds.map((kind) => kind ?? "UPDATED"))]
  return unique.sort((a, b) => changeKindRank(a) - changeKindRank(b))
}
