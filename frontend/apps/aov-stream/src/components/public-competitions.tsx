import { useState } from "react"
import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CommunityProfile, CompetitionView } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "./stream-locale"
import { StreamIcon } from "./stream-icon"
import { CompetitionCard } from "./competition-card"
import { FoldButton } from "./fold-button"
import { HeadingHelp } from "./heading-help"
import { matchWinner } from "../lib/competition-model"
import { eventFamilies, partTitle } from "../lib/event-families"
import { MatchCard } from "./match-card"
import { PlayerNumbers } from "./player-numbers"
import { competitionMatches, type CompetitionMatch } from "../lib/match-model"
import { competitionsFeedQuery, dayRange, profileCompetitionFilter } from "./community-ui"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import "./public-competitions.css"
import { useCompetitionName } from "../lib/use-competition-name"
import { CompetitionLong } from "./competition-long"
import { Tip } from "./stream-tip"

/** The published competitions of an organizer, loading as the reader scrolls. */
export function CompetitionList({ profile }: { profile: CommunityProfile }) {
  const { text } = useStreamLocale()
  const filter = profileCompetitionFilter(profile)
  const query = useInfiniteQuery({ ...competitionsFeedQuery(filter || {}), enabled: !!filter })
  const competitions = query.data?.pages.flatMap((page) => page.items) ?? []
  return (
    <section aria-label={text("Giải đấu", "Tournaments")}>
      {query.isPending ? (
        <div
          className="hub-skeleton-rows"
          role="status"
          aria-label={text("Đang tải giải đấu", "Loading tournaments")}
        />
      ) : query.isLoadingError ? (
        <div className="hub-state" role="alert">
          <h2>{text("Chưa tải được giải đấu", "Tournaments could not be loaded")}</h2>
          <p>{query.error.message}</p>
          <button type="button" className="cp-button" onClick={() => void query.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : !competitions.length ? (
        <p className="pf-note">
          {text(
            "Chưa có giải nào kênh này phát sóng được công bố.",
            "No tournament this channel broadcast has been published yet.",
          )}
        </p>
      ) : (
        <div className="tn-card-grid">
          {competitions.map((entry) => (
            <CompetitionCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
      <InfiniteScroll
        query={query}
        label={text("Đang tải thêm giải đấu", "Loading more tournaments")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </section>
  )
}

/** The registry teams a page plays as in one competition: the team itself, or the squads that registered a player. */
function profileTeams(profile: CommunityProfile, view: CompetitionView) {
  if (profile.kind === "TEAM") return [profile.entityId]
  if (profile.kind === "PLAYER")
    return view.content.rosters.filter((row) => row.playerId === profile.entityId).map((row) => row.teamId)
  return null
}

const sides = (entry: CompetitionMatch) => ({
  a: entry.result?.teamAId || entry.match.a.teamId,
  b: entry.result?.teamBId || entry.match.b.teamId,
})

/**
 * The matches of the given competitions that concern a page: those its team plays, or for an organizer every match
 * of what it organizes.
 */
export function profileMatches(profile: CommunityProfile, views: CompetitionView[]) {
  return views.flatMap((view) => {
    const teams = profileTeams(profile, view)
    const entries = competitionMatches([view])
    return teams ? entries.filter((entry) => teams.includes(sides(entry).a) || teams.includes(sides(entry).b)) : entries
  })
}

const startOf = (entry: CompetitionMatch) => Date.parse(entry.match.scheduledAt || "") || 0

type Block = { view: CompetitionView; entries: CompetitionMatch[] }

/**
 * A team's or a player's matches, one block per event with the newest first: a main event's wildcard, qualifiers or
 * show matches sit in its block under their own short names. Events the page is registered in without a match of its
 * own close the list as cards.
 */
export function ProfileCompetitionSummary({ profile }: { profile: CommunityProfile }) {
  const { text } = useStreamLocale()
  const filter = profileCompetitionFilter(profile)
  const query = useInfiniteQuery({ ...competitionsFeedQuery(filter || {}), enabled: !!filter })
  const views = query.data?.pages.flatMap((page) => page.items) ?? []
  const blocks: Block[] = views.map((view) => ({
    view,
    entries: profileMatches(profile, [view]).sort((a, b) => startOf(b) - startOf(a)),
  }))
  const families = eventFamilies(blocks, (block) => block.view).map(({ head, parts }) => ({
    head,
    parts: parts.filter((part) => part.entries.length),
  }))
  const played = families.filter((family) => family.head.entries.length || family.parts.length)
  const idle = families.filter((family) => !played.includes(family))
  if (query.isPending)
    return (
      <div
        className="hub-skeleton-rows"
        role="status"
        aria-label={text("Đang tải lịch và kết quả", "Loading schedule and results")}
      />
    )
  if (query.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h2>{text("Chưa tải được lịch và kết quả", "The schedule and results could not be loaded")}</h2>
        <p>{query.error.message}</p>
        <button type="button" className="cp-button" onClick={() => void query.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  if (!views.length)
    return <p className="pf-note">{text("Trang này chưa có giải đấu nào.", "This page has no tournaments yet.")}</p>
  const team = profile.kind === "TEAM" ? profile.entityId : null
  const player = profile.kind === "PLAYER"
  const events = played.map(({ head, parts }) => (
    <section key={head.view.id}>
      <CompetitionMatches view={head.view} entries={head.entries} team={team} nested={player} />
      {parts.map((part) => (
        <CompetitionMatches
          key={part.view.id}
          view={part.view}
          entries={part.entries}
          team={team}
          main={head.view}
          nested={player}
        />
      ))}
    </section>
  ))
  return (
    <>
      {player && profile.entityId && (
        <PlayerNumbers
          playerId={profile.entityId}
          heading={(title, note) => (
            <div className="tn-heading" data-flush="">
              <h2>
                {title} {note && <small>{note}</small>}
              </h2>
            </div>
          )}
        />
      )}
      {player && played.length > 0 ? (
        <section className="cp-team-matches" aria-labelledby="profile-team-matches">
          <div className="tn-heading" data-flush="">
            <h2 id="profile-team-matches">
              {text("Các trận của đội", "Team matches")}
              <HeadingHelp>
                {text(
                  "Mọi trận của đội đã đăng ký tuyển thủ này trong giải. Tuyển thủ có thể không ra sân ở một số trận.",
                  "Every match of the team that registered this player. The player may have sat some of them out.",
                )}
              </HeadingHelp>
            </h2>
          </div>
          {events}
        </section>
      ) : (
        events
      )}
      {idle.length > 0 && (
        <section aria-labelledby="profile-idle">
          <div className="tn-heading">
            <h2 id="profile-idle">
              {text("Chưa có lịch của đội", "No team schedule yet")}{" "}
              <small>
                {text(`${idle.length} giải`, `${idle.length} ${idle.length === 1 ? "tournament" : "tournaments"}`)}
              </small>
            </h2>
          </div>
          <div className="tn-card-grid">
            {idle.map(({ head }) => (
              <CompetitionCard key={head.view.id} entry={head.view} />
            ))}
          </div>
        </section>
      )}
      <InfiniteScroll
        query={query}
        label={text("Đang tải thêm giải đấu", "Loading more tournaments")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </>
  )
}

/**
 * One competition's matches of a page, newest first: the latest fill a row (two on a compact layout, where a match
 * takes a row of its own) and the rest unfold. `team` adds that team's record to the heading. A part of `main` is
 * headed by its short name, a step under the main event's heading.
 */
function CompetitionMatches({
  view,
  entries,
  team,
  main,
  nested = false,
}: {
  view: CompetitionView
  entries: CompetitionMatch[]
  team?: string | null
  main?: CompetitionView
  /** Whether a heading above names all of these matches, so that each competition's stands a step below it. */
  nested?: boolean
}) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const preview = usePageLayout() === "compact" ? 2 : 4
  const named = useCompetitionName()
  const { tournament } = view.content
  const Heading = nested ? "h3" : "h2"
  const PartHeading = nested ? "h4" : "h3"
  const record = team ? matchRecord(entries, team) : null
  const recordWords =
    record && text(`${record.won} thắng – ${record.lost} thua`, `${record.won} won – ${record.lost} lost`)
  const shown = open ? entries : entries.slice(0, preview)
  const facts = (
    <MetaFacts
      facts={[
        {
          key: "days",
          icon: <StreamIcon name="calendar" size={13} />,
          value: dayRange(tournament.startsOn, tournament.endsOn, text("Chờ lịch", "To be scheduled")),
        },
        recordWords && { key: "record", icon: <StreamIcon name="trophy" size={13} />, value: recordWords },
      ]}
    />
  )
  return (
    <div className={main ? "cp-event-part" : undefined}>
      {main ? (
        <PartHeading className="cp-event-part-head">
          <Tip label={tournament.name} cut>
            <Link to={`/competitions/${view.id}`}>{partTitle(view, main)}</Link>
          </Tip>{" "}
          <small>{facts}</small>
        </PartHeading>
      ) : (
        <div className="tn-heading" data-rank={nested ? "part" : undefined}>
          <Heading>
            <Tip label={tournament.name} cut>
              <Link to={`/competitions/${view.id}`}>{named(view)}</Link>
            </Tip>{" "}
            <small>{facts}</small>
            <CompetitionLong view={view} />
          </Heading>
        </div>
      )}
      {entries.length > 0 && (
        <div className="tn-match-grid">
          {shown.map((entry) => (
            <MatchCard key={entry.match.key} entry={entry} brief />
          ))}
        </div>
      )}
      <FoldButton
        fold={{ folds: entries.length > preview, open, toggle: () => setOpen(!open) }}
        more={text(
          `Xem thêm ${entries.length - preview} trận`,
          `Show ${entries.length - preview} more ${entries.length - preview === 1 ? "match" : "matches"}`,
        )}
      />
    </div>
  )
}

/** Wins and losses of one team over decided matches, or null when none is decided yet. */
function matchRecord(entries: CompetitionMatch[], team: string) {
  let won = 0
  let lost = 0
  for (const entry of entries) {
    const winner = matchWinner(entry)
    if (!winner) continue
    if (sides(entry)[winner] === team) won += 1
    else lost += 1
  }
  return won + lost ? { won, lost } : null
}
