import type { Lane } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { namesFinalsMvp } from "../../../lib/peek-honours.ts"
import { LANE_NAMES } from "../../../lib/tournament-model.ts"
import type { AchievementGroup } from "./profile-records-model.ts"

type Words = readonly [vi: string, en: string]

/** The kinds of award a player's record holds, in the order a reader ranks them. */
const KIND_NAMES = {
  FMVP: ["MVP chung kết", "Finals MVP"],
  MVP: ["MVP", "MVP"],
  LINEUP: ["Đội hình tiêu biểu", "Best line-up"],
  WEEK_MVP: ["MVP tuần", "MVP of the week"],
  LANE: ["Xuất sắc nhất vị trí", "Best in lane"],
  FIRST_KILL: ["Chiến công đầu", "First kill"],
  OTHER: ["Giải khác", "Other awards"],
} as const satisfies Record<string, Words>

export type AwardKindKey = keyof typeof KIND_NAMES
const KIND_ORDER = Object.keys(KIND_NAMES) as AwardKindKey[]

/** One competition that gave awards of a kind, and which of them each time, in both languages. */
export type AwardLine = { key: string; title: string; competitionId?: string; date?: string | null; times: Words[] }

export type AwardKind = { kind: AwardKindKey; name: Words; count: number; lines: AwardLine[] }

/** The lanes as award titles write them, folded. */
const LANE_WORDS: [RegExp, Lane][] = [
  [/\b(?:dark slayer|slayer|caesar|top)\b/, "TOP"],
  [/\b(?:jungler?|di rung)\b/, "JUNGLE"],
  [/\b(?:mid(?:dle)?|duong giua)\b/, "MID"],
  [/\b(?:abyssal|dragon|marksman|adc?|duong rong)\b/, "DRAGON"],
  [/\b(?:support|roamer?|ho tro)\b/, "SUPPORT"],
]

function kindOf(folded: string): AwardKindKey {
  if (namesFinalsMvp(folded)) return "FMVP"
  if (/\b(?:first (?:\w+ )?(?:kill|blood)|mang dau|chien cong dau)\b/.test(folded)) return "FIRST_KILL"
  if (/\bline ?-?up\b|\bteam of\b|\ball ?-?star\b|\bdoi hinh\b/.test(folded)) return "LINEUP"
  if (/\bmvp\b|\bplayer of\b/.test(folded)) return /\b(?:match ?)?week\b|\btuan\b/.test(folded) ? "WEEK_MVP" : "MVP"
  if (/^best\b|\bxuat sac\b|\bhay nhat\b/.test(folded) && LANE_WORDS.some(([words]) => words.test(folded)))
    return "LANE"
  return "OTHER"
}

/** The parts of an award's title that say when it was given, each with how both languages say it. */
const TIMES: [RegExp, (found: string[]) => Words][] = [
  [/\bgrand finals?\b|\bchung ket\b/, () => ["Chung kết", "Grand final"]],
  [/\bplay ?-?offs?\b/, () => ["Play-off", "Playoffs"]],
  [/\bgroup stage\b|\bvong bang\b/, () => ["Vòng bảng", "Group stage"]],
  [/\b(?:match ?)?week (\d+)\b|\btuan (\d+)\b/, ([, en, vi]) => [`Tuần ${en ?? vi}`, `Week ${en ?? vi}`]],
  [/\bmatch (\d+)\b|\btran (\d+)\b/, ([, en, vi]) => [`trận ${en ?? vi}`, `match ${en ?? vi}`]],
  [/\bgame (\d+)\b|\bvan (\d+)\b/, ([, en, vi]) => [`ván ${en ?? vi}`, `game ${en ?? vi}`]],
]

/** When an award was given and by whom, as its title says it; the whole title where it is of no known kind. */
function timeOf(kind: AwardKindKey, title: string, folded: string): Words {
  if (kind === "OTHER") return [title, title]
  const told = TIMES.flatMap(([words, say]) => {
    const found = words.exec(folded)
    return found ? [say([...found])] : []
  })
  const lane = kind === "LANE" ? LANE_WORDS.find(([words]) => words.test(folded))?.[1] : undefined
  // Several broadcasts of one competition name a line-up each, told apart by a tag before the title: "(AOG) …".
  const tag = /^\(([^()]+)\)/.exec(title.trim())?.[1]
  const say = (at: 0 | 1) => {
    const words = [lane && LANE_NAMES[lane][at], ...told.map((time) => time[at]), tag].filter(Boolean).join(", ")
    return words && words[0]!.toLocaleUpperCase("vi-VN") + words.slice(1)
  }
  return [say(0) || "", say(1) || ""]
}

/** The awards of a page by kind, the kinds as a reader ranks them and the competitions of each the latest first. */
export function awardKinds(groups: readonly AchievementGroup[]): AwardKind[] {
  const kinds = new Map<AwardKindKey, AwardKind>()
  for (const group of groups)
    for (const title of group.awards) {
      const folded = foldSearchText(title).trim()
      const key = kindOf(folded)
      const kind = kinds.get(key) ?? { kind: key, name: KIND_NAMES[key], count: 0, lines: [] }
      kinds.set(key, kind)
      kind.count += 1
      let line = kind.lines.find((one) => one.key === group.key)
      if (!line) {
        const { key: competition, title: name, competitionId, date } = group
        kind.lines.push((line = { key: competition, title: name, competitionId, date, times: [] }))
      }
      const time = timeOf(key, title, folded)
      if (time[0]) line.times.push(time)
    }
  return KIND_ORDER.flatMap((key) => kinds.get(key) ?? [])
}
