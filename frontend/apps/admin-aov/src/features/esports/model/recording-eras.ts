import type { SeriesContent, TournamentContent } from "@aov/community-contracts"

/**
 * What the record of a game keeps depends on the year its tournament was played. Before 2021 only the teams, the
 * result, the draft, who played each hero and the MVP are recorded; items, emblems, spells and moments count from 2021;
 * the arcana and tier-2 items from 2026, since no broadcast before showed the arcana (the owner, 2026-12-23). The guide also says how far the video reader gets in each period; that part is
 * written by hand, so it carries the day it was last checked.
 */
export type EraId = "before-2021" | "2021-2025" | "from-2026"

export type RecordingEra = {
  id: EraId
  label: string
  /** First and last year of the period, both included; null where it is open. */
  from: number | null
  to: number | null
  /** One sentence on what a game of the period records. */
  summary: string
  /** What a game of the period records: the whole list for the first period, then what each period adds. */
  adds: string[]
  /** What is not recorded for games of the period. */
  skips: string[]
  /** Progress steps that do not count for games of the period. */
  skippedSteps: string[]
}

export const RECORDING_ERAS: readonly RecordingEra[] = [
  {
    id: "before-2021",
    label: "Trước 2021",
    from: null,
    to: 2020,
    summary:
      "Ghi đội, kết quả, cấm chọn, tuyển thủ và MVP; không ghi trang bị, phù hiệu, bảng ngọc, phụ trợ và diễn biến.",
    adds: [
      "Hai đội và đội thắng của từng ván",
      "Thể thức BO và tỷ số trận, đọc từ nguồn",
      "Tướng cấm và tướng chọn, theo lượt khi video có",
      "Tuyển thủ của từng tướng",
      "MVP",
    ],
    skips: ["trang bị", "phù hiệu", "bảng ngọc", "phụ trợ", "diễn biến"],
    skippedSteps: ["spells", "enchantments", "arcana", "items", "moments"],
  },
  {
    id: "2021-2025",
    label: "2021–2025",
    from: 2021,
    to: 2025,
    summary: "Ghi các mục trừ bảng ngọc; trang bị chỉ món cấp 3.",
    adds: ["Trang bị cấp 3 theo thời gian mua", "Phù hiệu", "Phụ trợ", "Diễn biến: giao tranh và mục tiêu"],
    skips: ["trang bị cấp 1 và cấp 2", "bảng ngọc"],
    skippedSteps: ["arcana"],
  },
  {
    id: "from-2026",
    label: "Từ 2026",
    from: 2026,
    to: null,
    summary: "Ghi đủ các mục; trang bị gồm món cấp 2 và cấp 3.",
    adds: ["Trang bị cấp 2 cùng cấp 3", "Bảng ngọc, ở giải mà phát sóng có hiện"],
    skips: ["trang bị cấp 1"],
    skippedSteps: [],
  },
]

/** Rules of every period. */
export const RECORDING_RULES: readonly string[] = [
  "Năm của ván là năm của giải; giải chưa có năm thì lấy ngày thi đấu của trận.",
  "Đội xanh luôn ở bên trái màn hình, đội đỏ ở bên phải.",
  "Thể thức BO đọc từ nguồn (bảng điểm, trang giải), không suy ra từ số ván đã đấu.",
  "Ảnh tướng lạ: so với ảnh cũ và trang phục của tướng; không chắc thì để trống, không đoán.",
  "Mortos ở video cũ nay là trang phục Lãnh chúa xương của Arthur.",
  "Giải trước 2023: trận không có video thì không tính là thiếu phần chỉ video mới cho thấy. Từ 2023, trận mà kênh đã ẩn hoặc xóa video thì đánh dấu “Không còn video” ở mục Video của trận.",
  "Tạm dừng: từ AIC 2026 ghi cả đội xin dừng; ván trước đó để trống.",
  "Phần máy đọc từ video chỉ điền vào ô còn trống, ở dạng bản nháp; không ghi đè phần đã kiểm và không tự xuất bản.",
]

/** How far the video reader gets with one part: `none` where the period does not record it. */
export type ReaderState = "done" | "partial" | "todo" | "none"
export type ReaderCell = { state: ReaderState; note?: string }
export type ReaderRow = { part: string; cells: Record<EraId, ReaderCell> }

/** The day the table below was last checked against the reader. */
export const READER_CHECKED_ON = "2026-12-07"

