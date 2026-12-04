import { backendRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"
import type { TranslationCoverage } from "./translation-model"

export const translationKeys = {
  all: ["translations"] as const,
  coverage: ["translations", "coverage"] as const,
  uiText: ["translations", "ui-text"] as const,
}

export function createTranslationApi(request: Request = backendRequest) {
  return {
    coverage: (signal?: AbortSignal) => request<TranslationCoverage>("/admin/translation-coverage", { signal }),
  }
}

export const translationApi = createTranslationApi()
