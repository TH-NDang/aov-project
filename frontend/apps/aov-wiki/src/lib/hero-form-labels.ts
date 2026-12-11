import type { HeroListForm, HeroListItem } from "./hero-api.ts"
import { HERO_ROLES, localizedHeroOptions, type HeroRole } from "./hero-classifications.ts"
import { formLabelRole } from "./hero-forms.ts"

/** A form as lists name it beside its hero: the class the game shows on its switch, or its own name. */
export interface FormLabel {
  /** The class label (Marksman, Mage…); the form's own name without the hero's when two forms share a class. */
  label: string
  /** The class whose icon marks the form, when the label is that class. */
  role?: HeroRole
  formKey: string
  /** The form's own head picture, which marks it in the game rather than its class icon. */
  image?: string
}

/**
 * The words that tell a form from its hero: its class when no other form of the hero has the same one, else its own
 * name with the hero's taken off the front, else its key.
 */
export function formLabelOf(
  hero: Pick<HeroListItem, "name">,
  form: Pick<HeroListForm, "name" | "roles" | "formKey" | "head" | "portrait">,
  forms: readonly Pick<HeroListForm, "roles">[],
  locale: string,
): FormLabel {
  const role = formLabelRole(form, forms)
  const option = role ? localizedHeroOptions(HERO_ROLES, locale).find((entry) => entry.value === role) : undefined
  const image = form.head?.currentVersion?.url ?? form.portrait?.currentVersion?.url
  const picture = image ? { image } : {}
  if (option) return { label: option.label, role, formKey: form.formKey, ...picture }
  const own = form.name.startsWith(`${hero.name} `) ? form.name.slice(hero.name.length + 1) : form.name
  return { label: own || form.formKey, formKey: form.formKey, ...picture }
}

/** The class a form's key is written after, for a form not yet published (one on the test server). */
const KEY_ROLES: Record<string, HeroRole> = {
  ad: "MARKSMAN",
  adc: "MARKSMAN",
  marksman: "MARKSMAN",
  mid: "MAGE",
  ap: "MAGE",
  mage: "MAGE",
  tank: "TANK",
  warrior: "WARRIOR",
  fighter: "WARRIOR",
  assassin: "ASSASSIN",
  support: "SUPPORT",
  sp: "SUPPORT",
}

/**
 * The label of a form the hero list does not hold yet, from its key: the class the key names, when no published form
 * of the hero already has that class, else the key itself.
 */
export function formLabelFromKey(
  formKey: string,
  forms: readonly Pick<HeroListForm, "roles">[],
  locale: string,
): FormLabel {
  const role = KEY_ROLES[formKey.toLowerCase()]
  const taken = role && forms.some((form) => form.roles[0] === role)
  const option = role && !taken ? localizedHeroOptions(HERO_ROLES, locale).find((entry) => entry.value === role) : null
  return option ? { label: option.label, role, formKey } : { label: formKey, formKey }
}
