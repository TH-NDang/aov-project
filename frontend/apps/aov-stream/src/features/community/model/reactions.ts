import type { Reaction, ReactionCounts } from "@aov/community-contracts"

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

export const reactionLabels: Record<Reaction, readonly [string, string]> = {
  LIKE: ["Thích", "Like"],
  LOVE: ["Yêu thích", "Love"],
  HAHA: ["Haha", "Haha"],
  WOW: ["Wow", "Wow"],
  SAD: ["Buồn", "Sad"],
  ANGRY: ["Phẫn nộ", "Angry"],
}

/** What a post or a comment shows of its reactions: the reader's own, the total and the count of each kind. */
export type ReactionState = { reaction: Reaction | null; likes: number; reactions: ReactionCounts }

/**
 * The reactions given most, at most `limit`, the most given first; a tie keeps the order of the picker. Answers from a
 * service older than reactions carry only a total, which reads as that many likes.
 */
export function topReactions(state: Pick<ReactionState, "likes" | "reactions">, limit = 3): Reaction[] {
  const given = REACTIONS.filter((kind) => (state.reactions[kind] ?? 0) > 0)
  if (!given.length) return state.likes > 0 ? ["LIKE"] : []
  return [...given].sort((a, b) => (state.reactions[b] ?? 0) - (state.reactions[a] ?? 0)).slice(0, limit)
}

/** The state right after the reader gives `next` (or takes theirs back with null), before the service answers. */
export function withReaction(state: ReactionState, next: Reaction | null): ReactionState {
  const reactions: ReactionCounts = { ...state.reactions }
  const change = (kind: Reaction, by: number) => {
    const count = Math.max(0, (reactions[kind] ?? 0) + by)
    if (count) reactions[kind] = count
    else delete reactions[kind]
  }
  if (state.reaction) change(state.reaction, -1)
  if (next) change(next, 1)
  const likes = Math.max(0, state.likes + (next ? 1 : 0) - (state.reaction ? 1 : 0))
  return { reaction: next, likes, reactions }
}

/** What a plain press of the button does: a like when there is none, or taking back whatever the reader gave. */
export const pressed = (current: Reaction | null): Reaction | null => (current ? null : "LIKE")

/** What a post, a comment or a like answer says of its reactions; an older service gives only `liked`, a like. */
export function reactionState(source: {
  liked: boolean
  likes: number
  reaction?: Reaction | null
  reactions?: ReactionCounts
}): ReactionState {
  return {
    reaction: source.reaction ?? (source.liked ? "LIKE" : null),
    likes: source.likes,
    reactions: source.reactions ?? {},
  }
}
