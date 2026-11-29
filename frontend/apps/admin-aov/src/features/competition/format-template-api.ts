import type { FormatTemplate, FormatTemplateWrite } from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"
import { tournamentError } from "@/features/tournaments/api/tournament-api"
import { ApiError } from "@/lib/api/errors"
import { competitionKeys } from "./competition-api"

/** Under the plan keys, so saving a plan refreshes which tournaments use each format. */
export const formatTemplateKeys = {
  list: (actorKey: string) => [...competitionKeys.all, actorKey, "format-templates"] as const,
}

/** The shared formats tournaments copy their stage rules from (spec 04, shared formats). */
export const formatTemplateApi = {
  list: () => communityRequest<FormatTemplate[]>("/admin/format-templates"),
  create: (body: FormatTemplateWrite) =>
    communityRequest<FormatTemplate>("/admin/format-templates", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: FormatTemplateWrite) =>
    communityRequest<FormatTemplate>(`/admin/format-templates/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  remove: (id: string) => communityRequest<void>(`/admin/format-templates/${id}/remove`, { method: "POST" }),
}

/** A failed write of a format, worded for the library: a taken name says so instead of naming codes and games. */
export function formatError(error: unknown) {
  if (error instanceof ApiError && error.code === "DUPLICATE_RECORD")
    return "Đã có thể thức mang tên này. Đặt tên khác."
  if (error instanceof ApiError && error.status === 404) return "Thể thức này đã bị bỏ. Tải lại danh sách."
  return tournamentError(error)
}
