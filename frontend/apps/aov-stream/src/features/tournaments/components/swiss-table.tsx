import type { CSSProperties } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { calendarDaysBetween, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { EntityPageLink } from "../../../components/go-link"
import { Glanced } from "../../../components/match-glance"
import { PeekCorner } from "../../../components/peek-corner"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { matchUnderway } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { competitionMatchHref } from "../../../lib/match-model"
import { matchClock } from "../../../lib/match-time"
import { meetingOutcome, type Meeting } from "../../../lib/meetings-model"
import { figures, meetingDay, meetingWords } from "../../../lib/meetings-words"
import { namesOf } from "../../../lib/question-words"
import { signed } from "../../../lib/standing-words"
import type { SwissCell, SwissRow, SwissTable as Table } from "../../../lib/swiss-table"
import { useNow } from "../../../lib/use-now"
import { MeetingsCrest } from "./meetings-crest"
import { useCellFocus } from "./meetings-focus"
import { stageAnchor } from "./standings-anchors"
import { Tip } from "../../../components/stream-tip"
import "./swiss-table.css"

type Focus = ReturnType<ReturnType<typeof useCellFocus>["cell"]>

/** A team's match of one round: the score, or when it is played, then whom it meets. It opens the match at a glance. */
function Match({
  view,
  meeting,
  round,
  met,
  focus,
}: {
  view: CompetitionView
  meeting: Meeting
  round: number
  /** The opponent is the team followed through the tab. */
  met: boolean
  focus: Focus
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  const { entry, opponentId } = meeting
  const rival = namesOf(view, text).team(opponentId)
  const outcome = meetingOutcome(meeting)
  const live = !outcome && matchUnderway(entry, now)
  const day = meetingDay(meeting, timeZone, languageTag)
  const said = live ? text("đang đấu", "being played") : meetingWords(meeting, day, text, now)
  // A match of today says its hour, which the reader of the day wants more than its date.
  const at = Date.parse(entry.match.scheduledAt || "")
  const when =
    !Number.isNaN(at) && calendarDaysBetween(now, at, timeZone) === 0 ? matchClock(at, timeZone, languageTag) : day
  return (
    <Glanced entry={entry}>
      <Link
        className="tn-swt-match"
        to={competitionMatchHref(view.id, entry.match.key)}
        aria-label={text(`Lượt ${round}, gặp ${rival}: ${said}`, `Round ${round}, against ${rival}: ${said}`)}
        data-outcome={outcome ?? undefined}
        data-live={live || undefined}
        data-met={met || undefined}
        {...focus}
      >
        <span className="tn-swt-score">
          {outcome ? (
            figures(meeting)
          ) : live ? (
            <span className="tn-swt-air">{text("Trực tiếp", "Live")}</span>
          ) : (
            (when ?? "–")
          )}
        </span>
        <MeetingsCrest view={view} teamId={opponentId} />
        <span className="tn-swt-rival">{rival}</span>
        <PeekCorner />
      </Link>
    </Glanced>
  )
}

/** The rounds a team no longer plays: on to the next stage, with its first match there, or out. */
function Done({
  view,
  row,
  cell,
  next,
  focus,
}: {
  view: CompetitionView
  row: SwissRow
  cell: Extract<SwissCell, { kind: "DONE" }>
  /** The stage that comes after, which teams go on to. */
  next: string | null
  focus: Focus
}) {
  const { text } = useStreamLocale()
  const rival = namesOf(view, text).team
  if (cell.ends === "OUT")
    return (
      <span className="tn-swt-end" data-ends="OUT">
        <StreamIcon name="close" size={13} />
        <span className="tn-swt-said">{text("Dừng bước", "Out")}</span>
      </span>
    )
  const where = next ? text(`Vào ${next}`, `On to ${next}`) : text("Đi tiếp", "Through")
  return (
    <span className="tn-swt-end" data-ends="ON" data-next={row.next?.opponentId ? "" : undefined}>
      <StreamIcon name="arrow" size={13} />
      <span className="tn-swt-said">{where}</span>
      {row.next?.opponentId && (
        <Glanced entry={row.next.entry}>
          <Link
            className="tn-swt-next"
            to={competitionMatchHref(view.id, row.next.entry.match.key)}
            aria-label={text(
              `${where}, trận đầu gặp ${rival(row.next.opponentId)}`,
              `${where}, first against ${rival(row.next.opponentId)}`,
            )}
            {...focus}
          >
            <span className="tn-swt-versus" aria-hidden="true">
              {text("gặp", "vs")}
            </span>
            <MeetingsCrest view={view} teamId={row.next.opponentId} />
            <span className="tn-swt-rival">{rival(row.next.opponentId)}</span>
            <PeekCorner />
          </Link>
        </Glanced>
      )}
    </span>
  )
}

/**
 * A Swiss stage as a table, its second view beside the organizer's sheet: a row a team, the best record first, the
 * places a record holds shared by its teams; the record, the games, then each round's match with its score and whom it
 * met, the rounds after a team's stage ended in one cell that says where it went. A narrow page scrolls the rounds
 * sideways under the names of the teams. Each match opens at a glance, as its turned-down corner says.
 */
export function SwissTable({
  view,
  stage,
  table,
  followed,
}: {
  view: CompetitionView
  stage: { code: string }
  table: Table
  followed: string | null
}) {
  const { text } = useStreamLocale()
  const names = namesOf(view, text)
  const { stages } = view.content.plan
  const after = stages[stages.findIndex(({ code }) => code === stage.code) + 1]
  const rounds = Array.from({ length: table.rounds }, (_, index) => index + 1)
  const opens = table.rows.map((row) =>
    rounds.map((round) =>
      row.cells.some((cell) =>
        cell.kind === "MATCH"
          ? cell.round === round
          : cell.kind === "DONE" && cell.round === round && !!row.next?.opponentId,
      ),
    ),
  )
  const focus = useCellFocus(
    opens,
    Math.max(
      0,
      table.rows.findIndex(({ team }) => team === followed),
    ),
  )
  return (
    <div className="tn-swt" id={stageAnchor(stage.code)} tabIndex={-1}>
      <div className="tn-swt-wrap">
        <table className="tn-swt-table" style={{ "--swt-rounds": table.rounds } as CSSProperties} {...focus.table}>
          <caption className="sr-only">
            {text(
              "Các đội theo thành tích, mỗi cột một lượt. Mở một ô để xem nhanh trận; phím mũi tên đi giữa các ô.",
              "The teams by record, a column a round. Open a cell for a quick look at its match; arrow keys move between cells.",
            )}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="tn-swt-place">
                #
              </th>
              <th scope="col" className="tn-swt-team">
                {text("Đội", "Team")}
              </th>
              <th scope="col" className="tn-swt-record">
                {text("Trận", "Matches")}
              </th>
              <th scope="col" className="tn-swt-games">
                {text("Ván", "Games")}
              </th>
              {rounds.map((round) => (
                <th key={round} scope="col" className="tn-swt-round">
                  {text(`Lượt ${round}`, `Round ${round}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => {
              const team = view.content.teams[row.team]
              const name = team?.name || names.team(row.team)
              const [first, last] = row.places
              return (
                <tr
                  key={row.team}
                  data-ends={row.ends ?? undefined}
                  data-followed={row.team === followed || undefined}
                  data-first={first === index + 1 && index > 0 ? "" : undefined}
                >
                  <td className="tn-swt-place">{first === last ? first : `${first}–${last}`}</td>
                  <Tip label={name} cut>
                    <th scope="row" className="tn-swt-team">
                      <span className="tn-swt-who">
                        <MeetingsCrest view={view} teamId={row.team} />
                        <span>
                          <EntityPageLink kind="TEAM" id={row.team} name={name} plain>
                            <TeamName team={{ name, shortName: names.team(row.team) }} bare />
                          </EntityPageLink>
                        </span>
                        {row.playing && (
                          <Tip label={text("Đang đấu", "Playing now")}>
                            <i className="tn-swt-live" />
                          </Tip>
                        )}
                      </span>
                    </th>
                  </Tip>
                  <td className="tn-swt-record">
                    <b>
                      {row.won}–{row.lost}
                    </b>
                    {row.ends && (
                      <span className="sr-only">
                        {row.ends === "ON" ? text(", đi tiếp", ", through") : text(", dừng bước", ", out")}
                      </span>
                    )}
                  </td>
                  <td className="tn-swt-games">
                    {row.gameWins}–{row.gameLosses}
                    <small>{signed(row.gameWins - row.gameLosses)}</small>
                  </td>
                  {row.cells.map((cell) => (
                    <td
                      key={cell.round}
                      colSpan={cell.kind === "DONE" ? cell.span : undefined}
                      data-span={cell.kind === "DONE" ? cell.span : undefined}
                      className={
                        cell.kind === "DONE" ? "tn-swt-done" : cell.kind === "AHEAD" ? "tn-swt-ahead" : undefined
                      }
                    >
                      {cell.kind === "MATCH" && (
                        <Match
                          view={view}
                          meeting={cell.meeting}
                          round={cell.round}
                          met={cell.meeting.opponentId === followed}
                          focus={focus.cell(index, cell.round - 1)}
                        />
                      )}
                      {cell.kind === "DONE" && (
                        <Done
                          view={view}
                          row={row}
                          cell={cell}
                          next={after ? stageName(after.name) : null}
                          focus={focus.cell(index, cell.round - 1)}
                        />
                      )}
                      {cell.kind === "AHEAD" && (
                        <span className="sr-only">{text("chưa xếp cặp", "not paired yet")}</span>
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="tn-swt-legend">
        <span>
          <i className="tn-swt-key" data-outcome="won" aria-hidden="true">
            2–0
          </i>
          {text("thắng", "won")}
        </span>
        <span>
          <i className="tn-swt-key" data-outcome="lost" aria-hidden="true">
            1–2
          </i>
          {text("thua", "lost")}
        </span>
      </p>
    </div>
  )
}
