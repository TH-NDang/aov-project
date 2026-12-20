import type { MouseEvent } from "react"
import { Link } from "react-router"
import { HoverCard, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { PeekCorner } from "../../../components/peek-corner"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway, matchWinner } from "../../../lib/competition-model"
import { competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import { matchClock } from "../../../lib/match-time"
import { MatchPeekCard } from "./match-peek"
import { Tip } from "../../../components/stream-tip"
import "./swiss-match.css"

/** Opens a match in the sheet; `from` is the line pressed, where the focus goes back once the sheet closes. */
export type SwissPeek = (entry: CompetitionMatch, from: HTMLElement) => void

/** A side of a match line: the team's logo and short name, or a blank while it is still to be drawn. */
function Side({ side }: { side: MatchSide }) {
  return (
    <span
      className="tn-swiss-side"
      data-side={side.side}
      data-won={side.won || undefined}
      data-lost={side.lost || undefined}
    >
      {side.teamId ? (
        <>
          <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.fullName} />
          <Tip label={side.fullName} cut>
            <b>{side.name}</b>
          </Tip>
        </>
      ) : (
        <i className="tn-swiss-blank" aria-hidden="true" />
      )}
    </span>
  )
}

/**
 * A match of a group as a line of the sheet: its two teams, or a blank for each side still to be drawn, and between them
 * the score once there is one, LIVE while it is on, else its hour where it has one. The whole line leads to the match;
 * pointing at it shows the match at a glance beside it, and on a phone a tap opens that in a sheet (`onPeek`). While a
 * team is followed, its matches keep their colours and the others step back.
 */
export function SwissMatch({
  entry,
  now,
  followed,
  onPeek,
}: {
  entry: CompetitionMatch
  now: number
  followed: string | null
  onPeek?: SwissPeek
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const won = matchWinner(entry)
  const live = !won && matchUnderway(entry, now)
  const start = Date.parse(entry.match.scheduledAt ?? "")
  const scored = entry.result?.scoreA != null && entry.result.scoreB != null
  const state = scored ? "score" : live ? "live" : Number.isNaN(start) ? "open" : "time"
  const [a, b] = matchSides(entry, languageTag)
  // Each side's score on its own, so the one that won can show it.
  const middle = scored ? (
    <>
      <b data-won={a.won || undefined}>{entry.result!.scoreA}</b>–
      <b data-won={b.won || undefined}>{entry.result!.scoreB}</b>
    </>
  ) : live ? (
    "LIVE"
  ) : Number.isNaN(start) ? (
    "vs"
  ) : (
    matchClock(start, timeZone, languageTag)
  )
  const drawn = !!(a.teamId || b.teamId)
  const follow = followed ? (a.teamId === followed || b.teamId === followed ? "on" : "off") : undefined
  const peek = (event: MouseEvent) => {
    if (!onPeek || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    onPeek(entry, event.currentTarget as HTMLElement)
  }
  const line = (
    <Link
      to={competitionMatchHref(entry.competition.id, entry.match.key)}
      onClick={peek}
      aria-haspopup={onPeek ? "dialog" : undefined}
      className="tn-swiss-match"
      data-live={live || undefined}
      data-open={!drawn || undefined}
      data-follow={follow}
      aria-label={drawn ? undefined : text("Trận chưa bốc cặp", "Match not drawn yet")}
    >
      <Side side={a} />
      <span className="tn-swiss-score" data-state={state}>
        {middle}
      </span>
      <Side side={b} />
      <PeekCorner />
    </Link>
  )
  if (onPeek) return <li>{line}</li>
  return (
    <li>
      <HoverCard openDelay={280} closeDelay={120}>
        <HoverCardTrigger asChild>{line}</HoverCardTrigger>
        <MatchPeekCard entry={entry} offset={14} />
      </HoverCard>
    </li>
  )
}
