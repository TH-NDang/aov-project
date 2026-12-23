import { backendRequest } from "@/app/auth/session"
import type { PageSlice } from "@/lib/hero-types"

/** What a reader of the Wiki wrote to its editors: a suggested change, or a word about the picture they looked at. */
export interface Feedback {
  id: string
  assetId: string | null
  versionId: string | null
  name: string
  email: string
  topic: "SOURCE" | "RIGHTS" | "OTHER"
  message: string
  status: "OPEN" | "RESOLVED"
  createdAt: string
}

export const feedbackKeys = {
  all: ["wiki-feedback"] as const,
  open: ["wiki-feedback", "open"] as const,
}

const step = (id: string, action: "resolve" | "reopen") =>
  backendRequest<Feedback>(`/admin/media/contact-requests/${encodeURIComponent(id)}/${action}`, { method: "POST" })

export const feedbackApi = {
  /** Those still open, the newest first. */
  open: (size: number) => backendRequest<PageSlice<Feedback>>(`/admin/media/contact-requests?status=OPEN&size=${size}`),
  resolve: (id: string) => step(id, "resolve"),
  reopen: (id: string) => step(id, "reopen"),
}
