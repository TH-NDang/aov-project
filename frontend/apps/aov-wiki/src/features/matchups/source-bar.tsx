import type { ReactNode } from "react"
import { ViewSwitch } from "../../components/view-switch"
import { useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { MoveMark } from "./matchup-parts"
import { MATCHUP_SOURCES, type MatchupSource } from "./model/matchup-model"
import { SOURCE_WORDS } from "./model/matchup-words"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./source-bar.css"

/** What each source is, in one line: for the ranking, and for the pairs. */
function useSourceLine(view: "ranking" | "pairs") {
  const text = useWikiText()
  const { counted } = useMatchupsData().model
  const day = (value: string) => patchDayLabel(value, "UTC")
  const week = counted.rankedWeek.map(day).join(" – ")
  const lines: Record<MatchupSource, string> = {
    all: text("Giải đấu 50%, đấu hạng 25%, tuyển thủ 25%", "Tournaments 50%, ranked 25%, pro players 25%"),
    ranked:
      view === "ranking"
        ? text(`Bốn khu vực, ${week}`, `Four regions, ${week}`)
        : text("Thắng nhiều khi gặp, đã lọc nhiễu", "Wins more often than usual when they meet, noise removed"),
    events:
      view === "ranking"
        ? text(
            `${counted.events} giải trong một năm, giải mới nặng hơn`,
            `${counted.events} events of one year, newer ones weigh more`,
          )
        : text(
            `Chọn hoặc cấm để đáp lại, ${counted.events} giải trong một năm`,
            `Picked or banned in answer, ${counted.events} events of one year`,
          ),
    players:
      view === "ranking"
        ? text(
            `Danh sách ${day(counted.listed)}, đã chỉnh đến bản ${day(counted.adjusted)}`,
            `List of ${day(counted.listed)}, adjusted up to update ${day(counted.adjusted)}`,
          )
        : text(`Chấm từng cặp ngày ${day(counted.listed)}`, `Each pair rated on ${day(counted.listed)}`),
  }
  return lines
}

/** Which figures to read, and what they are made of; `children` are the choices of one view. */
export function SourceBar({ view, children }: { view: "ranking" | "pairs"; children?: ReactNode }) {
  const text = useWikiText()
  const { source, setSource } = useMatchupChoices()
  const lines = useSourceLine(view)
  return (
    <div className="wiki-matchups-source" data-view={view}>
      <ViewSwitch
        label={text("Nguồn", "Source")}
        options={MATCHUP_SOURCES.map((value) => ({ value, label: text(...SOURCE_WORDS[value]) }))}
        value={source}
        onChange={setSource}
      />
      <p role="status">
        {lines[source]}
        {view === "ranking" && source === "players" && (
          <>
            <span>
              <MoveMark risen />
              {text("lên", "up")}
            </span>
            <span>
              <MoveMark risen={false} />
              {text("xuống", "down")}
            </span>
          </>
        )}
      </p>
      {children}
    </div>
  )
}
