import type { Reaction } from "./pages"

/** The six reactions in the order the picker shows them (spec 04, reactions). */
export const REACTIONS: readonly Reaction[] = ["LIKE", "LOVE", "HAHA", "WOW", "SAD", "ANGRY"]

/** The face of each reaction, as the reader's system draws it. */
export const reactionEmoji: Record<Reaction, string> = {
  LIKE: "👍",
  LOVE: "❤️",
  HAHA: "😆",
  WOW: "😮",
  SAD: "😢",
  ANGRY: "😡",
}

/** What each is called, in Vietnamese and in English. */
export const reactionLabels: Record<Reaction, readonly [string, string]> = {
  LIKE: ["Thích", "Like"],
  LOVE: ["Yêu thích", "Love"],
  HAHA: ["Haha", "Haha"],
  WOW: ["Wow", "Wow"],
  SAD: ["Buồn", "Sad"],
  ANGRY: ["Phẫn nộ", "Angry"],
}
