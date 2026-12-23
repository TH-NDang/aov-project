import type { LinkMention } from "@aov/community-contracts"
import { matchPath, tournamentPath } from "@/features/esports/pages/esports-shell"
import { mentionTarget } from "../model/link-review-model"

/** The address of the place where the name is written. */
export function mentionPath(mention: LinkMention) {
  const target = mentionTarget(mention)
  return target.screen === "match"
    ? `${matchPath(target.tournamentId, target.seriesId)}?${target.search}`
    : `${tournamentPath(target.tournamentId)}?${target.search}`
}
