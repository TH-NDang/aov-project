import type { QueryClient } from "@tanstack/react-query"
import type { CollectionItemKindPath } from "@aov/community-contracts"

/** The query string of a community list. */
export type Query = Record<string, string>
/** The two kinds of what a reader saw, as their history's addresses name them. */
export type HistoryKind = "posts" | "videos"

/**
 * Every query key of the community feature; reads and invalidation both use these. A name ending in `all` is the
 * prefix of every key of that kind, for refreshing all of them at once.
 */
export const communityKeys = {
  publicPageAll: ["public-page"] as const,
  publicPage: (idOrCode: string) => ["public-page", idOrCode] as const,
  pageTeams: (pageId: string) => ["public-page-teams", pageId] as const,
  organizationTeams: (organizationId: string, size: number) => ["organization-teams", organizationId, size] as const,
  entityPage: (kind: string, entityId: string) => ["entity-page", kind, entityId] as const,
  relatedPages: (kind: string) => ["related-pages", kind] as const,
  channels: ["page-channels"] as const,
  youtubeChannel: (pageId: string, url: string) => ["youtube-channel", pageId, url] as const,
  youtubeChannels: (pageIds: readonly string[]) => ["youtube-channels", ...pageIds] as const,
  youtubeVideos: (pageId: string, url: string, form = "ALL") => ["youtube-videos", pageId, url, form] as const,
  pageSearch: (kind: string, query: string) => ["page-search", kind, query] as const,
  pageSearchList: (kind: string, query: string) => ["page-search-list", kind, query] as const,
  postSearchAll: ["post-search"] as const,
  postSearch: (query: string) => ["post-search", query] as const,
  pagePostAll: ["page-posts"] as const,
  pagePosts: (revision: number, pageId: string, manage: boolean, kind: string | undefined, size = 20) =>
    ["page-posts", revision, pageId, manage, kind, size] as const,
  pagePostCountAll: ["page-post-count"] as const,
  pagePostCount: (pageId: string, kind?: "VIDEO") =>
    (kind ? ["page-post-count", pageId, kind] : ["page-post-count", pageId]) as readonly unknown[],
  feedAll: ["community-feed"] as const,
  feed: (revision: number, about?: string) => ["community-feed", revision, about ?? null] as const,
  /** The newest posts about one subject (`kind:id`), as a subject's page shows them. */
  postsAbout: (about: string, size: number) => ["community-feed", "about", about, size] as const,
  feedVideos: (form: string, about?: string, official?: boolean) =>
    ["feed-videos", form, about ?? null, official ?? null] as const,
  feedPicks: (kind: string | undefined, region: string | undefined, size: number) =>
    ["feed-picks", kind ?? null, region ?? null, size] as const,
  feedVideo: (videoId: string) => ["feed-video", videoId] as const,
  videosAfter: (videoId: string) => ["feed-video", videoId, "next"] as const,
  playerViews: (whose: Readonly<Query>, locale: string) => ["player-views", whose, locale] as const,
  liveNow: ["feed-live"] as const,
  officialChannels: ["official-channels"] as const,
  officialVideos: (form: string, region: string | undefined, channel: string | undefined) =>
    ["official-videos", form, region ?? null, channel ?? null] as const,
  activePages: ["feed-pages"] as const,
  commentAll: ["post-comments"] as const,
  comments: (postId: string) => ["post-comments", postId] as const,
  communityMemberAll: ["community-member"] as const,
  member: (memberId: string, revision: number) => ["community-member", memberId, revision] as const,
  memberFollowAll: ["member-follows"] as const,
  memberFollows: (memberId: string, side: string, revision: number) =>
    ["member-follows", memberId, side, revision] as const,
  memberPostAll: ["member-posts"] as const,
  memberPosts: (memberId: string, revision: number) => ["member-posts", memberId, revision] as const,
  memberSettingsAll: ["member-settings"] as const,
  memberSettings: (revision: number) => ["member-settings", revision] as const,
  memberComments: (memberId: string) => ["member-comments", memberId] as const,
  memberLikeAll: ["member-likes"] as const,
  memberLikes: (memberId: string, revision: number) => ["member-likes", memberId, revision] as const,
  collectionAll: ["collections"] as const,
  memberCollections: (memberId: string, revision: number) => ["collections", "member", memberId, revision] as const,
  collection: (collectionId: string, revision: number) => ["collections", "one", collectionId, revision] as const,
  collectionItemAll: (collectionId: string) => ["collections", "items", collectionId] as const,
  collectionItems: (collectionId: string, kind: CollectionItemKindPath | undefined, revision: number) =>
    ["collections", "items", collectionId, kind ?? null, revision] as const,
  collectionHeld: (collectionId: string, revision: number) => ["collections", "held", collectionId, revision] as const,
  collectionChoices: (revision: number, postId?: string) =>
    ["collections", "choices", revision, postId ?? null] as const,
  postAll: ["community-post"] as const,
  post: (postId: string, revision: number) => ["community-post", postId, revision] as const,
  competitionFeed: (filter: Query, size: number) => ["published-competitions", "feed", filter, size] as const,
  managedPages: (revision: number) => ["managed-pages", revision] as const,
  claims: (revision: number) => ["my-claims", revision] as const,
  channelSuggestionAll: ["my-channel-suggestions"] as const,
  channelSuggestions: (revision: number) => ["my-channel-suggestions", revision] as const,
  channelCheck: (url: string) => ["channel-check", url] as const,
  managedPageAll: ["managed-page"] as const,
  managedPage: (revision: number, pageId: string) => ["managed-page", revision, pageId] as const,
  viewerAll: ["page-viewer"] as const,
  viewer: (revision: number, pageId: string) => ["page-viewer", revision, pageId] as const,
  memberAll: ["page-members"] as const,
  members: (revision: number, pageId: string) => ["page-members", revision, pageId] as const,
  followAll: ["my-follows"] as const,
  entityFollowAll: ["entity-follow"] as const,
  entityFollow: (kind: string, entityId: string, revision: number) =>
    ["entity-follow", kind, entityId, revision] as const,
  entityFollows: (revision: number) => ["entity-follow", "mine", revision] as const,
  allEntityFollows: (revision: number) => ["entity-follow", "all", revision] as const,
  follows: (revision: number) => ["my-follows", revision] as const,
  suggestionAll: ["page-suggestions"] as const,
  suggestions: (revision: number, size: number) => ["page-suggestions", revision, size] as const,
  unreadAll: ["notifications-unread"] as const,
  unread: (revision: number) => ["notifications-unread", revision] as const,
  notificationAll: ["notifications"] as const,
  notifications: (revision: number, page: number, size: number) => ["notifications", revision, page, size] as const,
  inbox: (revision: number, size: number) => ["notifications", revision, "inbox", size] as const,
  historyAll: ["history"] as const,
  history: (revision: number, kind?: HistoryKind) => ["history", revision, kind ?? null] as const,
  watchedPlaces: (revision: number) => ["watched-places", revision] as const,
  translationStatus: ["translation-status"] as const,
  /** A post's text changes its version, so an edited post is translated again. */
  postTranslation: (postId: string, version: number, locale: string) =>
    ["post-translation", postId, version, locale] as const,
}

/**
 * Refreshes every list a post appears in or is counted in: the page's posts and its post counts, the home feed and
 * post search. Writing, editing, pinning, hiding or deleting a post changes all of them.
 */
export const refreshPostLists = (client: QueryClient) =>
  Promise.all(
    [
      communityKeys.pagePostAll,
      communityKeys.pagePostCountAll,
      communityKeys.feedAll,
      communityKeys.postSearchAll,
      communityKeys.memberPostAll,
      communityKeys.memberLikeAll,
      communityKeys.collectionAll,
      communityKeys.postAll,
    ].map((queryKey) => client.invalidateQueries({ queryKey })),
  )

/** Refreshes every view of the collections, and the member pages that count them. */
export const refreshCollections = (client: QueryClient) =>
  Promise.all(
    [communityKeys.collectionAll, communityKeys.communityMemberAll, communityKeys.memberSettingsAll].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  )
