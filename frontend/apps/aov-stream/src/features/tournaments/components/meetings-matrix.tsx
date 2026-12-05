import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { tableRoom, type TableRoom } from "../../../lib/meetings-cells"
import { isOverdue, mostGames, mostLegs, usualLegs } from "../../../lib/meetings-model"
import { namesOf } from "../../../lib/question-words"
import { useEntryState } from "../../../lib/use-entry-state"
import { useNow } from "../../../lib/use-now"
import { useWidth } from "../../../lib/use-width"
import { ChoiceTrack } from "./choice-track"
import type { MeetingsMode } from "./meetings-cell"
import { MeetingsSection } from "./meetings-section"
import { MeetingsTable } from "./meetings-table"
import type { MeetingsView } from "./stage-meetings"

/** Each way to read the table, named in Vietnamese and in English. */
const MODES: [MeetingsMode, readonly [string, string]][] = [
  ["matches", ["Từng trận", "Match by match"]],
  ["sum", ["Cộng lại", "Added up"]],
]

/** How to read the table, in words that fit what its cells have room for. */
function useNote(mode: MeetingsMode, room: TableRoom, legs: number, ahead: boolean) {
  const { text } = useStreamLocale()
  if (mode === "sum")
    return text(
      "Đọc theo hàng: tổng ván thắng – thua của đội ở hàng. Ô xanh là thắng nhiều hơn.",
      "Read along a row: games won – lost by the row's team in all. Green is more won.",
    )
  const read =
    legs === 2
      ? text(
          "Đọc theo hàng: mỗi ô là lượt đi rồi lượt về.",
          "Read along a row: each cell the first leg, then the second.",
        )
      : legs > 1
        ? text(`Đọc theo hàng: mỗi ô ${legs} trận.`, `Read along a row: ${legs} matches a cell.`)
        : text("Đọc theo hàng.", "Read along a row.")
  const won =
    ahead && room.kind === "stack" && room.narrow
      ? text("Xanh là trận thắng, vòng tròn là trận chưa đấu.", "Green is a match won, a ring one to come.")
      : text("Xanh là trận thắng.", "Green is a match won.")
  return `${read} ${won}`
}

/** Every pair of a group, match by match or added up. */
export function MeetingsMatrix(shown: MeetingsView) {
  const { view, teams, meetings, part } = shown
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const now = useNow()
  const [mode, setMode] = useEntryState<MeetingsMode>("meetings", "matches")
  const { ref, width } = useWidth<HTMLElement>()
  const list = teams.flatMap((team) => meetings.get(team) ?? [])
  const legs = usualLegs(teams, meetings)
  const room = tableRoom(width, teams.map(namesOf(view, text).team), {
    compact,
    // The marks of the games are left to the matches a cell opens: a table of them read as noise.
    marked: false,
    sum: mode === "sum",
    legs,
    games: mostGames(teams, meetings),
  })
  const ahead = list.some((meeting) => meeting.own == null && !isOverdue(meeting, now))
  return (
    <MeetingsSection
      ref={ref}
      title={text("Đối đầu", "Head to head")}
      note={useNote(mode, room, legs, ahead)}
      part={part}
      width={room.first + room.column * teams.length}
      control={
        mostLegs(teams, meetings) > 1 && (
          <ChoiceTrack
            label={text("Cách đọc kết quả", "How to read it")}
            size="small"
            className="tn-meet-switch"
            value={mode}
            choices={MODES.map(([key, name]) => ({ key, name: text(...name) }))}
            onChoose={setMode}
          />
        )
      }
    >
      <MeetingsTable {...shown} mode={mode} room={room} />
    </MeetingsSection>
  )
}
