import type { ArcanaContent } from "./warehouse-content"
import { foldSearchText } from "@aov/ui/lib/search-text"

/**
 * The stats that serve one kind of damage. Each group lists the stat keys, the Vietnamese labels seen in the data and
 * the English labels of `en-US` content.
 */
// vi-only: labels read from catalog data to find a stat, never shown.
const statGroups: ["physical" | "magic", string[]][] = [
  [
    "magic",
    [
      "magicAttack",
      "magicPierce",
      "Công phép",
      "Xuyên giáp phép",
      "Xuyên thủ phép",
      "Hút máu phép",
      "Hút phép",
      "magic-penetration",
      "magic-lifesteal",
      "Ability Power",
      "Magic Pierce",
      "Magic Life Steal",
    ],
  ],
  [
    "physical",
    [
      "physicalAttack",
      "armorPierce",
      "Công vật lý",
      "Công vậy lý",
      "Xuyên giáp",
      "armor-penetration",
      "Attack Damage",
      "Armor Pierce",
    ],
  ],
]

const normalize = (value: string) =>
  foldSearchText(value.replace(/([a-z])([A-Z])/g, "$1 $2"))
    .replace(/[-_\s]+/g, " ")
    .trim()
const groupsByLabel = new Map(
  statGroups.flatMap(([group, labels]) => labels.map((label) => [normalize(label), group] as const)),
)

export function arcanaCombatGroup(content: ArcanaContent): "physical" | "magic" | "neutral" {
  const groups = new Set<"physical" | "magic">()
  for (const stat of content.stats) {
    const group =
      groupsByLabel.get(normalize(stat.key)) ??
      content.translations.map((text) => groupsByLabel.get(normalize(text.statLabels?.[stat.key] ?? ""))).find(Boolean)
    if (group) groups.add(group)
  }
  // Hybrid and utility arcana belong to the neutral group, so every card appears exactly once.
  return groups.size === 1 ? [...groups][0]! : "neutral"
}
