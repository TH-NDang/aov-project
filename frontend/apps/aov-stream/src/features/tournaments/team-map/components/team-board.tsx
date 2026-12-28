import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeadingHelp } from "../../../../components/heading-help"
import { StreamIcon } from "../../../../components/stream-icon"
import { useStreamLocale } from "../../../../components/stream-locale"
import type { PlanBook } from "../model/plan-book"
import { LAND_CODES, type LandCode } from "../model/team-influence.ts"
import { TeamCard } from "./team-card"
import { TeamMap, type TeamMapHandle } from "./team-map"
import { TeamRanks } from "./team-ranks"
import { usePlans } from "./use-plans"
import { YearStrip } from "./year-strip"
import "./team-board.css"

/** What covers the map: the years along its foot, the buttons at its right, and the card of a team on a wide page. */
const FREE = { top: 16, right: 16, bottom: 64, left: 16 }
const BESIDE_CARD = { ...FREE, left: 380 }
/**
 * On a phone a team's sheet takes at most this much of the screen (.tm-sheet), and the map ends this many pixels above
 * its lower edge (.tm-map).
 */
const SHEET = 0.6
const UNDER_MAP = 194
const aboveSheet = () => ({ ...FREE, bottom: Math.round(window.innerHeight * SHEET) - UNDER_MAP + FREE.top })

/** What the page asks of the board from outside it. */
export type TeamBoardHandle = {
  showLand: (code: LandCode | null) => void
  /** Opens a team and brings its land into view. */
  showTeam: (teamId: string) => void
}

/**
 * The map of the scene: each country in its real shape, divided among its teams by the influence their results give
 * them, for now or for the end of a year gone by, with the list of its teams beside it. The page keeps the country, the
 * year and the open team in its address.
 */
export function TeamBoard({
  book,
  year,
  land,
  chosen,
  onLand,
  onYear,
  onTeam,
  handle,
}: {
  book: PlanBook | null
  year: number | null
  /** The country on show, null for all of them; undefined until it is known. */
  land: LandCode | null | undefined
  chosen: string | null
  onLand: (code: string) => void
  onYear: (year: number) => void
  onTeam: (teamId: string | null) => void
  handle: Ref<TeamBoardHandle>
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const plans = usePlans(book, year, land)
  const lands = book && year ? book.teams(year) : null
  const team = lands && chosen ? [...lands.values()].flat().find(({ id }) => id === chosen) : undefined
  const map = useRef<TeamMapHandle>(null)
  const open = !!team
  const insets = useMemo(() => (!open ? FREE : compact ? aboveSheet() : BESIDE_CARD), [open, compact])

  const showTeam = useCallback(
    (teamId: string) => {
      onTeam(teamId)
      // The map may be above what the reader pressed, as over the list of a phone.
      window.scrollTo({ top: 0, behavior: "smooth" })
      map.current?.showTeam(teamId)
    },
    [onTeam],
  )
  useImperativeHandle(handle, () => ({ showLand: (code) => map.current?.showLand(code), showTeam }), [showTeam])
  // A team opened by the address alone, as from a shared link, is brought into view once its land is known.
  const [linked, setLinked] = useState(chosen)
  useEffect(() => {
    if (!linked || plans.size < LAND_CODES.length) return
    map.current?.showTeam(linked)
    setLinked(null)
  }, [linked, plans])

  const card = team && book && year && (
    <TeamCard
      key={`${team.id}:${year}`}
      team={team}
      of={lands!.get(team.land)!.length}
      until={year === book.last ? null : year}
      roster={book.rosterOf(team, year)}
      sheet={compact}
      onClose={() => onTeam(null)}
    />
  )
  return (
    <div className="tm-board">
      <section className="tm-map" aria-label={text("Bản đồ", "Map")}>
        <TeamMap plans={plans} chosen={team?.id ?? null} onChoose={onTeam} land={land} insets={insets} handle={map} />
        <div className="tm-help">
          <HeadingHelp label={text("Cách tính lãnh thổ", "How land is worked out")}>
            {text(
              "Chỉ tính thành tích trong ba năm, không phải tổng số lần vô địch từ trước tới nay. Hạng 1 đến 4 giúp đội mở rộng lãnh thổ: giải càng lớn góp càng nhiều, cứ 8 tháng phần góp giảm một nửa. Nước có ít thành tích thì còn đất trống. Vị trí trong nước chỉ để sắp xếp, không phải trụ sở của đội.",
              "Only results of three years count, not every title ever won. Places 1 to 4 give a team land: more at a bigger tournament, half as much with every eight months gone by. A country with few such places keeps unclaimed land. Where a team stands in its country is only an arrangement, not its home.",
            )}
          </HeadingHelp>
        </div>
        {!compact && card}
        <div className="tm-zoom">
          <button type="button" aria-label={text("Phóng to", "Zoom in")} onClick={() => map.current?.zoom(1.8)}>
            <StreamIcon name="plus" size={18} />
          </button>
          <button type="button" aria-label={text("Thu nhỏ", "Zoom out")} onClick={() => map.current?.zoom(1 / 1.8)}>
            <i aria-hidden="true" />
          </button>
        </div>
        {book && year && <YearStrip years={book.years} year={year} onChange={onYear} />}
      </section>
      {compact && card}
      {/* On a phone the cards under the map are the list of the teams of now, each with its land. */}
      {(!compact || (book && year !== book.last)) && (
        <TeamRanks
          lands={lands}
          land={land ?? null}
          chosen={team?.id ?? null}
          onLand={onLand}
          onChoose={(teamId) => (teamId ? showTeam(teamId) : onTeam(null))}
        />
      )}
    </div>
  )
}
