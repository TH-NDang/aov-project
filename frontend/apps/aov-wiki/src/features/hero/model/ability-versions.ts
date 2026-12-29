import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import { skillTextLines, type SkillTextLine } from "@aov/ui/lib/skill-text"
import { formCondition, formKeyOf, heroForms, type KitEntry } from "@aov/ui/lib/skill-variants"
import type { PublicSkill } from "../../../lib/hero-api"
import { localizedFormName, localizedStateName } from "../../../lib/hero-skill-labels.ts"
import { plainLine, splitByStates } from "./ability-states.ts"

export type SkillState = NonNullable<PublicSkill["stateIcons"]>[number]

/** One way an ability reads: a form, an enhanced version or a further cast with a record of its own, or a state. */
export interface AbilityVersion {
  key: string
  skill: PublicSkill
  /** The state, when the version is the ability in one of its states and not a record of its own. */
  state: SkillState | null
  /** What the version is called, in the reader's language. */
  label: string
  /** The version's own name, when the versions of the ability do not share one. */
  name: string | null
  /** Why the ability turns into this version, as an editor wrote it. */
  when: string | null
  lines: SkillTextLine[] | null
  /** The text as written, when it lays itself out in blocks. */
  raw: string | null
  /** The words are those of the first version, so only what else is shown of it differs. */
  echo: boolean
}

export interface AbilityVersions {
  /** What holds for every version, when each has words of its own besides. */
  intro: SkillTextLine[] | null
  versions: AbilityVersion[]
  /** Whether the ability keeps one name through its versions. */
  oneName: boolean
  /** Whether one text stands for all versions, so it is written once. */
  oneText: boolean
}

const trimmed = (value: string | null | undefined) => value?.trim() ?? ""
const alike = (skills: readonly PublicSkill[], read: (skill: PublicSkill) => string) =>
  skills.every((skill) => read(skill) === read(skills[0]!))
const lower = (value: string) => value.toLocaleLowerCase("vi").trim()

/** Lines taken out of a longer text, weighed again as a text of their own: what it does first, then its conditions. */
export const reweigh = (lines: readonly SkillTextLine[]): SkillTextLine[] =>
  skillTextLines(lines.map((line) => (line.lead ? `${line.lead}: ${line.text}` : line.text)).join("\n")) ?? [...lines]

/** A line of a list on its own: it ends as a sentence, not on the mark that led to the next one. */
const closed = (line: SkillTextLine): SkillTextLine => ({
  ...line,
  text: line.text.replace(/\s*[;,]\s*((?:<\/[^>]+>)*)$/, ".$1"),
})

/** The names a text may call a version by: as recorded and as the reader's language has it. */
const namesOf = (skill: PublicSkill, locale: string) => {
  const name = trimmed(skill.formKey)
  return name ? [lower(name), lower(localizedFormName(name, locale))] : []
}

// vi-only: a word matched in the game's text, never shown.
const ABILITY_WORD = /^chiêu\s+/
// vi-only: the name of a first version that has none, looked up in the reader's language before it is shown.
const PLAIN_VERSION = "Thường"

/** An ability's text without its version's name at its head, which its heading says already. */
function textUnderName(skill: PublicSkill, locale: string) {
  const text = skill.description ?? ""
  const names = namesOf(skill, locale)
  const lead = names.length ? /^(?:\s|<[^>]*>)*([^:：<]{1,40})[:：]\s*(<\/[^>]*>)?/.exec(text) : null
  return lead && !lead[2] && names.includes(lower(lead[1]!).replace(ABILITY_WORD, ""))
    ? text.slice(lead[0].length)
    : text
}

/**
 * The part of a text that is a version's own, for a text that stands for every version and names each in turn; null when
 * it does not name them all.
 */
function partOf(lines: readonly SkillTextLine[], skill: PublicSkill, skills: readonly PublicSkill[], locale: string) {
  const owners = lines.map((line) => {
    const lead = line.lead && lower(plainLine(line.lead))
    return lead ? skills.find((other) => namesOf(other, locale).includes(lead)) : undefined
  })
  if (!skills.every((other) => owners.includes(other))) return null
  let owner: PublicSkill | undefined
  return reweigh(
    lines.flatMap((line, at) => {
      owner = owners[at] ?? owner
      if (owner && owner !== skill) return []
      return [owners[at] ? { ...line, lead: null } : line]
    }),
  )
}

/**
 * The versions of one ability side by side, each with the words that are its own. Words that differ from the first version
 * are marked where all versions stay close to it; marks on one of three would say the others are the same.
 */
export function abilityVersions(
  entry: KitEntry<PublicSkill>,
  kit: readonly KitEntry<PublicSkill>[],
  locale: string,
): AbilityVersions {
  const { skills } = entry
  const many = skills.length > 1
  const oneName = alike(skills, (skill) => trimmed(skill.name))
  const oneText = many && alike(skills, (skill) => trimmed(skill.description))
  const forms = heroForms(kit)
  const textOf = (skill: PublicSkill) => (many && !oneText ? textUnderName(skill, locale) : (skill.description ?? ""))
  const first = textOf(skills[0]!)
  const close = many && !oneText && skills.slice(1).every((skill) => markChangedWords(textOf(skill), first) !== null)

  let intro: SkillTextLine[] | null = null
  let parted = false
  const versions = skills.flatMap((skill, at): AbilityVersion[] => {
    const text = textOf(skill)
    const all = skillTextLines((close && at > 0 && markChangedWords(text, first)) || text, skill.kind)
    const part = oneText && all ? partOf(all, skill, skills, locale) : null
    parted ||= !!part
    const states = skill.stateIcons ?? []
    const split = splitByStates(part ?? all ?? [], states)
    const form = entry.kind === "FORM" ? forms.find((known) => known.key === formKeyOf(skill)) : undefined
    const named = trimmed(skill.formKey)
    const own: AbilityVersion = {
      key: skill.skillKey,
      skill,
      state: null,
      label: localizedFormName(named || PLAIN_VERSION, locale),
      name: many && !oneName ? trimmed(skill.name) || null : null,
      when: (form ? formCondition(form) : trimmed(skill.condition)) || null,
      lines: all && split.rest,
      raw: all ? null : text,
      echo: many && !oneText && at > 0 && plainLine(text) === plainLine(first),
    }
    const inState = (state: SkillState, n: number): AbilityVersion => ({
      ...own,
      key: `${skill.skillKey}/${state.label}`,
      state,
      label: localizedStateName(state.label, locale),
      name: null,
      when: trimmed(state.condition) || null,
      lines: split.byState[n]!.length ? reweigh(split.byState[n]!).map(closed) : null,
      raw: null,
      echo: false,
    })
    // The state in which the ability keeps its picture is what it is the rest of the time. With words of its own it stands
    // for the ability itself, and what is left holds for every state.
    const rest = states.findIndex((state) => !state.assetId)
    if (rest >= 0 && split.byState[rest]!.length) {
      intro = split.rest.length ? reweigh(split.rest) : null
      return [inState(states[rest]!, rest), ...states.flatMap((state, n) => (n === rest ? [] : [inState(state, n)]))]
    }
    const base = rest < 0 ? own : { ...inState(states[rest]!, rest), lines: own.lines, raw: own.raw }
    return [base, ...states.flatMap((state, n) => (n === rest ? [] : [inState(state, n)]))]
  })
  return { intro, versions, oneName, oneText: oneText && !parted }
}
