import type { ResolvedMatch } from "@aov/community-contracts"
import { hasScore } from "./model"

/** How one side of a match came out: nothing before a score, or on a level one. */
export type SideResult = "won" | "lost" | undefined

export function sideResult(row: ResolvedMatch | undefined, which: "a" | "b"): SideResult {
  if (!hasScore(row)) return undefined
  const [own, other] = which === "a" ? [row!.scoreA!, row!.scoreB!] : [row!.scoreB!, row!.scoreA!]
  return own > other ? "won" : own < other ? "lost" : undefined
}

/**
 * How a result reads wherever Admin shows one, the rule Stream follows too: the winner's name bold and its score green,
 * the loser's name and score muted and its logo faded to grey. A side still to be played reads as it is.
 */
export const resultName = (result: SideResult) =>
  result === "won" ? "font-semibold text-foreground" : result === "lost" ? "text-muted-foreground" : undefined

export const resultScore = (result: SideResult) =>
  result === "won" ? "font-bold text-(--aov-success)" : result === "lost" ? "text-muted-foreground" : undefined

export const resultLogo = (result: SideResult) => (result === "lost" ? "opacity-45 grayscale-70" : undefined)

/** The half of a line that won, tinted where a match shows both sides on one line. */
export const resultHalf = (result: SideResult) => (result === "won" ? "bg-(--aov-success-soft)" : undefined)
