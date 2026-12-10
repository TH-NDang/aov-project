import { useMemo } from "react"
import { Link } from "react-router"
import type { CompetitionView, Lane, RosterMembershipContent } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { LocalTime } from "@aov/ui/components/local-time"
import { Stage } from "../../../components/stage"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus, matchUnderway } from "../../../lib/competition-model"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides } from "../../../lib/match-schedule"
import { matchTimeText } from "../../../lib/match-time"
import { teamMatches, teamPlace } from "../../../lib/participant-model"
import { teamEnds } from "../../../lib/podium"
import { teamForm, teamRecord } from "../../../lib/standings-model"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { useNow } from "../../../lib/use-now"
import { FormMarks } from "./form-marks"
import { GlanceMore } from "./glance-more"
import { TeamHonours } from "./peek-honours"
import { TeamOnward } from "./qualification-links"
import { SquadPlace } from "./squad-card"
import "./team-peek.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const LANE_ORDER: Lane[] = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
const laneOrder = (row: RosterMembershipContent) => (row.lane ? LANE_ORDER.indexOf(row.lane) : LANE_ORDER.length)

/** The match a team plays now, or else the next one it is set to play. */
function nextMatch(entries: CompetitionMatch[], now: number) {
  const live = entries.find((entry) => matchUnderway(entry, now))
  if (live) return { entry: live, live: true }
  const ahead = entries
    .filter((entry) => matchState(entry, now) === "UPCOMING")
    .sort((x, y) => Date.parse(x.match.scheduledAt!) - Date.parse(y.match.scheduledAt!))
  return ahead[0] ? { entry: ahead[0], live: false } : null
}

/** The match a team plays now or next: what it is and when above whom against; it opens the match. */
function NextMatch({ entry, live, teamId }: { entry: CompetitionMatch; live: boolean; teamId: string }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const rival = matchSides(entry, languageTag).find((side) => side.teamId !== teamId)
  // The line has the card's width to itself: a known rival goes by its full name, an open slot by its short one.
  const against = (rival?.known ? rival.fullName : rival?.brief) ?? "?"
  const at = Date.parse(entry.match.scheduledAt ?? "")
  return (
    <Link className="tn-team-peek-next" to={competitionMatchHref(entry.competition.id, entry.match.key)}>
      <small data-live={live || undefined}>{live ? text("Đang đấu", "Playing now") : text("Trận tới", "Next")}</small>
      <span>
        {rival && <StreamImage src={rival.logoUrl} darkSrc={rival.logoDarkUrl} logo name={rival.name} />}
        <b>{text(`gặp ${against}`, `vs ${against}`)}</b>
      </span>
      {!live && (
        <LocalTime
          className="tn-team-peek-when"
          value={entry.match.scheduledAt}
          sourceTimeZone={entry.competition.content.plan.timezone}
          label={(zone) => matchTimeText(at, zone, now, languageTag)}
          locale={languageTag}
        />
      )}
    </Link>
  )
}

/**
 * A team at a competition at a glance: its logo on a stage of its own light, its name, where it came from and the place
 * it took or where a stage left it, and where that place sent it on; then how it has done, what it took home (its
 * prize money, its Finals MVP, its awards), its starters by lane, the match it plays now or next, and the way on to
 * its page.
 */
export function TeamPeek({ view, teamId }: { view: CompetitionView; teamId: string }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const { teams, rosters, players, plan } = view.content
  const team = teams[teamId]
  const name = team?.name || text("Đội chưa có thông tin", "No team information yet")
  const entries = useMemo(() => teamMatches(view, teamId), [view, teamId])
  const finished = competitionStatus(view.content, now) === "FINISHED"
  const ends = useMemo(() => teamEnds(view, now), [view, now])
  const end = ends.get(teamId)
  const record = teamRecord(entries, teamId)
  const place = teamPlace(view, teamId) ?? undefined
  const entrant = plan.entrants.find((line) => line.teamId === teamId)
  const starters = rosters
    .filter((row) => row.teamId === teamId && row.status === "ACTIVE")
    .sort((a, b) => laneOrder(a) - laneOrder(b))
  const next = finished ? null : nextMatch(entries, now)
  return (
    <div className="tn-team-peek">
      <Stage
        tint={name}
        lights={[{ src: team?.logoUrl, darkSrc: team?.logoDarkUrl, at: "left" }]}
        className="tn-team-peek-stage"
      >
        <div className="tn-team-peek-head">
          <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
          <div>
            <b>{name}</b>
            {(team?.shortName || entrant?.via) && (
              <MetaFacts
                look="chips"
                facts={[
                  team?.shortName && { key: "short", tone: "accent", value: team.shortName },
                  entrant?.via && { key: "via", value: entrant.via },
                ]}
              />
            )}
            <SquadPlace
              place={place}
              // A finished competition says where a team ended, not that it once went on.
              end={finished && end?.ends === "through" ? undefined : end}
              finished={finished}
              of={view.content.tournament.name}
            />
            {finished && <TeamOnward view={view} teamId={teamId} place={place} />}
          </div>
        </div>
      </Stage>
      {record.played > 0 && (
        <p className="tn-team-peek-record">
          <b>{text(`${record.won} thắng, ${record.lost} thua`, `${record.won} won, ${record.lost} lost`)}</b>
          <small>
            {text(`ván ${record.gamesWon}–${record.gamesLost}`, `games ${record.gamesWon}–${record.gamesLost}`)}
          </small>
          <span className="tn-team-peek-form">
            <FormMarks marks={teamForm(entries, teamId)} />
          </span>
        </p>
      )}
      <TeamHonours view={view} teamId={teamId} />
      {starters.length > 0 && (
        <ul className="tn-team-peek-roster" aria-label={text("Đội hình chính", "Starters")}>
          {starters.map((row) => {
            const lane = row.lane ? text(LANE_NAMES[row.lane][0], LANE_NAMES[row.lane][1]) : null
            return (
              <li key={`${row.playerId}:${row.lane}`}>
                {row.lane ? <HeroLaneIcon lane={row.lane} size={18} label={lane!} /> : <i aria-hidden="true" />}
                <span>{players[row.playerId]?.nickname || text("Tuyển thủ", "Player")}</span>
              </li>
            )
          })}
        </ul>
      )}
      {next && <NextMatch entry={next.entry} live={next.live} teamId={teamId} />}
      <GlanceMore to={`/teams/${teamId}`}>{text("Mở trang đội", "Open the team's page")}</GlanceMore>
    </div>
  )
}
