import type { ReactNode } from "react"
import { ViewSwitch } from "../../components/view-switch"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import { MoveMark } from "./matchup-parts"
import { figureDays, MATCHUP_SOURCES, type MatchupSource } from "./model/matchup-model"
import { SOURCE_WORDS } from "./model/matchup-words"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./source-bar.css"

/** The days a source's figures reach to, and whether the version players have now is in them. */
function useSourceDays(source: MatchupSource) {
  const text = useWikiText()
  const { options } = useWikiContext()
  const { counted } = useMatchupsData().model
  const day = (value: string) => patchDayLabel(value, "UTC")
  const dated = (value: string) => `${day(value)}/${patchDayLabel(value, "UTC", "year")}`
  const { until, adjusted, missing } = figureDays(
    counted,
    source,
    options?.patches.find((patch) => patch.isCurrent),
  )
  if (source === "players")
    return missing
      ? text(
          `Danh sách ${dated(until)}, chưa chỉnh theo bản ${day(missing)}`,
          `List of ${dated(until)}, not adjusted to version ${day(missing)} yet`,
        )
      : text(
          `Danh sách ${dated(until)}, đã chỉnh theo bản ${day(adjusted)}`,
          `List of ${dated(until)}, adjusted to version ${day(adjusted)}`,
        )
  if (missing)
    return text(
      `Số liệu đến ${dated(until)}, chưa có bản ${day(missing)}`,
      `Figures up to ${dated(until)}, version ${day(missing)} not in yet`,
    )
  return text(
    `Số liệu đến ${dated(until)}, đã tính bản ${day(adjusted)}`,
    `Figures up to ${dated(until)}, version ${day(adjusted)} included`,
  )
}

/** What each source is, in one line: for the ranking, and for the pairs. */
function useSourceLine(view: "ranking" | "pairs"): Record<MatchupSource, string> {
  const text = useWikiText()
  const { counted } = useMatchupsData().model
  return {
    all: text("Giải đấu 50%, đấu hạng 25%, tuyển thủ 25%", "Tournaments 50%, ranked 25%, pro players 25%"),
    ranked:
      view === "ranking"
        ? text("Trung bình bốn khu vực", "The mean of four regions")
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
        ? text("Tuyển thủ và hạng cao Thái Lan", "Pros and top ranks in Thailand")
        : text("Tuyển thủ Thái Lan chấm từng cặp", "Each pair rated by pros in Thailand"),
  }
}

/** Which figures to read, how new they are and what they are made of; `children` are the choices of one view. */
export function SourceBar({ view, children }: { view: "ranking" | "pairs"; children?: ReactNode }) {
  const text = useWikiText()
  const { source, setSource } = useMatchupChoices()
  const lines = useSourceLine(view)
  const days = useSourceDays(source)
  return (
    <div className="wiki-matchups-source" data-view={view}>
      <ViewSwitch
        label={text("Nguồn", "Source")}
        options={MATCHUP_SOURCES.map((value) => ({ value, label: text(...SOURCE_WORDS[value]) }))}
        value={source}
        onChange={setSource}
      />
      <p role="status">
        <b>{days}</b>
        <span>{lines[source]}</span>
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
