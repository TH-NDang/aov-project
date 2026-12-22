import { Link } from "react-router"
import type { CommunityProfile, CompetitionView } from "@aov/community-contracts"
import { TeamLineup } from "../../../components/team-lineup"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionLineup, isRecentRoster, rosterLineup } from "../../../lib/lineup-model"
import { CompetitionName } from "../../../components/competition-name"
import { useNow } from "../../../lib/use-now"
import { rosterGroups } from "../model/team-roster-model"
import { TeamRoster } from "./team-roster"

/**
 * A team's lineup on its rail and its other members under it, from the roster of the page. A page without one shows
 * the starters the team registered in its newest competition that lists them, named as a former lineup once that
 * competition is long over.
 */
export function TeamSquad({ profile, views }: { profile: CommunityProfile; views: CompetitionView[] }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const { roster, avatarUrl } = profile.content!
  const { season, groups } = rosterGroups(roster)
  const seats = rosterLineup(roster)
  if (seats)
    return (
      <TeamLineup seats={seats} logoUrl={avatarUrl} note={season}>
        <TeamRoster groups={groups.filter(({ standing }) => standing !== "ACTIVE")} roster={roster} />
      </TeamLineup>
    )
  if (roster.length) return <TeamRoster titled season={season} groups={groups} roster={roster} />
  const registered = profile.entityId ? competitionLineup(views, profile.entityId) : null
  if (!registered) return null
  const { view } = registered
  const team = view.content.teams[profile.entityId!]
  return (
    <TeamLineup
      title={isRecentRoster(view, now) ? undefined : text("Đội hình cũ", "Former lineup")}
      seats={registered.seats}
      logoUrl={team?.logoUrl ?? avatarUrl}
      logoDarkUrl={team?.logoDarkUrl}
      note={
        <Link to={`/competitions/${view.id}?tab=teams`}>
          <CompetitionName view={view} bare />
        </Link>
      }
    />
  )
}
