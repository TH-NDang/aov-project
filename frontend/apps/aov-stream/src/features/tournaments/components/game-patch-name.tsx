import { useQuery } from "@tanstack/react-query"
import type { PublishedGame } from "@aov/community-contracts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { datedPatch, gamePatch, plannedPatch } from "../../../lib/game-patch"
import { dayMonth } from "../../../lib/match-time"
import { competitionQuery } from "../../../lib/tournament-api"
import { PatchPeek } from "./patch-peek"
import { Tip } from "../../../components/stream-tip"

/**
 * The patch a game was played on, named by its day (the season in front of it carries the year); a patch the Wiki
 * knows opens its card, and any other shows its title on hover. A game that knows no more than its season is placed by
 * the patches of the competition.
 */
export function GamePatchName({ game }: { game: PublishedGame }) {
  const { text, languageTag } = useStreamLocale()
  const competition = useQuery({
    ...competitionQuery(game.series.tournamentId),
    enabled: !datedPatch(game.resolvedContext),
  })
  const patch = gamePatch(game.resolvedContext, competition.data && plannedPatch(competition.data, game))
  if (!patch) return null
  const { season, day, title, wiki } = patch
  const named =
    day &&
    (season?.includes(day.slice(0, 4)) ? dayMonth(day, languageTag) : formatCalendarDate(day, undefined, languageTag))
  const words = [season, named ? text(`bản ${named}`, `patch ${named}`) : title].filter(Boolean).join(", ")
  if (!wiki)
    return (
      <Tip label={title || undefined}>
        <span>{words}</span>
      </Tip>
    )
  // A patch the Wiki knows opens its card, which names it in full and leads to its page.
  return (
    <PatchPeek patchKey={wiki} known={{ title, day, season }}>
      <button type="button" className="tn-patch-name">
        {words}
      </button>
    </PatchPeek>
  )
}
