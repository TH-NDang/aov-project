import { useMemo } from "react"
import { Link, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { regionOfCountry, type SceneVoice } from "@aov/community-contracts"
import { FollowPlus } from "../../../components/follow-plus"
import { PeopleKinds } from "../../../components/people-kinds"
import { RegionMark } from "../../../components/region-mark"
import { StreamHead } from "../../../components/stream-head"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { participantPath } from "../../../lib/participant-model"
import { TEAMS_PATH } from "../../../lib/people-lists"
import { leadingRows, sceneRegions, type SceneRegion } from "../../../lib/scene-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { useTeamFollows } from "../../../lib/team-follows"
import { competitionCardsQuery, competitionSceneQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { OldTeams } from "../components/old-teams"
import { RegionChips } from "../../../components/region-chips"
import { SceneTeamCard } from "../components/scene-team"
import "./teams-page.css"

/**
 * Who plays now, team by team: each with the roster it registered last, where it stands and who coaches it, by region.
 * All regions together show the teams of the competition under way first; one region shows all of its teams. The voices
 * of the broadcasts follow, and the teams that have not played for a year are searched for at the end. The region
 * lives in the URL.
 */
export function TeamsPage() {
  const { text } = useStreamLocale()
  const [params, setParams] = useSearchParams()
  const asked = regionOfCountry(params.get("region"))
  const now = useNow()
  const scene = useQuery(competitionSceneQuery)
  const cards = useQuery(competitionCardsQuery)
  const regions = useMemo(
    () => (scene.data ? sceneRegions(scene.data, cards.data ?? [], now) : []),
    [scene, cards, now],
  )
  const chosen = regions.find(({ region }) => region && region === asked)
  const choose = (region: string) => setParams(region === "all" ? {} : { region }, { replace: true })
  return (
    <StreamShell>
      <StreamHead
        title={text(`Đội và tuyển thủ — ${STREAM_SITE_NAME}`, `Teams and players — ${STREAM_SITE_NAME}`)}
        description={text(
          "Các đội Liên Quân Mobile đang thi đấu: đội hình, huấn luyện viên và trận sắp tới.",
          "The Arena of Valor teams that play now: rosters, coaches and next matches.",
        )}
      />
      <div className="cp-container pp-page">
        <header className="pp-head">
          <PeopleKinds path={TEAMS_PATH} />
          <RegionChips
            regions={regions.flatMap(({ region }) => region ?? [])}
            value={chosen?.region ?? "all"}
            onChange={choose}
            className="pp-chips"
          />
        </header>
        {scene.isPending || cards.isPending ? (
          <Skeleton />
        ) : scene.isError && !scene.data ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button type="button" className="cp-button" onClick={() => void scene.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : (
          <>
            <Regions regions={chosen ? [chosen] : regions} whole={!!chosen} onChoose={choose} />
            {!chosen && <Voices voices={scene.data.voices} />}
            <OldTeams resting={scene.data.resting} firstYear={scene.data.firstYear} />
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
  onChoose,
}: {
  regions: SceneRegion[]
  /** Every team of the region, not only those that lead it. */
  whole: boolean
  onChoose: (region: string) => void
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
    const shown = whole || !region ? rows : leadingRows(entry)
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
            return (
              <SceneTeamCard
                key={id}
                row={row}
                named={row.view === event}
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

/** Those heard and seen on the broadcasts of the last year, the latest first. */
function Voices({ voices }: { voices: SceneVoice[] }) {
  const { text } = useStreamLocale()
  if (!voices.length) return null
  return (
    <section className="tp-voices" aria-labelledby="tp-voices">
      <h2 id="tp-voices">{text("Bình luận và dẫn chương trình", "Casters and hosts")}</h2>
      <ul>
        {voices.map(({ id, name }) => (
          <li key={id}>
            <Link to={participantPath({ kind: "PERSON", id })}>{name}</Link>
          </li>
        ))}
      </ul>
    </section>
  )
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
