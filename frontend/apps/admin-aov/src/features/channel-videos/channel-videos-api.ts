import type { PageSlice } from "@/lib/hero-types"
import type { LibraryCategory, LibraryChannelKind, LibraryForm, LibraryStatus } from "@aov/ui/lib/video-library"
import { communityRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"

/** A video of a channel the library reads, as editors see it, whatever its status (ADR-047, ADR-057). */
export interface ChannelVideo {
  id: string
  version: number
  youtubeId: string
  form: LibraryForm
  category: LibraryCategory
  /** The editor chose the category; reading the titles again keeps it. */
  categoryByEditor: boolean
  heroIds: string[]
  heroesByEditor: boolean
  status: LibraryStatus
  title: string
  publishedAt: string
  durationSeconds: number | null
  viewCount: number | null
  /** YouTube no longer has the video; the Wiki stopped showing it. */
  goneAt: string | null
  channelId: string
  channelTitle: string
  createdAt: string
}

export interface ChannelCounts {
  videos: number
  shorts: number
  lives: number
  hidden: number
  drafts: number
}

/** A channel the library reads, how far its back catalogue came in, and how its last reading went. */
export interface LibraryChannelState {
  id: string
  version: number
  /** The channel's YouTube id. */
  channelId: string
  title: string
  handle: string | null
  avatarUrl: string | null
  pageId: string | null
  locale: string
  /** An official channel shows what its titles say; a creator's channel brings in only its tips on heroes. */
  kind: LibraryChannelKind
  enabled: boolean
  autoPublish: boolean
  videosDone: boolean
  shortsDone: boolean
  checkedAt: string | null
  lastError: string | null
  counts: ChannelCounts
}

export interface ChannelVideoFilter {
  status?: LibraryStatus
  form?: LibraryForm
  category?: LibraryCategory
  heroId?: string
  untagged?: boolean
  /** The channel's YouTube id. */
  channel?: string
  kind?: LibraryChannelKind
  q?: string
}

export interface ChannelVideoEdit {
  category?: LibraryCategory
  heroIds?: string[]
  status?: LibraryStatus
  /** Hands the category and the heroes back to the reading of the title. */
  automatic?: boolean
}

export interface ChannelEdit {
  enabled: boolean
  autoPublish: boolean
  /** Left out, the channel keeps its kind. */
  kind?: LibraryChannelKind
}

export interface SyncReport {
  channelId: string
  added: number
  pages: number
  error: string | null
}

const PAGE_SIZE = 30

export const channelVideoKeys = {
  all: ["channel-videos"] as const,
  channels: ["channel-videos", "channels"] as const,
  lists: ["channel-videos", "list"] as const,
  list: (filter: ChannelVideoFilter) => ["channel-videos", "list", filter] as const,
}

export function createChannelVideoApi(request: Request = communityRequest) {
  return {
    list(filter: ChannelVideoFilter, page: number, signal?: AbortSignal) {
      const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) })
      if (filter.status) params.set("status", filter.status)
      if (filter.form) params.set("form", filter.form)
      if (filter.category) params.set("category", filter.category)
      if (filter.heroId) params.set("heroId", filter.heroId)
      if (filter.untagged) params.set("untagged", "true")
      if (filter.channel) params.set("channel", filter.channel)
      if (filter.kind) params.set("kind", filter.kind)
      if (filter.q) params.set("q", filter.q.slice(0, 100))
      return request<PageSlice<ChannelVideo>>(`/admin/videos?${params}`, { signal })
    },
    update: (video: ChannelVideo, edit: ChannelVideoEdit) =>
      request<ChannelVideo>(`/admin/videos/${video.id}`, {
        method: "PUT",
        body: JSON.stringify({ expectedVersion: video.version, automatic: false, ...edit }),
      }),
    bulk: (ids: string[], edit: { status?: LibraryStatus; category?: LibraryCategory }) =>
      request<{ changed: number }>("/admin/videos/bulk", { method: "POST", body: JSON.stringify({ ids, ...edit }) }),
    retag: () => request<{ read: number; changed: number }>("/admin/videos/retag", { method: "POST" }),
    channels: (signal?: AbortSignal) => request<LibraryChannelState[]>("/admin/video-channels", { signal }),
    addChannel: (url: string, kind: LibraryChannelKind) =>
      request<LibraryChannelState>("/admin/video-channels", { method: "POST", body: JSON.stringify({ url, kind }) }),
    updateChannel: (channel: LibraryChannelState, edit: ChannelEdit) =>
      request<LibraryChannelState>(`/admin/video-channels/${channel.id}`, {
        method: "PUT",
        body: JSON.stringify(edit),
      }),
    sync: (channel: LibraryChannelState) =>
      request<SyncReport>(`/admin/video-channels/${channel.id}/sync`, { method: "POST" }),
  }
}

export const channelVideoApi = createChannelVideoApi()
