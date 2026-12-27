import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { regionOfCountry } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeadingHelp } from "../../../components/heading-help"
import { PeopleKinds } from "../../../components/people-kinds"
import { RegionChips } from "../../../components/region-chips"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { TEAM_MAP_PATH } from "../../../lib/people-lists"
import { teamMapMeta } from "../../../lib/seo/page-meta"
import { competitionCardsQuery, competitionSceneQuery } from "../../../lib/tournament-api"
import { useHomeRegion } from "../../../lib/use-home-region"
import { useNow } from "../../../lib/use-now"
import { TeamCard } from "../components/team-card"
import { TeamMap, type TeamMapHandle } from "../components/team-map"
import { TeamRanks } from "../components/team-ranks"
import { usePlans } from "../components/use-plans"
import { YearStrip } from "../components/year-strip"
import { isLandCode, LAND_CODES } from "../../../lib/team-influence.ts"
import { planBook } from "../model/plan-book"
import "./team-map-page.css"

const DAY = 24 * 60 * 60 * 1000
/** The countries in the order the regions are named everywhere. */
const LANDS_IN_ORDER = ["VN", "TH", "TW", "ID"]

/** What covers the map: the years along its foot, the buttons at its right, and the card of a team on a wide page. */
const FREE = { top: 16, right: 16, bottom: 64, left: 16 }
const BESIDE_CARD = { ...FREE, left: 356 }
/**
 * On a phone a team's sheet takes at most this much of the screen (.tm-sheet), and the map ends 140 pixels above its
 * lower edge (.tm-map).
 */
const SHEET = 0.52
const aboveSheet = () => ({ ...FREE, bottom: Math.round(window.innerHeight * SHEET) - 140 + FREE.top })

/**
 * The map of the scene: each country in its real shape, divided among its teams by the influence their results give
 * them, for now or for the end of a year gone by. The country, the year and the open team live in the URL.
 */
export function TeamMapPage() {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const scene = useQuery(competitionSceneQuery)
  const cards = useQuery(competitionCardsQuery)
  const today = Math.floor(useNow() / DAY)
  const book = useMemo(
    () => (scene.data && cards.data ? planBook(cards.data, scene.data, (today + 1) * DAY - 1) : null),
    [scene.data, cards.data, today],
  )
  // Without a country in the address the map opens on the reader's own, where it is one of the divided ones.
  const home = useHomeRegion()
  const asked = params.get("region")
  const region = asked ? regionOfCountry(asked) : home
  const land = region === undefined ? undefined : isLandCode(region) ? region : null
  const askedYear = Number(params.get("year"))
  const year = book ? (book.years.includes(askedYear) ? askedYear : book.last) : null
  const plans = usePlans(book, year)
  const lands = book && year ? book.teams(year) : null
  const chosen = params.get("team")
  const team = lands && chosen ? [...lands.values()].flat().find(({ id }) => id === chosen) : undefined
  const map = useRef<TeamMapHandle>(null)
  const open = !!team
  const insets = useMemo(() => (!open ? FREE : compact ? aboveSheet() : BESIDE_CARD), [open, compact])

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
  const setYear = useCallback(
    (next: number) => change({ year: next === book?.last ? null : String(next) }),
    [book, change],
  )
  const showLand = (code: string) => {
    const next = isLandCode(code) ? code : null
    change({ region: next ?? "all", team: null })
    map.current?.showLand(next)
  }
  const choose = (teamId: string | null) => change({ team: teamId })
  const chooseFromList = (teamId: string | null) => {
    choose(teamId)
    if (!teamId) return
    // On a phone the list is under the map, which then comes back into view over the team's sheet.
    if (compact) window.scrollTo({ top: 0, behavior: "smooth" })
    map.current?.showTeam(teamId)
  }
  // A team opened by the address alone, as from a shared link, is brought into view once its land is known.
  const [linked, setLinked] = useState(chosen)
  useEffect(() => {
    if (!linked || plans.size < LAND_CODES.length) return
    map.current?.showTeam(linked)
    setLinked(null)
  }, [linked, plans])

  const failed = (scene.isError && !scene.data) || (cards.isError && !cards.data)
  const card = team && (
    <TeamCard
      key={team.id}
      team={team}
      of={lands!.get(team.land)!.length}
      sheet={compact}
      onClose={() => choose(null)}
    />
  )
  return (
    <StreamShell>
      <StreamHead {...teamMapMeta(text)} />
      <div className="cp-container tm-page">
        <header className="pp-head">
          <PeopleKinds path={TEAM_MAP_PATH} />
          <RegionChips regions={LANDS_IN_ORDER} value={land ?? "all"} onChange={showLand} className="pp-chips" />
        </header>
        {failed ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được bản đồ", "The map could not be loaded")}</h2>
            <button
              type="button"
              className="cp-button"
              onClick={() => void Promise.all([scene.refetch(), cards.refetch()])}
            >
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : (
          <div className="tm-board">
            <section className="tm-map" aria-label={text("Bản đồ", "Map")} data-waiting={plans.size ? undefined : ""}>
              <TeamMap
                plans={plans}
                chosen={team?.id ?? null}
                onChoose={choose}
                land={land}
                insets={insets}
                handle={map}
              />
              <div className="tm-help">
                <HeadingHelp>
                  {text(
                    "Hạng 1 đến 4 ở các giải giúp đội mở rộng lãnh thổ: giải bậc càng cao càng nhiều, cứ 8 tháng giảm một nửa, sau ba năm thì hết. Nước có ít thành tích thì còn đất trống. Vị trí trong nước chỉ để sắp xếp, không phải trụ sở của đội.",
                    "Places 1 to 4 at tournaments give a team land: more at a higher tier, half as much with every eight months gone by, none after three years. A country with few such places keeps unclaimed land. Where a team stands in its country is only an arrangement, not its home.",
                  )}
                </HeadingHelp>
              </div>
              {!compact && card}
              <div className="tm-zoom">
                <button type="button" aria-label={text("Phóng to", "Zoom in")} onClick={() => map.current?.zoom(1.8)}>
                  <StreamIcon name="plus" size={18} />
                </button>
                <button
                  type="button"
                  aria-label={text("Thu nhỏ", "Zoom out")}
                  onClick={() => map.current?.zoom(1 / 1.8)}
                >
                  <i aria-hidden="true" />
                </button>
              </div>
              {book && year && <YearStrip years={book.years} year={year} onChange={setYear} />}
            </section>
            {compact && card}
            <TeamRanks
              lands={lands}
              land={land ?? null}
              chosen={team?.id ?? null}
              onLand={showLand}
              onChoose={chooseFromList}
            />
          </div>
        )}
      </div>
    </StreamShell>
  )
}
