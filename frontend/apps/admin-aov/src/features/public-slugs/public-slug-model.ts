import { ApiError, errorMessage } from "@/lib/api/errors"

/** The form of a slug, as the backend checks it (spec 03, section on per-language public slugs). */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const SLUG_MAX_LENGTH = 120

const VIOLATIONS: Record<string, string> = {
  INVALID: "Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.",
  TOO_LONG: `Tối đa ${SLUG_MAX_LENGTH} ký tự.`,
  UUID_SHAPED: "Không dùng dạng mã UUID.",
}

/** What is wrong with a slug before it is sent, if anything. */
export function slugProblem(slug: string): string | undefined {
  if (slug.length > SLUG_MAX_LENGTH) return VIOLATIONS.TOO_LONG
  if (!SLUG.test(slug)) return VIOLATIONS.INVALID
  if (UUID.test(slug)) return VIOLATIONS.UUID_SHAPED
  return undefined
}

/** A refused change in words; the code decides, its suffix being the same for every kind. */
export function slugErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return errorMessage(error)
  const context = (error.problem as { context?: { violation?: unknown; takenBy?: unknown } }).context
  if (error.code.endsWith("_SLUG_INVALID")) return VIOLATIONS[String(context?.violation)] ?? VIOLATIONS.INVALID
  if (error.code.endsWith("_SLUG_TAKEN"))
    return typeof context?.takenBy === "string"
      ? `Mục “${context.takenBy}” đang giữ đường dẫn này.`
      : "Mục khác đang giữ đường dẫn này."
  if (error.code.endsWith("_INVALID_CONTENT"))
    return "Chỉ mục đã xuất bản mới có đường dẫn. Dạng tướng dùng đường dẫn của tướng chứa nó."
  if (error.code === "REFERENCE_INVALID_SETTINGS") return "Bật “Hiện ở trang Thuật ngữ của Wiki” trước."
  if (error.code.endsWith("_NOT_FOUND")) return "Lưu mục này trước."
  return errorMessage(error)
}
