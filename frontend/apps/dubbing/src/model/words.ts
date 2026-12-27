// The words the screen uses for codes, times and sizes.
import type { Job, Money } from "./project"

const FAILURES: Record<string, string> = {
  NO_FFMPEG: "Máy chưa có FFmpeg. Cài FFmpeg rồi chạy lại.",
  NOT_A_VIDEO: "Tệp này không phải video đọc được.",
  NO_SOUND: "Video này không có tiếng.",
  NO_SPEECH: "Không nghe thấy ai nói trong video.",
  NO_KEY: "Chưa có khóa Claude nên chưa dịch được.",
  WRONG_KEY: "Khóa này không dùng được. Kiểm tra lại khóa.",
  NO_CONSENT: "Cần chủ giọng đồng ý trước khi làm giọng giống họ.",
  NO_VOICE: "Giọng này chưa nói được tiếng đó. Chọn giọng khác cho video.",
  NOTHING_SAID: "Chưa câu nào có giọng.",
  BLOCKED: "Windows chặn giọng này. Chọn giọng khác cho video.",
  NO_MEMORY: "Máy hết bộ nhớ. Đóng bớt chương trình rồi thử lại.",
  DOWNLOAD_FAILED: "Tải bị đứt. Thử lại để tải tiếp phần còn thiếu.",
  FFMPEG_FAILED: "FFmpeg không xử lý được tệp này.",
  SILENT_TAKE: "Giọng tạo ra bị trống. Thử lại hoặc sửa câu.",
  TRANSLATE_BUSY: "Claude đang quá tải. Thử lại sau ít phút.",
  TRANSLATE_OFFLINE: "Không nối được tới Claude. Kiểm tra mạng.",
  TRANSLATE_FAILED: "Claude chưa dịch được. Thử lại.",
  VOICE_MACHINE: "Không nối được tới máy tạo giọng.",
  OFFLINE: "Chương trình đã tắt. Mở lại rồi thử lại.",
  NOT_FOUND: "Không còn video này.",
}

export const failure = (code: string) => FAILURES[code] ?? "Có lỗi, chưa làm được. Thử lại."

const STAGES: Record<string, string> = {
  download: "Đang tải bộ xử lý",
  open: "Đang mở video",
  separate: "Đang tách giọng khỏi nền",
  listen: "Đang ghi lời",
  sentences: "Đang chia câu",
  translate: "Đang dịch",
  speak: "Đang tạo giọng",
  export: "Đang xuất",
}

/** A failure nobody named is told as it came, with the step it came from, so it can be passed on. */
export function jobFailure({ code, stage, detail }: Pick<Job, "code" | "stage" | "detail">) {
  if (code === "NO_MEMORY" && stage === "speak")
    return "Máy hết bộ nhớ. Đóng bớt chương trình hoặc chọn giọng khác cho video."
  const step = STAGES[stage]?.replace("Đang ", "")
  return FAILURES[code] || !step || !detail ? failure(code) : `Lỗi khi ${step}: ${detail}`
}

export const stage = (job: Job) => (job.state === "waiting" ? "Đang chờ" : (STAGES[job.stage] ?? "Đang chuẩn bị"))

/** `claude-opus-5-6` as people say it: `Opus 5.6`. */
export function modelName(id: string) {
  const [, family, ...version] = id.split("-")
  return family ? `${family[0]!.toUpperCase()}${family.slice(1)} ${version.slice(0, 2).join(".")}` : id
}

/** `0:07`, `12:30`, `1:02:03`; with tenths where a moment is set by hand. */
export function clock(seconds: number, tenths = false) {
  const whole = tenths ? Math.round(seconds * 10) / 10 : Math.floor(seconds)
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = (whole % 60).toFixed(tenths ? 1 : 0).padStart(tenths ? 4 : 2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`
}

/** Reads `1:05.3`, `65.3` or `65,3`. */
export function readTime(text: string) {
  const parts = text.trim().replace(",", ".").split(":").map(Number)
  if (parts.length > 3 || parts.some((part) => !Number.isFinite(part) || part < 0)) return null
  return parts.reduce((whole, part) => whole * 60 + part, 0)
}

export function timeLeft(seconds: number) {
  if (seconds < 60) return `còn ${Math.max(5, Math.ceil(seconds / 5) * 5)} giây`
  return `còn ${Math.ceil(seconds / 60)} phút`
}

/** A length of time in its two largest units. */
export function lasting(seconds: number) {
  const whole = Math.round(seconds)
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
  if (hours > 0) return `${hours} giờ${minutes ? ` ${minutes} phút` : ""}`
  if (minutes > 0) return `${minutes} phút${rest ? ` ${rest} giây` : ""}`
  return `${rest} giây`
}

export const count = (value: number) => value.toLocaleString("vi")

/** Dollars in Vietnamese money, no finer than an estimate is. */
export function dong(usd: number, { dong: rate }: Pick<Money, "dong">) {
  const value = usd * rate
  if (value > 0 && value < 100) return "dưới 100 đ"
  const step = value < 10_000 ? 100 : 1000
  return `${count(Math.round(value / step) * step)} đ`
}

export function dollars(usd: number) {
  if (usd > 0 && usd < 0.01) return "dưới 0,01 US$"
  return `${usd.toLocaleString("vi", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} US$`
}

/** `2026-12-27` as `27/12/2026`. */
export const day = (date: string) => date.split("-").reverse().map(Number).join("/")

export function size(bytes: number) {
  const [value, unit] = bytes >= 1e9 ? [bytes / 1e9, "GB"] : bytes >= 1e5 ? [bytes / 1e6, "MB"] : [bytes / 1e3, "KB"]
  return `${value.toLocaleString("vi", { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`
}