export const READER_STATUS: readonly ReaderRow[] = [
  {
    part: "Đội, kết quả, thể thức BO",
    cells: {
      "before-2021": { state: "partial", note: "Lấy từ trang giải; màn hình kết thúc ván chưa đọc" },
      "2021-2025": { state: "partial", note: "Lấy từ trang giải; màn hình kết thúc ván chưa đọc" },
      "from-2026": { state: "partial", note: "Lấy từ trang giải; màn hình kết thúc ván chưa đọc" },
    },
  },
  {
    part: "MVP",
    cells: {
      "before-2021": { state: "partial", note: "Chỉ khi trang giải ghi" },
      "2021-2025": { state: "partial", note: "Chỉ khi trang giải ghi" },
      "from-2026": { state: "partial", note: "Chỉ khi trang giải ghi" },
    },
  },
  {
    part: "Mốc vào trận và tạm dừng",
    cells: {
      "before-2021": { state: "partial", note: "2020 đọc được; 2017–2019 chưa thử" },
      "2021-2025": { state: "done" },
      "from-2026": { state: "done" },
    },
  },
  {
    part: "Cấm chọn theo lượt",
    cells: {
      "before-2021": {
        state: "partial",
        note: "2020 đọc được từ màn cấm chọn hai cột (tên tướng, ảnh tròn tướng cấm); 2017–2019 chưa đọc được",
      },
      "2021-2025": {
        state: "partial",
        note: "Đọc được phần lớn lượt, cả màn hai cột của 2021; vài kiểu phát sóng còn sót",
      },
      "from-2026": { state: "done" },
    },
  },
  {
    part: "Tuyển thủ của từng tướng",
    cells: {
      "before-2021": {
        state: "partial",
        note: "2020 đọc được từ tên dưới tướng trên màn cấm chọn và từ bảng người chơi; 2017–2019 chưa",
      },
      "2021-2025": {
        state: "partial",
        note: "Từ bảng người chơi hai mép hình; tên trong trận khác tên trên trang giải thì chưa khớp",
      },
      "from-2026": { state: "done", note: "Từ thẻ chọn tướng và bảng người chơi" },
    },
  },
  {
    part: "Phụ trợ",
    cells: {
      "before-2021": { state: "none" },
      "2021-2025": { state: "done", note: "Từ bảng người chơi" },
      "from-2026": { state: "partial", note: "Giải ngoài Việt Nam đọc được; AOG dùng bảng dưới đáy hình, chưa đọc" },
    },
  },
  {
    part: "Phù hiệu",
    cells: {
      "before-2021": { state: "none" },
      "2021-2025": { state: "partial", note: "Phát sóng chỉ hiện phù hiệu chính cấp 3" },
      "from-2026": { state: "partial", note: "Phù hiệu chính cấp 3; AOG chưa đọc" },
    },
  },
  {
    part: "Bảng ngọc",
    cells: {
      "before-2021": { state: "none" },
      "2021-2025": { state: "none" },
      "from-2026": { state: "partial", note: "AIC 2026 và ĐTDV Mùa Đông 2026; phát sóng khác không hiện" },
    },
  },
  {
    part: "Trang bị",
    cells: {
      "before-2021": { state: "none" },
      "2021-2025": { state: "partial", note: "Món cấp 3; vài phát sóng không có bảng trang bị" },
      "from-2026": { state: "done", note: "Món cấp 2 và cấp 3, có mốc thời gian" },
    },
  },
  {
    part: "Diễn biến",
    cells: {
      "before-2021": { state: "none" },
      "2021-2025": { state: "partial", note: "Giao tranh khi bảng tỷ số đọc được" },
      "from-2026": { state: "done", note: "Giao tranh, rồng và Caesar" },
    },
  },
]

/** The period of a year. */
export function eraOf(year: number): RecordingEra {
  return RECORDING_ERAS.find((era) => (era.from == null || year >= era.from) && (era.to == null || year <= era.to))!
}

const yearOfDate = (value: string | null | undefined) => {
  const year = value ? Number.parseInt(value.slice(0, 4), 10) : Number.NaN
  return Number.isFinite(year) ? year : null
}

/** The year whose rules a game follows: its tournament's year, else the day the tournament or the match was played. */
export function recordingYear(
  tournament?: Pick<TournamentContent, "year" | "startsOn"> | null,
  series?: Pick<SeriesContent, "scheduledAt"> | null,
): number | null {
  return tournament?.year ?? yearOfDate(tournament?.startsOn) ?? yearOfDate(series?.scheduledAt)
}
