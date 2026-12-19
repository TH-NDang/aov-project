import { useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { Link } from "react-router"
import { Popover, PopoverAnchor, PopoverContent } from "@aov/ui/components/popover"
import { calendarDaysBetween, dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { Abbr } from "../../../components/abbr"
import { MatchStatus } from "../../../components/match-card"
import { PeekCorner } from "../../../components/peek-corner"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { roundWeight, type BracketNode } from "../../../lib/bracket-model"
import { matchUnderway } from "../../../lib/competition-model"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { dayDistance, dayMonth, dayMonthInZone, matchClock, NEAR_DAYS } from "../../../lib/match-time"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import type { TablePlace } from "../../../lib/place-zones"
import { useNow } from "../../../lib/use-now"
import { CardArrow } from "./card-arrow"
import { MatchPeek } from "./match-peek"
import "./bracket-node.css"

/**
 * When a match is played, as a card under a heading that names its days says it: the hour alone where the heading has a
 * single day, the hour and the day otherwise, the day alone before the hour is known.
 */
function When({ entry, oneDay }: { entry: CompetitionMatch; oneDay: boolean }) {
  const { languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  const at = Date.parse(entry.match.scheduledAt ?? "")
  const state = matchState(entry, now)
  if (matchUnderway(entry, now) || state === "PENDING" || (Number.isNaN(at) && !entry.match.day))
    return <MatchStatus entry={entry} />
  // A day within a week reads by how far off it is ("tomorrow", "in 3 days"), a later one by its date.
  const day = (apart: number, date: string) =>
    Math.abs(apart) <= NEAR_DAYS ? dayDistance(apart, languageTag).toLocaleLowerCase(languageTag) : date
  if (Number.isNaN(at)) {
    const apart = calendarDaysBetween(dayKeyInZone(now, timeZone), entry.match.day!, "UTC")
    const words = day(apart, dayMonth(entry.match.day!, languageTag))
    return <>{words.charAt(0).toLocaleUpperCase(languageTag) + words.slice(1)}</>
  }
  if (oneDay) return <MatchStatus entry={entry} dayNamed />
  const date = day(calendarDaysBetween(now, at, timeZone), dayMonthInZone(at, timeZone, languageTag))
  return <>{`${matchClock(at, timeZone, languageTag)}, ${date}`}</>
}

/** An open side fed by another match, named by that match's number as the organizer's sheet does: "Winner M1". */
function fedBy(entry: CompetitionMatch, side: "a" | "b", numbers: Map<string, number>, english: boolean) {
  const slot = entry.match[side]
  const number = slot.matchKey ? numbers.get(slot.matchKey) : undefined
  if (number == null || (slot.type !== "WINNER" && slot.type !== "LOSER")) return undefined
  return slot.type === "WINNER"
    ? `${english ? "Winner" : "Thắng"} M${number}`
    : `${english ? "Loser" : "Thua"} M${number}`
}

function Team({
  team,
  active,
  place,
  label,
  crowned,
  kept,
  onFollow,
}: {
  team: MatchSide
  active: boolean
  place?: TablePlace
  /** What an open side is called in place of its own words. */
  label?: string
  /** Whether it won the final, so the bracket's title. */
  crowned?: boolean
  /** The team whose way is kept lit. */
  kept: string | null
  /** Keeps a team's way lit, or lets it go, from the place pressed; without it a team's place is not pressed. */
  onFollow?: (team: string | null, from: Element) => void
}) {
  const { text } = useStreamLocale()
  const id = team.known ? team.teamId : null
  const who = (
    <>
      {team.known ? (
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      ) : (
        <span className="tn-node-blank" aria-hidden="true" />
      )}
      <span className="tn-node-name" title={team.fullName}>
        {place && (
          <small>
            <Abbr
              inside
              short={
                <>
                  <span aria-hidden="true">{place.group ?? "#"}</span>
                  {place.place}
                </>
              }
              long={
                place.group
                  ? text(`Hạng ${place.place} bảng ${place.group}`, `Group ${place.group}, place ${place.place}`)
                  : text(`Hạng ${place.place}`, `Place ${place.place}`)
              }
              more={text(
                "Thứ hạng của đội ở giai đoạn trước, mang vào nhánh đấu.",
                "Where the team finished in the stage before the bracket.",
              )}
            />{" "}
          </small>
        )}
        {(!team.known && label) || team.brief}
        {crowned && (
          <span className="tn-node-crown" title={text("Vô địch", "Champion")}>
            <StreamIcon name="trophy" size={13} />
            <span className="sr-only">{text("Vô địch", "Champion")}</span>
          </span>
        )}
      </span>
    </>
  )
  return (
    <span
      className="tn-node-team"
      data-active={active || undefined}
      data-won={team.won || undefined}
      data-lost={team.lost || undefined}
      data-open={!team.known || undefined}
    >
      {id && onFollow ? (
        <button
          type="button"
          className="tn-node-who"
          data-team={id}
          aria-pressed={kept === id}
          aria-label={text(`Đường đi của ${team.fullName}`, `${team.fullName}'s way`)}
          onClick={(event) => onFollow(kept === id ? null : id, event.currentTarget)}
        >
          {who}
        </button>
      ) : (
        <span className="tn-node-who" data-team={id ?? undefined}>
          {who}
        </span>
      )}
      {team.score != null && <b>{team.score}</b>}
    </span>
  )
}

/**
 * A match of a bracket. Each team has a place of its own on the card, its logo and name bounded: pointing at it lights
 * the team's way through the bracket, and pressing it keeps the way lit, which is how a phone sees a way. Pressing the
 * rest of the card shows the match at a glance beside it, or on a phone in a sheet (`onPeek`), where the way on to the
 * match's page is. The match's link lies under the whole card for keys; a press with a key held follows it.
 */
export function BracketMatch({
  node,
  place,
  team,
  stop,
  anchor,
  places,
  numbers,
  oneDay,
  onPeek,
  kept,
  onFollow,
}: {
  node: BracketNode
  /** Where its card stands in the drawing. */
  place: CSSProperties
  /** The team whose way is lit. */
  team: string | null
  /** Which match of that team's way this is, from 1. */
  stop?: number
  /** The name its round goes by inside the page. */
  anchor: string
  /** The place in the table before of the teams that play their first match here. */
  places?: Map<string, TablePlace>
  /** The numbers of the bracket's matches, which name this one and the matches that feed it. */
  numbers: Map<string, number>
  /** Whether the heading of its round names a single day, so the card gives the hour alone. */
  oneDay: boolean
  /** Opens the match in the sheet; `from` is the card pressed, where the focus goes back. */
  onPeek?: (entry: CompetitionMatch, from: HTMLElement) => void
  /** The team whose way is kept lit. */
  kept: string | null
  /** Keeps a team's way lit, or lets it go, from the place pressed; without it a team's place is not pressed. */
  onFollow?: (team: string | null, from: Element) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const { entry } = node
  const sides = matchSides(entry, languageTag)
  const number = numbers.get(entry.match.key)
  const [open, setOpen] = useState(false)
  const self = useRef<HTMLAnchorElement>(null)
  const peek = (event: MouseEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    if (onPeek) onPeek(entry, self.current!)
    else setOpen(true)
  }
  const names = sides.map((side) => side.brief).join(" – ")
  const card = (
    <div
      // A press on a word drawn over the link, such as the match's number, opens the glance as the link does.
      onClick={(event) => !(event.target as Element).closest("a, button") && peek(event)}
      className="tn-node"
      style={place}
      data-round={anchor}
      data-live={matchUnderway(entry, now) || undefined}
      data-weight={roundWeight(node.round) ?? undefined}
      data-on={(team != null && sides.some((side) => side.teamId === team)) || undefined}
    >
      <Link
        ref={self}
        onClick={peek}
        className="tn-node-open"
        aria-haspopup="dialog"
        aria-expanded={onPeek ? undefined : open}
        aria-label={text(`Xem nhanh trận ${names}`, `${names} at a glance`)}
        to={competitionMatchHref(entry.competition.id, entry.match.key)}
      >
        <PeekCorner />
      </Link>
      <span className="tn-node-head">
        <span>
          <When entry={entry} oneDay={oneDay} />
        </span>
        {number != null && (
          <b className="tn-node-code">
            <Abbr inside short={`M${number}`} long={text(`Trận số ${number}`, `Match ${number}`)} />
          </b>
        )}
      </span>
      {sides.map((side) => (
        <Team
          key={side.side}
          team={side}
          active={team != null && side.teamId === team}
          place={side.teamId ? places?.get(side.teamId) : undefined}
          label={fedBy(entry, side.side, numbers, languageTag.startsWith("en"))}
          crowned={side.won && roundWeight(node.round) === "final"}
          kept={kept}
          onFollow={onFollow}
        />
      ))}
      {stop != null && (
        <span className="tn-node-stop" aria-hidden="true">
          {stop}
        </span>
      )}
    </div>
  )
  if (onPeek) return card
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>{card}</PopoverAnchor>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={14}
        collisionPadding={12}
        className="tn-peek-card"
        aria-label={text("Xem nhanh trận đấu", "Match at a glance")}
        tabIndex={-1}
        // The glance itself takes the focus, so that no tip of a word in it opens on its own.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus({ preventScroll: true })
        }}
        // The card is not the popover's trigger, so the focus is sent back to it by hand.
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          self.current?.focus({ preventScroll: true })
        }}
      >
        <CardArrow pressed />
        <MatchPeek entry={entry} />
      </PopoverContent>
    </Popover>
  )
}
