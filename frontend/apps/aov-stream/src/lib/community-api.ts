import type {
  ActivePage,
  CollectionChoice,
  CollectionDraft,
  CollectionEntry,
  CollectionItem,
  CollectionItemKindPath,
  CommunityComment,
  CommunityMember,
  CommunityNotification,
  MemberCard,
  MemberCollection,
  MemberComment,
  CommunityPost,
  CommunityProfile,
  CompetitionView,
  FeedPost,
  FeedVideo,
  FollowKind,
  FollowState,
  FollowedEntity,
  Liking,
  LiveNow,
  MemberSettings,
  OfficialChannel,
  ChannelCheck,
  ChannelSuggestion,
  PageClaim,
  PageManager,
  PageSlice,
  PageViewer,
  PostTranslation,
  Reaction,
  SeenItem,
  TeamAffiliation,
  TranslationStatus,
  WatchedPlace,
  YouTubeChannel,
  YouTubePageChannels,
  YouTubeUploadForm,
  YouTubeVideoPage,
  SuggestedPerson,
} from "@aov/community-contracts"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import {
  competitionPagePlayerNames,
  feedVideoPlayerName,
  feedVideosPlayerNames,
  livePlayerNames,
  pagesPlayerNames,
} from "./player-names"
import { communityGetAll, communityRequest } from "./stream-api"
import type { HistoryKind, Query } from "./community-keys"

const list = (path: string, query: Query) => `${path}?${new URLSearchParams(query)}`
const id = (value: string) => encodeURIComponent(value)

