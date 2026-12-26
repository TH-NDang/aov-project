import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { localeText, type WordPair } from "@aov/ui/lib/locale-text"

/** What a sentence about a change needs to know of an entry. */
export interface ToldEntry {
  part: string
  name: string
  kind: string
}

/** Names a sentence gives before it counts the others. */
const NAMED = 3

/**
 * What a patch did, as someone would tell a friend: "Reworked: Preyta. Stronger: D'Arcy, Roxie, Amily and 6 more", in
 * Vietnamese as whole sentences. The kinds come in the order readers look for, so a preview cut short still holds the
 * news.
 */
export function toldChanges(entries: readonly ToldEntry[], locale: string) {
  const t = localeText(locale)
  const said = new Map<string, ToldEntry[]>()
  for (const entry of [...entries].sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))) {
    const became = BECAME[entry.kind] ? entry.kind : "UPDATED"
    said.set(became, [...(said.get(became) ?? []), entry])
  }
  return [...said].map(([kind, group]) => t(...BECAME[kind]!(...names(group)))).join(". ")

  /** The first names, and how many more there are: in Vietnamese with the word that counts them. */
  function names(group: readonly ToldEntry[]): WordPair {
    // One name more is as short as the words that would count it.
    const shown = group.length === NAMED + 1 ? group : group.slice(0, NAMED)
    const list = shown.map((entry) => entry.name).join(", ")
    const left = group.length - shown.length
    if (!left) return [list, list]
    const counted = group.every((entry) => entry.part === "hero") ? "tướng" : "món" // vi-only: words that count
    const all = t(`${list} và ${left} ${counted} nữa`, `${list} and ${left} more`)
    return [all, all]
  }
}

type Sentence = (vietnamese: string, english: string) => WordPair

const BECAME: Record<string, Sentence> = {
  RELEASE: (vi, en) => [`${vi} ra mắt`, `New hero: ${en}`],
  NEW_FORM: (vi, en) => [`${vi} có dạng mới`, `New form: ${en}`],
  ADDED: (vi, en) => [`Mới có ${vi}`, `New: ${en}`],
  REWORK: (vi, en) => [`${vi} được làm lại`, `Reworked: ${en}`],
  BUFF: (vi, en) => [`${vi} mạnh lên`, `Stronger: ${en}`],
  NERF: (vi, en) => [`${vi} yếu đi`, `Weaker: ${en}`],
  ADJUSTMENT: (vi, en) => [`${vi} được chỉnh lại`, `Adjusted: ${en}`],
  BALANCE: (vi, en) => [`${vi} được cân bằng lại`, `Rebalanced: ${en}`],
  FIX: (vi, en) => [`${vi} được sửa lỗi`, `Fixed: ${en}`],
  UPDATED: (vi, en) => [`${vi} có thay đổi`, `Changed: ${en}`],
  REMOVED: (vi, en) => [`${vi} bị gỡ khỏi game`, `Gone from the game: ${en}`],
}
