import { keepFormsTogether } from "@aov/ui/lib/hero-form-changes"
import type { HeroDetail, HeroFormDetail, HeroListForm, HeroListItem } from "./hero-api"
import type { HeroRole } from "./hero-classifications"
import { heroRuns, type HeroSort, type OrderedHero } from "./hero-order.ts"
import type { WikiCatalogScope } from "./wiki-catalog"

/**
 * Heroes with forms (ADR-024): Flowborn is one hero whose forms (marksman, mage, …) each have their own roles,
 * skills and stats. The hero page lives at /hero/<hero>; every other form at /hero/<hero>/<form key>, so each form
 * has a static page of its own and a canonical address without a query string.
 */
export function heroFormPath(heroCode: string, formKey?: string | null, forms: readonly { formKey: string }[] = []) {
  const isDefault = !formKey || forms[0]?.formKey === formKey
  return isDefault ? `/hero/${heroCode}` : `/hero/${heroCode}/${formKey}`
}

export type HeroRoute =
  { kind: "hero"; hero: HeroListItem; form?: HeroListForm } | { kind: "redirect"; path: string } | { kind: "missing" }

/** Whether an address names this hero or form: by its code, its id or a code it had before. */
export function namesHero(hero: { id: string; code: string; formerCodes?: readonly string[] }, name?: string) {
  return !!name && (hero.code === name || hero.id === name || !!hero.formerCodes?.includes(name))
}

/** The keys a form had before, read from its former codes: Flowborn's mage form was keyed mid (V111). */
export function formerFormKeys(heroCode: string, form: { formerCodes?: readonly string[] }) {
  const prefix = `${heroCode}-`
  return (form.formerCodes ?? []).filter((code) => code.startsWith(prefix)).map((code) => code.slice(prefix.length))
}

/**
 * What /hero/<param>[/<form key>] shows. A form's own code or id, as old links and rich text still use, leads to
 * its place on the hero page, and so do a code or key the form had before; an unknown form key falls back to the
 * hero's default form.
 */
export function resolveHeroRoute(items: readonly HeroListItem[], param?: string, formKey?: string): HeroRoute {
  if (!param) return { kind: "missing" }
  const hero = items.find((item) => item.code === param || item.id === param)
  if (hero) {
    const forms = hero.forms ?? []
    if (!formKey) return { kind: "hero", hero, form: forms[0] }
    const form = forms.find((candidate) => candidate.formKey === formKey)
    if (form) return { kind: "hero", hero, form }
    const renamed = forms.find((candidate) => formerFormKeys(hero.code, candidate).includes(formKey))
    return { kind: "redirect", path: heroFormPath(hero.code, renamed?.formKey, forms) }
  }
  for (const holder of items)
    for (const form of holder.forms ?? [])
      if (namesHero(form, param))
        return { kind: "redirect", path: heroFormPath(holder.code, form.formKey, holder.forms) }
  return { kind: "missing" }
}

/**
 * The page reads one form as one hero: gameplay, its skills' media and its own revision for history and videos,
 * under the shared name, title and lore of the hero that holds it.
 */
export function heroWithForm(hero: HeroDetail, form?: HeroFormDetail): HeroDetail {
  if (!form) return hero
  const shared = hero.content.profile
  const own = form.content.profile
  return {
    ...form,
    context: hero.context,
    content: {
      ...form.content,
      profile: {
        name: shared?.name ?? own?.name ?? form.code,
        title: shared?.title ?? own?.title,
        summary: own?.summary || shared?.summary,
        lore: shared?.lore || own?.lore,
        roles: own?.roles ?? [],
      },
    },
  }
}

/** The scope of today's data: what the page shows outside the abilities, whichever patch is chosen. */
export function currentScope<T extends WikiCatalogScope>(scope: T): WikiCatalogScope {
  return { region: scope.region, locale: scope.locale, seasonId: "", patchVariantId: "", includeUnscoped: false }
}

/**
 * The hero as read at a past patch: today's profile, stats, artwork and skins with that patch's abilities. Older data
 * of the other parts is often missing or only worded differently, and real changes there are told by the patch notes
 * (ADR-016). A skill picture missing from the past keeps today's.
 */
export function heroAtPatch(current: HeroDetail, past: HeroDetail): HeroDetail {
  const pastForms = new Map(past.forms?.map((form) => [form.formKey, form]))
  return {
    ...current,
    ...skillsOf(current, past),
    context: past.context,
    ...notesOf(past),
    forms: current.forms?.map((form) => {
      const old = pastForms.get(form.formKey)
      return old ? { ...form, ...skillsOf(form, old), ...notesOf(old) } : form
    }),
  }
}

