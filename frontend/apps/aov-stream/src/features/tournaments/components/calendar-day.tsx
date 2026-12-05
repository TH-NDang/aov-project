import {
  useEffect,
  useRef,
  type ComponentProps,
  type Dispatch,
  type KeyboardEvent,
  type PointerEvent,
  type SetStateAction,
} from "react"
import { PopoverArrow } from "@aov/ui/components/popover"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { formatCalendarDate, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { unpairedOnDay } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { startsOnAnotherDay } from "../../../lib/schedule-days"
import { MatchRow } from "./match-row"
import "./calendar-day.css"

/** How long a mouse rests on a day before its card opens, and how long the card waits for the mouse to come back. */
const OPEN_DELAY = 280
const CLOSE_DELAY = 250

/** A day of the calendar in words: its weekday and its date, such as "Saturday 05/12". */
const calendarDayName = (day: string, languageTag: string) =>
  `${formatCalendarDate(day, { weekday: "long" }, languageTag)} ${dayMonth(day, languageTag)}`

/**
 * The matches of a day of the calendar: a row each for those with an hour or a team, then for each stage one line that
 * counts the matches of the day still waiting for their pairings. An hour that falls on another day for the reader says
 * that day too. `glance` shows a match at a glance before its page, where no card holds the list already.
 */
function DayMatches({ day, entries, glance }: { day: string; entries: CompetitionMatch[]; glance: boolean }) {
  const { text } = useStreamLocale()
  const zone = useUserTimeZone()
  const { undecided, rest } = unpairedOnDay(entries, "stage")
  return (
    <div className="tn-fixtures">
      {rest.map((entry) => (
        <MatchRow
          key={entry.match.key}
          entry={entry}
          glance={glance}
          dated={startsOnAnotherDay(entry, day, zone)}
          longRound
        />
      ))}
      {undecided.map(({ entry, count }) => {
        const stage = entry.competition.content.plan.stages.find(({ code }) => code === entry.match.stageCode)
        return (
          <p key={entry.match.stageCode} className="tn-cal-open">
            {stage && <strong>{stageName(stage.name)}</strong>}
            <span>
              {text(`${count} trận chờ xếp cặp`, `${count} ${count === 1 ? "match" : "matches"} to be paired`)}
            </span>
          </p>
        )
      })}
    </div>
  )
}

/**
 * Tab and Shift+Tab go round the stops of the card or sheet. Its own focus scope does that too, but it pauses while the
 * hour of a row, focused, shows its popup, and the last hour would then let focus out to the top of the page.
 */
function loopStops(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button, [tabindex]")].filter(
    (stop) => stop.tabIndex >= 0 && !stop.matches(":disabled") && stop.getClientRects().length > 0,
  )
  const [first, last] = [stops[0], stops.at(-1)]
  if (!first || !last || document.activeElement !== (event.shiftKey ? first : last)) return
  event.preventDefault()
  ;(event.shiftKey ? last : first).focus()
}

/** The day of the calendar that stands open, and whether a press opened it or a mouse only rests on it. */
export type OpenDay = { day: string; by: "press" | "hover" } | null

type CalendarDayProps = ComponentProps<"button"> & {
  day: string
  entries: CompetitionMatch[]
  opened: OpenDay
  onOpened: Dispatch<SetStateAction<OpenDay>>
}

/**
 * A day of the calendar with matches, as a button that opens them in place: a card under it on a wide screen, the
 * sheet on a phone. A press (a click, Enter, Space or a tap) opens it and takes focus to its first match; Escape or a
 * press elsewhere closes it, and Escape brings focus back to the day. On a wide screen a mouse resting on the day shows
 * the card too, without taking focus, until the pointer leaves both; a press on that card keeps it and goes into it.
 */
export function CalendarDay({ day, entries, opened, onOpened, children, ...button }: CalendarDayProps) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const open = opened?.day === day
  const hovered = open && opened.by === "hover"
  const card = useRef<HTMLDivElement>(null)
  const dayButton = useRef<HTMLButtonElement>(null)
  // The card the mouse opened leaves focus where it is, when it opens and when it closes.
  const quiet = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const later = (act: () => void, delay: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(act, delay)
  }
  // Only a mouse rests on a day; a touch or a pen presses it. A card opened by a press stays alone.
  const rest = (event: PointerEvent) => {
    if (compact || event.pointerType !== "mouse") return
    clearTimeout(timer.current)
    if (open || opened?.by === "press") return
    later(() => {
      quiet.current = true
      onOpened((last) => (last?.by === "press" ? last : { day, by: "hover" }))
    }, OPEN_DELAY)
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return
    clearTimeout(timer.current)
    if (hovered) later(() => onOpened((last) => (last?.day === day && last.by === "hover" ? null : last)), CLOSE_DELAY)
  }
  const focusIn = () => (card.current?.querySelector<HTMLElement>("a[href]") ?? card.current)?.focus()
  const name = calendarDayName(day, languageTag)
  const count = entries.length
  return (
    <Popover
      open={open}
      onOpenChange={(on) => {
        clearTimeout(timer.current)
        if (on) quiet.current = false
        onOpened((last) => (on ? { day, by: "press" } : last?.day === day ? null : last))
      }}
    >
      <PopoverTrigger asChild>
        <button
          ref={dayButton}
          type="button"
          {...button}
          onPointerEnter={rest}
          onPointerLeave={leave}
          onClick={(event) => {
            if (!hovered) return
            // A press on the card the mouse opened keeps it open, as if pressed open, and goes into it.
            event.preventDefault()
            clearTimeout(timer.current)
            quiet.current = false
            onOpened({ day, by: "press" })
            focusIn()
          }}
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent
        ref={card}
        className={compact ? undefined : "tn-cal-card"}
        side="bottom"
        // Clear of the band of the stage under the day, which the card would cover otherwise.
        sideOffset={28}
        collisionPadding={12}
        drawerTitle={name}
        aria-label={name}
        onOpenAutoFocus={(event) => {
          // Into the matches rather than onto the hour of the first one, which would open its own popup.
          event.preventDefault()
          if (!quiet.current) focusIn()
        }}
        onCloseAutoFocus={(event) => {
          if (quiet.current) event.preventDefault()
        }}
        onInteractOutside={(event) => {
          // A press on the day itself, as on the card its mouse opened, is not a press elsewhere: Escape then still
          // brings focus back to the day.
          if (dayButton.current?.contains(event.target as Node)) event.preventDefault()
        }}
        onPointerEnter={() => clearTimeout(timer.current)}
        onPointerLeave={leave}
        onKeyDown={loopStops}
      >
        {compact ? (
          <DayMatches day={day} entries={entries} glance />
        ) : (
          <>
            <PopoverArrow asChild width={20} height={10}>
              <svg className="tn-cal-card-arrow" viewBox="0 0 20 10" aria-hidden="true">
                <path d="M0 0 10 10 20 0" />
              </svg>
            </PopoverArrow>
            <header className="tn-cal-card-head">
              <strong>{name}</strong>
              <span>{text(`${count} trận`, `${count} ${count === 1 ? "match" : "matches"}`)}</span>
            </header>
            <div className="tn-cal-card-list">
              <DayMatches day={day} entries={entries} glance={false} />
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
