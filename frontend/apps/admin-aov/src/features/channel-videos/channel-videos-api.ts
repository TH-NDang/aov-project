import type { PageSlice } from "@/lib/hero-types"
import type { LibraryCategory, LibraryForm, LibraryPlayerMatch, LibraryStatus } from "@aov/ui/lib/video-library"
import { communityRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"

/** A video of an official channel as editors see it, whatever its status (ADR-047). */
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
  /** It follows a player through a match (ADR-111). */
  playerView: boolean
  /** The player and, once it is certain, the match the service linked it to. */
  playerMatch: LibraryPlayerMatch | null
  /** An editor took the link away; the service does not look for another one. */
  matchByEditor: boolean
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
  enabled: boolean
  autoPublish: boolean
  /** What is taken of the channel: all of it, or only the videos that follow a player through a match. */
  scope: "ALL" | "PLAYER_VIEW"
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
  q?: string
}

export interface ChannelVideoEdit {
  category?: LibraryCategory
  heroIds?: string[]
  status?: LibraryStatus
  /** Hands the category and the heroes back to the reading of the title, and the match back to the service. */
  automatic?: boolean
  /** The video is not of the player or the match it was linked to. */
  unlinked?: boolean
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
  count: (filter: ChannelVideoFilter) => ["channel-videos", "list", "count", filter] as const,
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
      if (filter.q) params.set("q", filter.q.slice(0, 100))
      return request<PageSlice<ChannelVideo>>(`/admin/videos?${params}`, { signal })
    },
    update: (video: ChannelVideo, edit: ChannelVideoEdit) =>
      request<ChannelVideo>(`/admin/videos/${video.id}`, {
        method: "PUT",
        body: JSON.stringify({ expectedVersion: video.version, automatic: false, ...edit }),
      }),
    bulk: (ids: string[], edit: { status: LibraryStatus }) =>
      request<{ changed: number }>("/admin/videos/bulk", { method: "POST", body: JSON.stringify({ ids, ...edit }) }),
    retag: () => request<{ read: number; changed: number }>("/admin/videos/retag", { method: "POST" }),
    channels: (signal?: AbortSignal) => request<LibraryChannelState[]>("/admin/video-channels", { signal }),
    addChannel: (url: string) =>
      request<LibraryChannelState>("/admin/video-channels", { method: "POST", body: JSON.stringify({ url }) }),
    updateChannel: (channel: LibraryChannelState, edit: { enabled: boolean; autoPublish: boolean }) =>
      request<LibraryChannelState>(`/admin/video-channels/${channel.id}`, {
        method: "PUT",
        body: JSON.stringify(edit),
      }),
    sync: (channel: LibraryChannelState) =>
      request<SyncReport>(`/admin/video-channels/${channel.id}/sync`, { method: "POST" }),
  }
}

export const channelVideoApi = createChannelVideoApi()
