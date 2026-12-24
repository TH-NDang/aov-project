import { useNavigate, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { competitionStatusLabels, dayRange } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion } from "../../../lib/champion-model"
import { competitionStatus } from "../../../lib/competition-model"
import { circuitIdOf, seasonRows, type SeasonRow } from "../../../lib/directory-model"
import { seasonName, shortCompetitionName } from "../../../lib/season-name"
import { competitionCardsQuery } from "../../../lib/tournament-api"
import { useRestOpen } from "../../../lib/use-rest-open"
import { useTeamWord } from "../../../lib/use-team-word"
import { Tip } from "../../../components/stream-tip"

/** Keeps the chevron on the line of the last word before it. */
const WORD_JOINER = "\u2060"

/**
 * The name of the competition being read, which opens the list of its circuit's seasons. Choosing one keeps the part of
 * the page that is open. A competition outside any circuit has nothing to choose: its name stands alone. `bare` is the
 * way to the list alone, a chevron after a name written out already, on the line that name ends on.
 */
export function SeasonSwitch({ view, bare = false }: { view: CompetitionView; bare?: boolean }) {
  const { text, eventName } = useStreamLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const rest = useRestOpen()
  // The seasons are read when they are asked for.
  const catalog = useQuery({ ...competitionCardsQuery, enabled: rest.open })
  const circuit = circuitIdOf(view)
  const { tournament } = view.content
  // The page's head names it whole just below; the bar above it keeps it short.
  const short = eventName(shortCompetitionName(view))
  if (!circuit)
    return bare ? null : (
      <Tip label={tournament.name} cut>
        <span>{short}</span>
      </Tip>
    )
  const name = view.content.circuit?.name
  const rows = seasonRows((catalog.data ?? []).filter((item) => circuitIdOf(item) === circuit))
  const tab = params.get("tab")
  const menu = (
    <DropdownMenu modal={false} open={rest.open} onOpenChange={rest.onOpenChange}>
      {/* The tip goes round the trigger: inside it, it would keep the press and the pointer from the menu. */}
      <Tip
        label={bare ? text("Chọn mùa khác", "Another season") : short !== tournament.name ? tournament.name : undefined}
        disabled={rest.open}
      >
        <DropdownMenuTrigger asChild {...rest.trigger}>
          <button
            type="button"
            className={bare ? "wy-season" : "wy-switch"}
            aria-label={text(
              `${eventName(tournament.name)}, chọn mùa khác`,
              `${eventName(tournament.name)}, choose another season`,
            )}
          >
            {!bare && <span>{short}</span>}
            <StreamIcon name="chevronRight" size={bare ? 16 : 14} />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="hub-popover wy-menu"
        drawerTitle={text("Chọn mùa giải", "Choose a season")}
        {...rest.content}
      >
        {rows.length ? (
          rows.map((row) => (
            <DropdownMenuItem
              key={row.view.id}
              className="hub-menu-item"
              onSelect={() => void navigate(`/competitions/${row.view.id}${tab ? `?tab=${tab}` : ""}`)}
            >
              <SeasonChoice row={row} circuit={name} current={row.view.id === view.id} />
            </DropdownMenuItem>
          ))
        ) : (
          <p className="wy-menu-wait" role="status">
            {catalog.isError
              ? text("Chưa tải được các mùa giải.", "The seasons could not be loaded.")
              : text("Đang tải các mùa giải…", "Loading the seasons…")}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
  if (!bare) return menu
  return (
    <span className="wy-season-tail">
      {WORD_JOINER}
      {menu}
    </span>
  )
}

/** A season in the list: its champion's logo, its name and who won it or when it is. */
function SeasonChoice({
  row: { view, part },
  circuit,
  current,
}: {
  row: SeasonRow
  circuit?: string
  current: boolean
}) {
  const { text, eventName } = useStreamLocale()
  const worded = useTeamWord()
  const { tournament } = view.content
  const status = competitionStatus(view.content)
  const won = status === "FINISHED" && !part ? competitionChampion(view) : null
  const days = dayRange(tournament.startsOn, tournament.endsOn, text("Chờ lịch", "To be scheduled"))
  return (
    <span className="wy-menu-row" data-part={part || undefined}>
      {!part &&
        (won ? (
          <StreamImage src={won.winner.logoUrl} darkSrc={won.winner.logoDarkUrl} logo name={won.winner.name} />
        ) : (
          <i aria-hidden="true" />
        ))}
      <span>
        <b>{eventName(seasonName(tournament.name, circuit))}</b>
        {!part && (
          <small>
            {won
              ? text(`${worded(won.winner)} vô địch`, `Won by ${worded(won.winner)}`)
              : status && status !== "FINISHED"
                ? `${competitionStatusLabels()[status]}, ${days}`
                : days}
          </small>
        )}
      </span>
      {current && <StreamIcon name="check" size={16} />}
    </span>
  )
}