/** What the answer says of its own ability text at the version read: worked back from the notes, or behind them. */
function notesOf(past: Pick<HeroDetail, "laterObservation" | "derivedSkillText" | "skillTextBehind">) {
  const { laterObservation, derivedSkillText, skillTextBehind } = past
  return { laterObservation, derivedSkillText, skillTextBehind }
}

function skillsOf<T extends Pick<HeroDetail, "content" | "skillMedia" | "skillStateMedia">>(current: T, past: T) {
  return {
    skillMedia: { ...current.skillMedia, ...past.skillMedia },
    skillStateMedia: { ...current.skillStateMedia, ...past.skillStateMedia },
    content: { ...current.content, skills: past.content.skills ?? current.content.skills },
  }
}

/** The detail of the form being read, matched by key; the first form when none or an unknown key is asked for. */
export function selectedForm(hero: HeroDetail, formKey?: string | null) {
  const forms = hero.forms ?? []
  return forms.find((form) => form.formKey === formKey) ?? forms[0]
}

/**
 * The switcher names a form by its first role, as the game shows a class icon; two forms sharing that role are told
 * apart by their own names instead.
 */
export function formLabelRole(form: { roles: readonly HeroRole[] }, forms: readonly { roles: readonly HeroRole[] }[]) {
  const role = form.roles[0]
  if (!role) return undefined
  return forms.filter((other) => other.roles[0] === role).length === 1 ? role : undefined
}

/**
 * The heroes of the library: a hero that holds forms stands as each of its forms, side by side, each with its own
 * name, roles, lanes and pictures and opening its place on the hero's page (owner 11/12/2026). Its own pictures are one
 * form's, so it shows none.
 */
export function libraryHeroes(heroes: readonly HeroListItem[]): HeroListItem[] {
  return heroes.flatMap((hero) => {
    const forms = hero.forms ?? []
    if (!forms.length) return [hero]
    return forms.map((form, at): HeroListItem => ({
      unscopedBaseline: form.unscopedBaseline,
      laterObservation: form.laterObservation,
      id: form.id,
      code: form.code,
      revisionId: form.revisionId,
      name: form.name,
      actualLocale: form.actualLocale,
      roles: form.roles,
      positions: form.positions,
      head: form.head,
      portrait: form.portrait,
      difficulty: hero.difficulty,
      holderId: hero.id,
      path: heroFormPath(hero.code, form.formKey, forms),
      formOrder: at,
      formerCodes: form.formerCodes,
    }))
  })
}

/**
 * The hero an address of the Build page names. A build is for one form of a hero with forms (ADR-024), so the code of
 * the hero holding them names its first form.
 */
export function buildHeroOf(heroes: readonly HeroListItem[], name?: string): HeroListItem | undefined {
  const library = libraryHeroes(heroes)
  const holder = heroes.find((hero) => hero.forms?.length && (hero.code === name || hero.id === name))
  return library.find((hero) => (holder ? hero.id === holder.forms![0]!.id : namesHero(hero, name)))
}

/**
 * The codes the skins a hero wears are listed under: its own, and before it, for a form, the one of the hero holding
 * it, whose list has the skins every form shares beside those of each (ADR-024).
 */
export function skinOwnersOf(heroes: readonly HeroListItem[], hero: Pick<HeroListItem, "code" | "holderId">) {
  const holder = hero.holderId && heroes.find((entry) => entry.id === hero.holderId)
  return holder ? [holder.code, hero.code] : [hero.code]
}

/**
 * A list of heroes, some of them forms standing on their own, with each hero's forms next to each other in the game's
 * order, where the first of them stands (owner 11/12/2026).
 */
export function formsTogether<T extends Pick<HeroListItem, "holderId" | "formOrder">>(heroes: readonly T[]): T[] {
  return keepFormsTogether(
    heroes,
    (hero) => hero.holderId,
    (hero) => hero.formOrder ?? 0,
  )
}

/**
 * The orders where each form keeps its own place instead of standing next to the other forms: the ones that rank heroes
 * by strength, and the release order, whose dates must read newest first (Flowborn's mage form came out after its
 * marksman form, owner 14/12/2026).
 */
const OWN_PLACE_SORTS: readonly HeroSort[] = ["tier", "winRate", "release"]

/**
 * The runs of the library, with a hero's forms next to each other inside a run where the first of them stands, except in
 * the orders above.
 */
export function libraryRuns<Hero extends OrderedHero & Pick<HeroListItem, "holderId" | "formOrder">>(
  heroes: readonly Hero[],
  sort: HeroSort,
  options: Parameters<typeof heroRuns>[2],
) {
  const runs = heroRuns(heroes, sort, options)
  if (OWN_PLACE_SORTS.includes(sort)) return runs
  return runs.map((run) => ({ ...run, heroes: formsTogether(run.heroes) }))
}
