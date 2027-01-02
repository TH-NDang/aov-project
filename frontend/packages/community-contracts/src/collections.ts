import type { FeedPost, MemberCard } from "./pages"

/** What an item of a collection is to its reader: a post with a video is a video, one with pictures a picture. */
export type CollectionItemKind = "POST" | "VIDEO" | "IMAGE"
/** The kinds as addresses name them. */
export type CollectionItemKindPath = "posts" | "videos" | "images"
/** `HIDDEN` was taken down after a report: its owner still sees it and cannot show it again. */
export type CollectionStatus = "PUBLIC" | "PRIVATE" | "HIDDEN"
/** One of the first items as a cover draws it: a picture, a video by its link, or the first words of a post. */
export type CollectionCoverTile = {
  kind: CollectionItemKind
  imageUrl: string | null
  videoUrl: string | null
  words: string | null
}
/** What a member gathered under one title on their page (ADR-107). */
export type MemberCollection = {
  id: string
  version: number
  title: string
  description: string | null
  status: CollectionStatus
  /** Whether the signed-in reader owns it. */
  own: boolean
  owner: MemberCard
  counts: Record<CollectionItemKindPath, number>
  /** Its first four items. */
  cover: CollectionCoverTile[]
  createdAt: string
  updatedAt: string
}
/** An item has either `post`, or the `url` of a linked video or picture with a line of its own (`caption`). */
export type CollectionItem = {
  id: string
  kind: CollectionItemKind
  post: FeedPost | null
  url: string | null
  caption: string | null
  addedAt: string
}
/** One of the reader's own collections to put something in; `holds` says whether it has the post asked about. */
export type CollectionChoice = {
  id: string
  title: string
  status: CollectionStatus
  items: number
  holds: boolean
}
/** What a member says about a collection; `version` is needed when changing one. */
export type CollectionDraft = { version?: number; title: string; description: string | null; open: boolean }
/** What goes into a collection: a post by its id, or a linked video or picture. */
export type CollectionEntry = { postId: string } | { kind: "VIDEO" | "IMAGE"; url: string; caption?: string | null }
