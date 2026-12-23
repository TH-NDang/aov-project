import type { LinkMention, LinkMentionKind } from "@aov/community-contracts"
import {
  mentionNames,
  mentionText,
  type LinkCandidate,
  type RowSuggestion,
} from "@/features/tournaments/model/link-suggestion-model"

/** One written name, or one list of casters, with every place that writes it the same way. */
export interface NameGroup {
  key: string
  kind: LinkMentionKind
  name: string
  mentions: LinkMention[]
}

/** Places by the name they write, the name written most often first: one choice settles all of its places. */
export function groupNames(mentions: readonly LinkMention[]): NameGroup[] {
  const groups = new Map<string, NameGroup>()
  for (const mention of mentions) {
    const names = mentionNames(mention)
    const key = `${mention.kind}:${names.map((name) => name.keys[0]).join(",") || mention.text}`
    const group = groups.get(key)
    if (group) group.mentions.push(mention)
    else
      groups.set(key, {
        key,
        kind: mention.kind,
        name: names.map((name) => name.name).join(", ") || mentionText(mention.text),
        mentions: [mention],
      })
  }
  return [...groups.values()].sort((a, b) => b.mentions.length - a.mentions.length)
}

/** A record offered for a group, with the places it is sure for: it plays there and goes by exactly that name. */
export interface GroupCandidate extends LinkCandidate {
  sureFor: ReadonlySet<LinkMention>
}

/** Somebody to choose: each caster of a list is one of their own, any other place takes a single record. */
export interface NameSlot {
  name: string
  candidates: GroupCandidate[]
}

type SuggestionOf = (mention: LinkMention) => RowSuggestion | null

/** What every place of a group offers, put together: the record that is sure for the most places first. */
export function nameSlots(group: NameGroup, suggestionOf: SuggestionOf): NameSlot[] {
  const names = mentionNames(group.mentions[0]!)
  const slots =
    group.kind === "SERIES_BROADCAST"
      ? names.map((name) => ({ name: name.name, keys: [name.keys[0]] }))
      : [{ name: group.name, keys: names.map((name) => name.keys[0]) }]

  return slots.map(({ name, keys }) => {
    const found = new Map<string, { candidate: LinkCandidate; sureFor: Set<LinkMention> }>()
    for (const mention of group.mentions) {
      const offered = suggestionOf(mention)?.names.filter((own) => keys.includes(own.keys[0])) ?? []
      const sure = offered.flatMap((own) => own.candidates.filter((row) => row.exact && row.inside))
      for (const candidate of offered.flatMap((own) => own.candidates)) {
        const known = found.get(candidate.id)
        const entry = known ?? { candidate, sureFor: new Set<LinkMention>() }
        // The place where the record plays says more about it than one it is only a namesake for.
        if (candidate.inside && !entry.candidate.inside) entry.candidate = candidate
        if (sure.length === 1 && sure[0]!.id === candidate.id) entry.sureFor.add(mention)
        if (!known) found.set(candidate.id, entry)
      }
    }
    const candidates = [...found.values()]
      .map(({ candidate, sureFor }) => ({ ...candidate, sureFor }))
      .sort((a, b) => b.sureFor.size - a.sureFor.size || Number(b.exact) - Number(a.exact))
    return { name, candidates }
  })
}

/** The records already beyond doubt for a slot: one that is sure somewhere while no other is sure anywhere. */
export const sureCandidate = ({ candidates }: NameSlot) => {
  const sure = candidates.filter((row) => row.sureFor.size > 0)
  return sure.length === 1 ? sure[0]! : null
}

/**
 * Whether the whole group can be linked without a look: every slot has its record, sure for every place. A place that
 * lists several players for one MVP is never sure, since somebody has to say who it was.
 */
export function sureChoices(group: NameGroup, slots: readonly NameSlot[]): GroupCandidate[] | null {
  if (group.kind !== "SERIES_BROADCAST" && mentionNames(group.mentions[0]!).length > 1) return null
  const choices = slots.map(sureCandidate)
  return choices.every((choice) => choice?.sureFor.size === group.mentions.length)
    ? (choices as GroupCandidate[])
    : null
}
