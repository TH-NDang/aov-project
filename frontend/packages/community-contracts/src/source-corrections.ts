import type { SourceCorrection, TeamContent } from "./index"
import type { TitleText } from "./match-titles.ts"

type Teams = Record<string, Pick<TeamContent, "name" | "shortName"> | undefined>

/** What the source writes of a pick or a ban and what it should say. */
function turnWords(point: SourceCorrection, team: string, text: TitleText): string {
  const written = point.written?.name
  const correct = point.correct?.name
  if (point.unsettled)
    return point.fault === "PICK"
      ? text(
          `Ghi ${team} chọn ${written}. Chưa xác minh được nên lượt này không tính vào thống kê.`,
          `It has ${team} picking ${written}. Nobody could verify it, so statistics leave it out.`,
        )
      : text(
          `Ghi ${team} cấm ${written}. Chưa xác minh được nên lượt này không tính vào thống kê.`,
          `It has ${team} banning ${written}. Nobody could verify it, so statistics leave it out.`,
        )
  if (point.fault === "PICK") {
    if (!written) return text(`Thiếu lượt chọn ${correct} của ${team}.`, `${team}'s pick of ${correct} is missing.`)
    if (!correct)
      return text(
        `Ghi ${team} chọn ${written}, chưa rõ tướng đúng.`,
        `It has ${team} picking ${written}, which is wrong; the right hero is not known yet.`,
      )
    return text(
      `Ghi ${team} chọn ${written}, đúng là ${correct}.`,
      `It has ${team} picking ${written}; they picked ${correct}.`,
    )
  }
  if (!written) return text(`Thiếu lượt cấm ${correct} của ${team}.`, `${team}'s ban of ${correct} is missing.`)
  if (!correct)
    return text(
      `Ghi ${team} cấm ${written}, thật ra đội không cấm tướng này.`,
      `It has ${team} banning ${written}, which they did not.`,
    )
  return text(
    `Ghi ${team} cấm ${written}, đúng là ${correct}.`,
    `It has ${team} banning ${written}; they banned ${correct}.`,
  )
}

/**
 * A point on which a source is wrong, in sentences that follow the name of the source. The note of an editor comes
 * after them, or says alone what any other fault is.
 */
export function correctionWords(point: SourceCorrection, teams: Teams, text: TitleText): string {
  const note = point.note?.trim() ?? ""
  if (point.fault === "OTHER") return note
  const team = teams[point.teamId ?? ""]
  const said =
    point.fault === "TEAMS_SWAPPED"
      ? text("Ghi ngược đội hình của hai đội.", "It has the heroes of the two teams the wrong way round.")
      : turnWords(point, team?.shortName || team?.name || text("một đội", "a team"), text)
  return [said, note].filter(Boolean).join(" ")
}

/** Sites a reader knows by name; another one is called by its address. */
const SITE_NAMES: Record<string, string> = { "liquipedia.net": "Liquipedia" }

/** The site of a source as a reader calls it. */
export function sourceName(url: string): string {
  try {
    const site = new URL(url).hostname.replace(/^www\./, "")
    return SITE_NAMES[site] ?? (site || url)
  } catch {
    return url
  }
}
