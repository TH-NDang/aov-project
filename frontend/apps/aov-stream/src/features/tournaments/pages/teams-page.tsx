import { useCallback, useMemo, useRef } from "react"
import { useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { regionOfCountry } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { FollowPlus } from "../../../components/follow-plus"
import { PageBar } from "../../../components/page-bar"
import { RegionHead } from "../../../components/region-head"
import { RegionMark } from "../../../components/region-mark"
import { StreamHead } from "../../../components/stream-head"
import { teamsMeta } from "../../../lib/seo/page-meta"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { listedShortNames } from "../../../lib/participant-model"
import { TEAMS_NAME } from "../../../lib/people-lists"
import { leadingRows, sceneRegions, type SceneRegion, type SceneRow } from "../../../lib/scene-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { useTeamFollows } from "../../../lib/team-follows"
import { competitionCardsQuery, competitionSceneQuery } from "../../../lib/tournament-api"
import { useHomeRegion } from "../../../lib/use-home-region"
import { useNow } from "../../../lib/use-now"
import { OldTeams } from "../components/old-teams"
import { SceneTeamCard } from "../components/scene-team"
import { LandShare } from "../team-map/components/land-share"
import { TeamBoard, type TeamBoardHandle } from "../team-map/components/team-board"
import { usePlanBook } from "../team-map/components/use-plan-book"
import { isLandCode, LAND_CODES, type MapTeam } from "../team-map/model/team-influence.ts"
import "./teams-page.css"

/**
 * Who plays now: the map of each country divided among its teams, then each team with the roster it registered last,
 * where it stands and who coaches it, by region. All regions together show the teams of the competition under way first;
 * one region shows all of its teams, the most influential first as on the map. The teams that have not played for a year are searched for at the end. A year gone by keeps to the map. The region, the
 * year and the open team live in the URL; without a region the page opens on the reader's own.
 */
export function TeamsPage() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const now = useNow()
  const scene = useQuery(competitionSceneQuery)
  const cards = useQuery(competitionCardsQuery)
  const regions = useMemo(
    () => (scene.data ? sceneRegions(scene.data, cards.data ?? [], now) : []),
    [scene.data, cards.data, now],
  )
  const book = usePlanBook(cards.data, scene.data)
  const home = useHomeRegion()
  const asked = params.get("region")
  const region = asked ? regionOfCountry(asked) : home
  const land = region === undefined ? undefined : isLandCode(region) ? region : null
  const chosen = regions.find((entry) => entry.region && entry.region === region)
  const askedYear = Number(params.get("year"))
  const year = book && (book.years.includes(askedYear) ? askedYear : book.last)
  const board = useRef<TeamBoardHandle>(null)

  const change = useCallback(
    (values: Record<string, string | null>) =>
      setParams(
        (before) => {
          const next = new URLSearchParams(before)
          for (const [key, value] of Object.entries(values)) {
            if (value) next.set(key, value)
            else next.delete(key)
          }
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  )
  const chooseTeam = useCallback((teamId: string | null) => change({ team: teamId }), [change])
  const chooseYear = useCallback(
    (next: number) => change({ year: next === book?.last ? null : String(next) }),
    [book, change],
  )
  const chooseRegion = (code: string) => {
    change({ region: code, team: null })
    board.current?.showLand(isLandCode(code) ? code : null)
  }
  const failed = (scene.isError && !scene.data) || (cards.isError && !cards.data)
  return (
    <StreamShell bar={compact && <PageBar title={text(...TEAMS_NAME)} up="/competitions" />}>
      <StreamHead {...teamsMeta(text)} />
      <div className="cp-container tp-page">
        <RegionHead
          name={text(...TEAMS_NAME)}
          regions={scene.data ? regions.flatMap((entry) => entry.region ?? []) : [...LAND_CODES]}
          value={region ?? "all"}
          onChange={chooseRegion}
        />
        {failed ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được các đội", "The teams could not be loaded")}</h2>
            <button
              type="button"
              className="cp-button"
              onClick={() => void Promise.all([scene.refetch(), cards.refetch()])}
            >
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : (
          <>
            <TeamBoard
              book={book}
              year={year}
              land={land}
              chosen={params.get("team")}
              onLand={chooseRegion}
              onYear={chooseYear}
              onTeam={chooseTeam}
              handle={board}
            />
            {!book || !scene.data ? (
              <Skeleton />
            ) : (
              <>
                {year === book.last && (
                  <Regions
                    regions={chosen ? [chosen] : regions}
                    whole={!!chosen}
                    lands={book.teams(book.last)}
                    onChoose={chooseRegion}
                    onShow={(teamId) => board.current?.showTeam(teamId)}
                  />
                )}
                <OldTeams resting={scene.data.resting} firstYear={scene.data.firstYear} />
              </>
            )}
          </>
        )}
      </div>
    </StreamShell>
  )
}

/** The teams under the name of their region, which says how many of them are in the competition under way. */
function Regions({
  regions,
  whole,
  lands,
  onChoose,
  onShow,
}: {
  regions: SceneRegion[]
  /** Every team of the region, not only those that lead it. */
  whole: boolean
  /** The teams of the divided countries, which tell the order and the land of each. */
  lands: ReadonlyMap<string, MapTeam[]>
  onChoose: (region: string) => void
  /** Shows a team on the map. */
  onShow: (teamId: string) => void
}) {
  const { text, languageTag, eventName } = useStreamLocale()
  const { followed, follow } = useTeamFollows()
  if (!regions.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có đội nào thi đấu trong năm qua", "No team has played in the last year")}</h2>
      </div>
    )
  return regions.map((entry) => {
    const { region, event, inEvent, rows } = entry
    const shorts = listedShortNames(rows.map(({ team }) => team))
    const onMap = new Map((lands.get(region ?? "") ?? []).map((team) => [team.id, team]))
    const rankOf = (row: SceneRow) => onMap.get(row.team.id)?.rank ?? Infinity
    const leading = whole || !region ? rows : leadingRows(entry)
    // Those the map does not know keep their order after the others.
    const shown = [...leading].sort((a, b) => (rankOf(a) === rankOf(b) ? 0 : rankOf(a) - rankOf(b)))
    const name = region ? competitionRegionName(region, languageTag) : text("Chưa rõ khu vực", "Region unknown")
    return (
      <section key={region ?? "none"} className="tp-region" aria-label={name}>
        <h2>
          <RegionMark code={region} size={18} />
          {name}
          {event && (
            <small>
              {text(
                `${inEvent} đội dự ${eventName(shortCompetitionName(event))}`,
                `${inEvent} ${inEvent === 1 ? "team" : "teams"} in ${eventName(shortCompetitionName(event))}`,
              )}
            </small>
          )}
        </h2>
        <ul className="tp-teams">
          {shown.map((row) => {
            const { id, name } = row.team
            const following = followed?.has(id) ?? false
            const own = onMap.get(id)
            return (
              <SceneTeamCard
                key={id}
                row={row}
                short={shorts.get(id)!}
                named={row.view === event}
                land={own && <LandShare name={name} share={own.share} onShow={() => onShow(id)} />}
                follow={
                  followed && (
                    <FollowPlus
                      quiet
                      name={name}
                      following={following}
                      busy={follow.isPending && follow.variables.teamId === id}
                      onToggle={(next) => follow.mutate({ teamId: id, following: next })}
                    />
                  )
                }
              />
            )
          })}
        </ul>
        {shown.length < rows.length && region && (
          <button type="button" className="cp-button tp-more" onClick={() => onChoose(region)}>
            {text(`Xem cả ${rows.length} đội ${name}`, `See all ${rows.length} teams of ${name}`)}
          </button>
        )}
      </section>
    )
  })
}

/** Cards of the teams on their way, as tall as they will be. */
function Skeleton() {
  const { text } = useStreamLocale()
  return (
    <div className="tp-region" role="status" aria-label={text("Đang tải các đội", "Loading the teams")}>
      <span className="hub-skeleton tp-ghost-name" />
      <div className="tp-teams">
        {Array.from({ length: 8 }, (_, at) => (
          <span key={at} className="hub-skeleton tp-ghost" />
        ))}
      </div>
    </div>
  )
}
