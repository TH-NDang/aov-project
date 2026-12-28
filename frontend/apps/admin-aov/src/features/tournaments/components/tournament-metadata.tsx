import type { TournamentContent } from "@aov/community-contracts"
import { expectedMonthsText } from "@aov/community-contracts/event-dates"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"

/** The tier expected of a tournament that has not begun, with what mostly gets it; its points decide after (ADR-078). */
export const TOURNAMENT_TIERS = {
  UNKNOWN: "Chưa xác định",
  S: "Hạng S: giải quốc tế",
  A: "Hạng A: giải đầu khu vực",
  B: "Hạng B: hạng hai, vòng loại quốc tế",
  C: "Hạng C: vòng loại giải hạng A",
  D: "Hạng D: vòng loại khác, giao hữu",
}
export const COMPETITION_TYPES = {
  UNKNOWN: "Chưa xác định",
  LEAGUE: "Giải vô địch",
  CUP: "Cúp",
  QUALIFIER: "Vòng loại",
  SHOWMATCH: "Giao hữu / biểu diễn",
  SOLO: "Solo 1v1",
  OTHER: "Khác",
}
export const CAREER_STATUSES = {
  UNKNOWN: "Chưa xác định",
  ACTIVE: "Đang thi đấu",
  INACTIVE: "Tạm nghỉ",
  RETIRED: "Đã giải nghệ",
}
export const VENUE_MODES = { UNKNOWN: "Chưa xác định", ONLINE: "Trực tuyến", OFFLINE: "Trực tiếp", HYBRID: "Kết hợp" }
/** Who a tournament is for (ADR-097); a team is one of the first two. */
export const TEAM_DIVISIONS = { MEN: "Nam", WOMEN: "Nữ" }
export const DIVISIONS = { ...TEAM_DIVISIONS, OPEN: "Mở rộng (cả nam và nữ)" }
/** The same words after a noun, in lower case. */
export const DIVISION_WORDS = { MEN: "nam", WOMEN: "nữ", OPEN: "mở rộng" }
/** The games other than Arena of Valor whose tournaments the site keeps (ADR-098). */
export const OTHER_GAMES = { HONOR_OF_KINGS: "Honor of Kings" }
export const TOURNAMENT_STATUSES = {
  UNKNOWN: "Chưa xác định",
  ANNOUNCED: "Đã công bố",
  UPCOMING: "Sắp diễn ra",
  ONGOING: "Đang diễn ra",
  FINISHED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
}
export const RESULT_VERIFICATIONS = {
  UNVERIFIED: "Chưa xác minh",
  PRIMARY: "Nguồn chính",
  SECONDARY_CORROBORATED: "Nguồn phụ đã đối chiếu",
  SECONDARY_CAPTURE: "Bản lưu nguồn phụ",
  SECONDARY_PRESS_ONLY: "Báo chí nguồn phụ",
}

export function tournamentDates(data: TournamentContent) {
  if (data.startsOn && data.endsOn) return `${formatCalendarDate(data.startsOn)} — ${formatCalendarDate(data.endsOn)}`
  if (data.startsOn) return `Từ ${formatCalendarDate(data.startsOn)}`
  if (data.endsOn) return `Đến ${formatCalendarDate(data.endsOn)}`
  return expectedMonthsText(data) ?? ""
}
