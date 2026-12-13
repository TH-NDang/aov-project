import { queryOptions } from "@tanstack/react-query"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { communityGet, type WikiPage } from "./wiki-api"

/** A Stream post as the Wiki lists it: what it says, who speaks and its first picture (ADR-057). */
export interface StreamPost {
  post: {
    id: string
    title?: string | null
    body: string
    kind?: "TEXT" | "NEWS" | "VIDEO"
    authorName: string
    asPage: boolean
    createdAt: string
    imageUrls?: string[]
    videoUrl?: string | null
  }
  page: { name: string } | null
}

/** Posts the Wiki shows about one entry. */
const SHOWN = 4

/** Where Stream answers; a post and the list of posts about an entry open there. */
export const STREAM_URL = publicSiteUrl(import.meta.env.VITE_STREAM_URL, 5174, window.location.origin)

export const streamPostPath = (id: string) => `${STREAM_URL}/posts/${encodeURIComponent(id)}`
export const streamPostsAboutPath = (about: string) => `${STREAM_URL}/?${new URLSearchParams({ about })}`

/** Every query key of the Stream posts the Wiki reads. */
export const streamPostKeys = {
  all: ["wiki", "stream-posts"] as const,
  about: (about: string) => [...streamPostKeys.all, "about", about] as const,
}

/** The newest posts about one entry (`kind:id`, such as `hero:<id>`), which Stream's readers wrote or tagged. */
export const streamPostsAboutQuery = (about: string) =>
  queryOptions({
    queryKey: streamPostKeys.about(about),
    queryFn: ({ signal }) =>
      communityGet<WikiPage<StreamPost>>(`/posts?${new URLSearchParams({ about, size: String(SHOWN) })}`, signal),
    staleTime: 5 * 60_000,
  })
