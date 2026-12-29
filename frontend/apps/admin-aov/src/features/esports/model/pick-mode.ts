import type { GameContent, PickMode } from "@aov/community-contracts"
import { readDraft } from "./draft"
import { heroKeys } from "./series-rules"

/** How the teams of a game got their heroes; DRAFT stands for a game that carries no mode. */
export type PickModeChoice = "DRAFT" | PickMode

export const PICK_MODES: readonly PickModeChoice[] = ["DRAFT", "BLIND", "SAME_HEROES"]

export const PICK_MODE_WORDS: Record<PickModeChoice, string> = {
  DRAFT: "Có cấm chọn",
  BLIND: "Chọn kín",
  SAME_HEROES: "Chung đội hình",
}

export const pickModeOf = ({ pickMode }: GameContent): PickModeChoice => pickMode ?? "DRAFT"

/** Whether the game holds a ban or a turn, which only a drafted game has. */
export const drafted = (content: GameContent) =>
  readDraft(content).turns.length > 0 || content.sides.some((side) => side.bans.some((ban) => heroKeys(ban).length > 0))

/** A hero both teams field, which a draft never allows. */
export function sharedHero({ sides }: GameContent) {
  const [one, other] = sides
  const taken = new Set(one?.participants.flatMap(({ hero }) => heroKeys(hero)))
  return other?.participants.find(({ hero }) => heroKeys(hero).some((key) => taken.has(key)))?.hero ?? null
}
