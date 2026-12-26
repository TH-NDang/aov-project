import { Explained } from "../../../components/score-per-game"
import { useStreamLocale } from "../../../components/stream-locale"
import { teamFigure, teamTold } from "../../../lib/team-figure-words"
import { teamValue, type TeamFigure as Figure, type TeamMember } from "../../../lib/team-figures"

/** A figure of a team, which says what it means and how it comes from the counts; a dash where no game tells it. */
export function TeamFigure({ member: { sums, games }, figure }: { member: TeamMember; figure: Figure }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <Explained told={teamTold(sums, figure, games, text, languageTag)}>
      {teamFigure(figure, teamValue(sums, figure), languageTag)}
    </Explained>
  )
}
