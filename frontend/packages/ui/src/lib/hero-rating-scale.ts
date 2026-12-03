import type { GameplayIconName } from "../components/gameplay-icons"
import { DIFFICULTY_WORDS, difficultyLevel } from "./hero-difficulty.ts"

/** Present the game's five segments while preserving the stored ten-point contract. */
export function heroRatingScale(scaleCode: string) {
  return scaleCode === "GAME_OVERVIEW_10" ? { maximum: 5, factor: 2 } : { maximum: 10, factor: 1 }
}

/** The four ratings of a hero profile in the order the game shows them, with their names and marks. */
export const HERO_RATINGS = [
  { key: "survivability", vi: "Sinh tồn", en: "Survivability", icon: "shield" },
  { key: "attackDamage", vi: "Đánh thường", en: "Normal attack", icon: "sword" },
  { key: "skillEffects", vi: "Hiệu ứng kỹ năng", en: "Ability effects", icon: "orb" },
  { key: "difficulty", vi: "Độ khó", en: "Difficulty", icon: "flame" },
] as const satisfies readonly { key: string; vi: string; en: string; icon: GameplayIconName }[]

export type HeroRatingKey = (typeof HERO_RATINGS)[number]["key"]

export type HeroRatings = Partial<Record<HeroRatingKey, number | null>> & { scaleCode?: string | null }

/**
 * Each rating on the scale a reader sees, `value` empty where none is recorded. Difficulty is not "more is better", so
 * it also carries its word, from very easy to very hard, in Vietnamese and in English.
 */
export function heroRatingRows(ratings: HeroRatings) {
  const scale = heroRatingScale(ratings.scaleCode ?? "GAME_OVERVIEW_10")
  return HERO_RATINGS.map((rating) => {
    const stored = ratings[rating.key]
    const value = typeof stored === "number" && Number.isFinite(stored) ? stored / scale.factor : null
    const word =
      rating.key === "difficulty" && value != null ? DIFFICULTY_WORDS[difficultyLevel(value, scale.maximum) - 1]! : null
    return { ...rating, value, maximum: scale.maximum, word }
  })
}