/** Every endpoint of community-service that Stream calls, so no component holds a URL. */
export const communityApi = {
  page: (pageId: string) => communityRequest<CommunityProfile>(`/pages/${id(pageId)}`),
  /** A page by its id, or by its code when the address carries one. */
  pageByAddress: (idOrCode: string) =>
    communityRequest<CommunityProfile>(
      `/pages/${/^[0-9a-f-]{36}$/i.test(idOrCode) ? id(idOrCode) : `by-code/${id(idOrCode)}`}`,
    ),
  pageByEntity: (kind: string, entityId: string) =>
    communityRequest<CommunityProfile>(`/pages/by-entity/${kind}/${entityId}`),
  pageTeams: (pageId: string) => communityRequest<TeamAffiliation[]>(`/pages/${pageId}/teams`),
  pages: (query: Query) => communityRequest<PageSlice<CommunityProfile>>(list("/pages", query)),
  /** The published teams an organization owns. */
  organizationTeams: (organizationId: string, page: number, size: number) =>
    communityRequest<PageSlice<CommunityProfile>>(
      list("/pages", { kind: "TEAM", organizationId, page: String(page), size: String(size) }),
    ),
  posts: (query: Query) => communityRequest<PageSlice<FeedPost>>(list("/posts", query)),
  feed: (query: Query) => communityRequest<PageSlice<FeedPost>>(list("/me/feed", query)),
  /** The videos of the feed (ADR-073): `form` and, for those about one subject, `about`. */
  feedVideos: (query: Query) =>
    communityRequest<PageSlice<FeedVideo>>(list("/feed/videos", query)).then(feedVideosPlayerNames),
  /** One video of each creator's and player's channel that still publishes (ADR-108): `kind`, `region`, `size`. */
  feedPicks: (query: Query) =>
    communityRequest<{ items: FeedVideo[] }>(list("/feed/picks", query)).then(feedVideosPlayerNames),
  feedVideo: (videoId: string) => communityRequest<FeedVideo>(`/feed/videos/${id(videoId)}`).then(feedVideoPlayerName),
  /** The videos to watch after one: of its show, about its hero, of its channel, then the newest. */
  videosAfter: (videoId: string, size: number) =>
    communityRequest<{ items: FeedVideo[] }>(list(`/feed/videos/${id(videoId)}/next`, { size: String(size) })).then(
      feedVideosPlayerNames,
    ),
  /** The official channels' videos that follow a player through a match (ADR-111): of a `playerId` or a `seriesId`. */
  playerViews: (query: Query) => communityRequest<PageSlice<LibraryVideo>>(list("/videos", query)),
  /** What the site's channels broadcast now, soon and lately (ADR-089). */
  liveNow: () => communityRequest<LiveNow>("/feed/live").then(livePlayerNames),
  /** The official channels' videos: `region` (or `GLOBAL`) and `channel` narrow them. */
  officialVideos: (query: Query) => communityRequest<PageSlice<FeedVideo>>(list("/feed/official/videos", query)),
  officialChannels: () => communityRequest<{ items: OfficialChannel[] }>("/feed/official/channels"),
  /** The pages that posted or published a video lately. */
  activePages: () => communityRequest<{ items: ActivePage[] }>("/feed/pages").then(pagesPlayerNames),
  /** The heroes several voices talk about this week. */
  pagePosts: (pageId: string, query: Query, { manage, personal }: { manage: boolean; personal: boolean }) =>
    communityRequest<PageSlice<CommunityPost>>(
      list(`${manage || personal ? "/me" : ""}/pages/${pageId}/${personal ? "feed" : "posts"}`, query),
    ),
  pagePostCount: (pageId: string, kind?: "VIDEO") =>
    communityRequest<PageSlice<unknown>>(list(`/pages/${pageId}/posts`, { ...(kind ? { kind } : {}), size: "1" })),
  /** The comments of a post; `personal` reads them as the signed-in reader, with what they liked. */
  comments: (postId: string, page: number, personal = false) =>
    communityRequest<PageSlice<CommunityComment>>(
      list(`${personal ? "/me" : ""}/posts/${postId}/comments`, { page: String(page), size: "30" }),
    ),
  /** A member page; `personal` also says whether the signed-in reader follows the member. */
  member: (memberId: string, personal = false) =>
    communityRequest<CommunityMember>(`${personal ? "/me" : ""}/members/${id(memberId)}`),
  followMember: (memberId: string, following: boolean) =>
    communityRequest<{ following: boolean; followers: number }>(`/me/members/${id(memberId)}/follow`, {
      body: { following },
    }),
  /** Who follows a member, or the members they follow; `personal` says for each whether the reader follows them. */
  memberFollows: (memberId: string, side: "followers" | "following/members", page: number, personal: boolean) =>
    communityRequest<PageSlice<MemberCard>>(
      list(`${personal ? "/me" : ""}/members/${id(memberId)}/${side}`, { page: String(page), size: "30" }),
    ),
  memberFollowedPages: (memberId: string, page: number) =>
    communityRequest<PageSlice<CommunityProfile>>(
      list(`/members/${id(memberId)}/following/pages`, { page: String(page), size: "30" }),
    ),
  /** The posts a member published as themselves; `personal` reads them with the signed-in reader's likes. */
  memberPosts: (memberId: string, page: number, personal: boolean) =>
    communityRequest<PageSlice<FeedPost>>(
      list(`${personal ? "/me" : ""}/members/${id(memberId)}/posts`, { page: String(page), size: "20" }),
    ),
  /** The comments a member wrote, each with a line about its post. */
  memberComments: (memberId: string, page: number) =>
    communityRequest<PageSlice<MemberComment>>(
      list(`/members/${id(memberId)}/comments`, { page: String(page), size: "20" }),
    ),
  /** The posts a member reacted to; `personal` reads them with the signed-in reader's reactions. */
  memberLikes: (memberId: string, page: number, personal: boolean) =>
    communityRequest<PageSlice<FeedPost>>(
      list(`${personal ? "/me" : ""}/members/${id(memberId)}/likes`, { page: String(page), size: "20" }),
    ),
  /** The collections of a member (ADR-107); `personal` also gives their owner those only they see. */
  memberCollections: (memberId: string, page: number, personal: boolean) =>
    communityRequest<PageSlice<MemberCollection>>(
      list(`${personal ? "/me" : ""}/members/${id(memberId)}/collections`, { page: String(page), size: "24" }),
    ),
  collection: (collectionId: string, personal: boolean) =>
    communityRequest<MemberCollection>(`${personal ? "/me" : ""}/collections/${id(collectionId)}`),
  collectionItems: (
    collectionId: string,
    kind: CollectionItemKindPath | undefined,
    page: number,
    personal: boolean,
    size = 24,
  ) =>
    communityRequest<PageSlice<CollectionItem>>(
      list(`${personal ? "/me" : ""}/collections/${id(collectionId)}/items`, {
        ...(kind ? { kind } : {}),
        page: String(page),
        size: String(size),
      }),
    ),
  /** The posts one of the reader's own collections holds. */
  collectionPostIds: async (collectionId: string) => {
    const items = await communityGetAll<CollectionItem>(`/me/collections/${id(collectionId)}/items`, { size: 100 })
    return items.flatMap((item) => (item.post ? [item.post.post.id] : []))
  },
  /** The reader's own collections to put something in, with those that hold `postId` marked. */
  collectionChoices: (postId?: string) =>
    communityRequest<{ items: CollectionChoice[] }>(`/me/collections${postId ? `?post=${id(postId)}` : ""}`),
  createCollection: (body: CollectionDraft) => communityRequest<MemberCollection>("/me/collections", { body }),
  changeCollection: (collectionId: string, body: CollectionDraft) =>
    communityRequest<MemberCollection>(`/me/collections/${id(collectionId)}`, { method: "PUT", body }),
  deleteCollection: (collectionId: string) =>
    communityRequest(`/me/collections/${id(collectionId)}/remove`, { body: {} }),
  addToCollection: (collectionId: string, body: CollectionEntry) =>
    communityRequest<CollectionItem>(`/me/collections/${id(collectionId)}/items`, { body }),
  /** The line under a linked video or picture; null for none. */
  describeCollectionItem: (collectionId: string, itemId: string, caption: string | null) =>
    communityRequest<CollectionItem>(`/me/collections/${id(collectionId)}/items/${id(itemId)}`, {
      method: "PUT",
      body: { caption },
    }),
  /** Puts an item right before another one, or at the end when `before` is null. */
  moveCollectionItem: (collectionId: string, itemId: string, before: string | null) =>
    communityRequest(`/me/collections/${id(collectionId)}/items/${id(itemId)}/move`, { body: { before } }),
  removeCollectionItem: (collectionId: string, itemId: string) =>
    communityRequest(`/me/collections/${id(collectionId)}/items/${id(itemId)}/remove`, { body: {} }),
  removePostFromCollection: (collectionId: string, postId: string) =>
    communityRequest(`/me/collections/${id(collectionId)}/posts/${id(postId)}/remove`, { body: {} }),
  reportCollection: (collectionId: string, reason: string) =>
    communityRequest(`/me/collections/${id(collectionId)}/reports`, { body: { reason } }),
  /** One published post with its page, if any. */
  post: (postId: string, personal: boolean) =>
    communityRequest<FeedPost>(`${personal ? "/me" : ""}/posts/${id(postId)}`),
  /** Counts a reading of a post, for an account also in its history (ADR-093); answers the views after it. */
  readPost: (postId: string, personal: boolean) =>
    communityRequest<{ views: number }>(`${personal ? "/me" : ""}/posts/${id(postId)}/views`, {
      method: "POST",
      keepalive: true,
    }),
  /** What the reader read and watched, the latest first. */
  history: (kind: HistoryKind | undefined, page: number) =>
    communityRequest<PageSlice<SeenItem>>(
      list("/me/history", { ...(kind ? { kind } : {}), page: String(page), size: "24" }),
    ),
  forgetSeen: (kind: HistoryKind, subject: string) =>
    communityRequest(`/me/history/${kind}/${id(subject)}/remove`, { method: "POST" }),
  clearHistory: () => communityRequest("/me/history/clear", { method: "POST" }),
  /** How far the account watched each of its latest videos. */
  watchedPlaces: () => communityRequest<{ items: WatchedPlace[] }>("/me/history/videos"),
  keepWatched: (videoId: string, body: { second: number; live: boolean; done: boolean }) =>
    communityRequest(`/me/history/videos/${id(videoId)}`, { method: "PUT", body, keepalive: true }),
  /** Player names come in capitals, as on every tournament screen. */
  competitions: (query: Query) =>
    communityRequest<PageSlice<CompetitionView>>(list("/competitions", query)).then(competitionPagePlayerNames),
  /** The YouTube channel behind one of the page's links, given exactly as the page lists it. */
  youtubeChannel: (pageId: string, url: string) =>
    communityRequest<YouTubeChannel>(list(`/pages/${id(pageId)}/youtube-channel`, { url })),
  /** The YouTube channels of several pages (at most 100) in one answer, each from the page's first channel link. */
  youtubeChannels: (pageIds: readonly string[]) =>
    communityRequest<YouTubePageChannels>(list("/pages/youtube-channels", { ids: pageIds.join(",") })),
  /** Uploads of that channel, all of them or those of one `form`, from the newest when no token is given. */
  youtubeVideos: (
    pageId: string,
    url: string,
    { form, pageToken }: { form?: YouTubeUploadForm; pageToken: string | null },
  ) =>
    communityRequest<YouTubeVideoPage>(
      list(`/pages/${id(pageId)}/youtube-channel/videos`, {
        url,
        ...(form ? { form } : {}),
        ...(pageToken ? { pageToken } : {}),
      }),
    ),

  managedPages: () => communityRequest<CommunityProfile[]>("/me/pages"),
  claims: () => communityRequest<PageClaim[]>("/me/claims"),
  channelSuggestions: () => communityRequest<ChannelSuggestion[]>("/me/channel-suggestions"),
  managedPage: (pageId: string) => communityRequest<CommunityProfile>(`/me/pages/${pageId}/profile`),
  viewer: (pageId: string) => communityRequest<PageViewer>(`/me/pages/${pageId}`),
  savePresentation: (pageId: string, body: { version: number; content: unknown }) =>
    communityRequest(`/me/pages/${pageId}/presentation`, { method: "PUT", body }),
  members: (pageId: string) => communityRequest<PageManager[]>(`/me/pages/${pageId}/members`),
  invite: (pageId: string, role: string) =>
    communityRequest<{ token: string }>(`/me/pages/${pageId}/invitations`, { body: { role } }),
  changeMember: (pageId: string, memberId: string, action: string) =>
    communityRequest(`/me/pages/${pageId}/members/${memberId}/${action}`, { body: {} }),
  acceptInvitation: (token: string) =>
    communityRequest<{ pageId: string }>("/me/invitations/accept", { body: { token } }),
  /** A post that speaks for the page. */
  writePost: (pageId: string, body: Record<string, unknown>) =>
    communityRequest(`/me/pages/${pageId}/posts`, { body: { ...body, asPage: true } }),
  /** A post of the reader's own, which belongs to no page. */
  writeOwnPost: (body: Record<string, unknown>) => communityRequest<CommunityPost>("/me/posts", { body }),
  /** Changes a post: a page's through its page, a member's own one directly. */
  changePost: (post: Pick<CommunityPost, "id" | "pageId">, body: Record<string, unknown>) =>
    post.pageId
      ? communityRequest(`/me/pages/${post.pageId}/posts/${post.id}`, {
          method: "PUT",
          body: { ...body, asPage: true },
        })
      : communityRequest(`/me/posts/${id(post.id)}`, {
          method: "PUT",
          body: Object.fromEntries(Object.entries(body).filter(([key]) => key !== "asPage")),
        }),
  /** Reports a post or a comment under it: to the page's moderators, or to the administrators for a member's post. */
  reportPost: (post: Pick<CommunityPost, "id" | "pageId">, body: { commentId?: string; reason: string }) =>
    post.pageId
      ? communityRequest(`/me/pages/${post.pageId}/reports`, { body: { postId: post.id, ...body } })
      : communityRequest(`/me/posts/${id(post.id)}/reports`, { body }),
  /** Gives the reader's reaction to a post (`null` takes it back). */
  reactToPost: (postId: string, reaction: Reaction | null) =>
    communityRequest<Liking>(`/me/posts/${postId}/like`, {
      body: reaction ? { liked: true, reaction } : { liked: false },
    }),
  comment: (postId: string, body: { body: string; asPage: boolean; parentId?: string }) =>
    communityRequest(`/me/posts/${postId}/comments`, { body }),
  reactToComment: (commentId: string, reaction: Reaction | null) =>
    communityRequest<Liking>(`/me/comments/${id(commentId)}/like`, {
      body: reaction ? { liked: true, reaction } : { liked: false },
    }),
  report: (pageId: string, body: { postId: string; commentId?: string; reason: string }) =>
    communityRequest(`/me/pages/${pageId}/reports`, { body }),
  moderate: (pageId: string, body: { postId: string; commentId?: string; hidden: boolean }) =>
    communityRequest(`/me/pages/${pageId}/moderate`, { body }),
  pin: (pageId: string, postId: string, pinned: boolean) =>
    communityRequest(`/me/pages/${pageId}/posts/${postId}/pin`, { body: { pinned } }),
  /** A claim of a page, or a correction suggested for it. */
  sendPageRequest: (pageId: string, kind: "claims" | "reports", body: { evidence: string } | { reason: string }) =>
    communityRequest(`/me/pages/${pageId}/${kind}`, { body }),
  /** Which channel a link names and the pages that have it. */
  checkChannel: (url: string) =>
    communityRequest<ChannelCheck>(`/me/channel-check?${new URLSearchParams({ url }).toString()}`),
  /** Another YouTube channel for a page. */
  suggestChannel: (pageId: string, body: { url: string; note: string | null }) =>
    communityRequest<ChannelSuggestion>(`/me/pages/${pageId}/channel-suggestions`, { body }),
  /** A creator or player the site has no page of, with their channel. */
  nominateChannel: (body: {
    name: string
    person: SuggestedPerson
    country: string | null
    url: string
    note: string | null
  }) => communityRequest<ChannelSuggestion>("/me/channel-nominations", { body }),
  startLive: (pageId: string, body: { url: string; title: string }) =>
    communityRequest(`/me/pages/${pageId}/live`, { method: "PUT", body }),
  endLive: (pageId: string) => communityRequest(`/me/pages/${pageId}/live/end`, { body: {} }),

  memberSettings: () => communityRequest<MemberSettings>("/me/member"),
  /** Whether the reader's member page is hidden, and the country it shows (null for none). */
  changeMemberPage: (body: { hidden: boolean; region: string | null }) =>
    communityRequest<MemberSettings>("/me/member", { method: "PUT", body }),

  follows: async () => ({ items: await communityGetAll<CommunityProfile>("/me/follows") }),
  /** Followers of a competition, team, player or person without a page; `personal` adds whether the reader follows. */
  entityFollow: (kind: FollowKind, entityId: string, personal: boolean) =>
    communityRequest<FollowState>(`${personal ? "/me" : ""}/follows/${kind}/${id(entityId)}`),
  followEntity: (kind: FollowKind, entityId: string, following: boolean) =>
    communityRequest<FollowState>(`/me/follows/${kind}/${id(entityId)}`, { body: { following } }),
  /** Everything the reader follows without a page. */
  allEntityFollows: () => communityGetAll<FollowedEntity>("/me/follows/entities"),
  /** What the reader follows without a page, the latest first. */
  entityFollows: (page: number) =>
    communityRequest<PageSlice<FollowedEntity>>(list("/me/follows/entities", { page: String(page), size: "30" })),
  suggestions: (size: number) =>
    communityRequest<PageSlice<CommunityProfile>>(list("/me/suggestions", { size: String(size) })),
  follow: (pageId: string, following: boolean) =>
    communityRequest(`/me/pages/${pageId}/follow`, { body: { following } }),
  unreadNotifications: () => communityRequest<{ unread: number }>("/me/notifications/unread"),
  notifications: (page: number, size: number) =>
    communityRequest<PageSlice<CommunityNotification>>(
      list("/me/notifications", { page: String(page), size: String(size) }),
    ),
  readNotification: (notificationId: string) =>
    communityRequest(`/me/notifications/${notificationId}/read`, { body: {} }),
  readAllNotifications: () => communityRequest("/me/notifications/read-all", { body: {} }),
  /** Whether posts can be translated now, and into which languages (ADR-037). */
  translationStatus: () => communityRequest<TranslationStatus>("/translation"),
  /** A published post in `locale`. A new translation can take a while, more so with images and a second try. */
  postTranslation: (postId: string, locale: string, signal?: AbortSignal) =>
    communityRequest<PostTranslation>(list(`/posts/${id(postId)}/translation`, { locale }), {
      signal,
      timeoutMs: 90_000,
    }),
}
