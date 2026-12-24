import type { FollowKind, PostSubjectKind } from "@aov/community-contracts"

const FOLLOWS: Partial<Record<PostSubjectKind, FollowKind>> = {
  hero: "heroes",
  competition: "competitions",
  team: "teams",
  player: "players",
}

/** Subjects whose id is that of their page, which is what a reader follows (ADR-058). */
export const isPageSubject = (kind: PostSubjectKind) =>
  kind === "circuit" || kind === "organization" || kind === "person"

/** What following a subject without a page is called, for the kinds that can be followed. */
export const followKindOf = (kind: PostSubjectKind) => FOLLOWS[kind] ?? null
