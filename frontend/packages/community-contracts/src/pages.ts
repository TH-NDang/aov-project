import type { YouTubeChannel } from "./channels"
import type { Lane } from "./index"

export type ProfileKind = "ORGANIZATION" | "TEAM" | "PLAYER" | "PERSON" | "CIRCUIT"
export const personRoleLabels = {
  COACH: "Huấn luyện viên",
  TEAM_ANALYST: "Phân tích đội tuyển",
  HOST: "MC",
  INTERVIEWER: "Phỏng vấn",
  CASTER: "Bình luận viên",
  GUEST_ANALYST: "Khách mời phân tích",
  CREATOR: "Nhà sáng tạo nội dung",
} as const
export type PersonRole = keyof typeof personRoleLabels
export type PersonRoleFilter = PersonRole | "COACHING" | "BROADCAST"
export const isIndividualProfile = (kind: ProfileKind) => kind === "PLAYER" || kind === "PERSON"
export const isCommunityProfile = (kind: ProfileKind) => kind !== "CIRCUIT"
export const isCoachingRole = (role: PersonRole) => role === "COACH" || role === "TEAM_ANALYST"
/** The admin directory a staff role is kept in: the team's coaching staff, a tournament's crew, or creators. */
export type PersonnelGroup = "COACHING" | "BROADCAST" | "CREATOR"
export const personnelGroupOf = (role: PersonRole): PersonnelGroup =>
  isCoachingRole(role) ? "COACHING" : role === "CREATOR" ? "CREATOR" : "BROADCAST"
export type PageRole = "OWNER" | "EDITOR" | "MODERATOR"
/** `official` marks a channel run by the organization, team or player itself. */
export type ProfileLink = { label: string; url: string; official?: boolean | null }
export type ProfileSource = { label: string; url: string; checkedOn?: string | null }
/** A milestone; `tournamentId` names the tournament it happened at, when the app records it. */
export type ProfileHistory = {
  startsOn?: string | null
  endsOn?: string | null
  title: string
  relatedPageId?: string | null
  tournamentId?: string | null
  role?: string | null
  sourceUrl?: string | null
}
/**
 * A result of a team or player. `placement` is the wording, shown as written; the rank is stored beside it: `place` is
 * the final place (1 is the title), `placeTo` the last place of a shared standing (8 for "5-8"), and `award` marks an
 * individual award, which has no place. Older records have none of the three; `achievementRank` then reads the wording.
 */
export type ProfileAchievement = {
  title: string
  placement: string
  place?: number | null
  placeTo?: number | null
  award?: boolean | null
  date?: string | null
  tournamentId?: string | null
  sourceUrl?: string | null
}
/** Where a member stands in a team: the starting lineup, the bench, the staff, or gone. */
export type RosterStanding = "ACTIVE" | "SUBSTITUTE" | "STAFF" | "LEFT"
/**
 * A member of a team's roster. Readers group and mark members by `lane`, `standing` and `captain`; `role` and `status` are the
 * wording shown as written. A staff member has no lane. See spec 04, roster codes.
 */
export type ProfileMember = {
  pageId?: string | null
  name: string
  role: string
  status?: string | null
  lane?: Lane | null
  standing?: RosterStanding | null
  /** The team's captain; absent means no. */
  captain?: boolean | null
  startsOn?: string | null
  endsOn?: string | null
  sourceUrl?: string | null
}
export type ProfileContent = {
  name: string
  shortName?: string | null
  country?: string | null
  biography?: string | null
  avatarUrl?: string | null
  coverUrl?: string | null
  links: ProfileLink[]
  sources: ProfileSource[]
  history: ProfileHistory[]
  achievements: ProfileAchievement[]
  roster: ProfileMember[]
  personRoles?: PersonRole[]
  channelOrganizationId?: string | null
  /** The organization that owns a team; only team pages have one. */
  organizationId?: string | null
}
export type TeamAffiliation = {
  teamPageId: string
  teamCode: string
  teamName: string
  teamAvatarUrl?: string | null
  member: ProfileMember
}
export type ProfilePresentation = Pick<ProfileContent, "biography" | "avatarUrl" | "coverUrl" | "links">
export type CommunityProfile = {
  id: string
  version: number | null
  code: string
  kind: ProfileKind
  entityId?: string | null
  content: ProfileContent | null
  published: boolean
  represented: boolean
  followers: number
  updatedAt: string
  /** The day of the last activity, in a list ordered by it. */
  lastActiveOn?: string | null
  /** Tied by its history to the page a picker was opened from. */
  related?: boolean
  /** The team behind each team page its history relates to, by that page's id; only on a page read alone. */
  historyTeams?: Record<string, string>
  /** Present while the page is broadcasting. */
  live?: PageLive | null
}
/** A running broadcast of a page; see spec 04, live status. */
export type PageLive = { url: string; title: string; startedAt: string }
export type PageClaim = {
  id: string
  version: number
  pageId: string
  pageName: string
  name: string
  evidence: string
  status: "PENDING" | "APPROVED" | "REJECTED"
  resolution?: string | null
  createdAt: string
}
/** What a nominated person without a page is; the page made for them follows from it. */
export type SuggestedPerson = "CREATOR" | "PLAYER"
/**
 * A YouTube channel a reader suggested (ADR-109): for a page, or for a person without one, who has `person`. `name` is
 * the page's name or the one the reader gave. `channelKey` is the same for every way to write one channel.
 */
export type ChannelSuggestion = {
  id: string
  pageId: string | null
  pageCode: string | null
  pageKind: ProfileKind | null
  name: string
  person: SuggestedPerson | null
  country: string | null
  url: string
  channelKey: string
  note: string | null
  sender: string
  status: PageClaim["status"]
  resolution: string | null
  createdAt: string
}
/**
 * What a link leads to, told before the channel is suggested. `exists` is null when YouTube cannot be asked now;
 * `channel` is missing then, and when a page of the site shows it.
 */
export type ChannelCheck = {
  exists: boolean | null
  channel: {
    id: string
    title: string
    handle: string | null
    avatarUrl: string | null
    subscriberCount: number | null
  } | null
  listedOn: { pageId: string; code: string; kind: ProfileKind; name: string }[]
}
/** What a suggested channel is: as YouTube tells it, and the pages, drafts included, that link to it already. */
export type SuggestedChannel = {
  channel: YouTubeChannel | null
  listedOn: { pageId: string; name: string; published: boolean }[]
}
export type PageManager = { id: string; name: string; role: PageRole; self: boolean }
/** An unused owner handover code; the code itself is returned only once, when issued. */
export type PageHandover = { pending: boolean; expiresAt: string | null }
export type PageViewer = { role: PageRole | ""; following: boolean; version: number; name: string }
export type CommunityPost = {
  id: string
  version: number
  /** The page the post speaks for; null for a member's own post, which belongs to no page. */
  pageId: string | null
  authorName: string
  asPage: boolean
  body: string
  status: "DRAFT" | "PUBLISHED" | "HIDDEN"
  createdAt: string
  own: boolean
  likes: number
  /** Always false in the anonymous public list. */
  liked: boolean
  /** Visible (not hidden) comments. */
  comments: number
  /** Absent in responses from services older than post kinds; treat as TEXT. */
  kind?: PostKind
  /** Required for NEWS, optional otherwise. */
  title?: string | null
  /** The video of a VIDEO post. */
  videoUrl?: string | null
  /** Up to four images. */
  imageUrls?: string[]
  /** Only page posts are pinned, one per page. */
  pinned?: boolean
  /** The writer's member page; null for a post that speaks for the page or a writer who hides their page. */
  authorId?: string | null
  /** The reader's own reaction; null when they gave none, and always in the anonymous public list. */
  reaction?: Reaction | null
  /** How many of each reaction the post has; kinds nobody gave are left out. */
  reactions?: ReactionCounts
  /** The country the writer's member page shows (ISO 3166), null like `authorId`. */
  authorRegion?: string | null
  /** The key of the writer's profile card in wiki-service (ADR-042), null like `authorId`. */
  authorProfileKey?: string | null
  /**
   * What the post is about besides its page, in the writer's order, each `kind:id` (ADR-058; read them with
   * `readPostSubjects`). Absent in responses from services older than post subjects.
   */
  subjects?: string[]
  /** How often the post was read (ADR-093). Absent in responses from services older than post views. */
  views?: number
}
/** How a reader reacts to a post or a comment; each reader keeps one (spec 04, reactions). */
export type Reaction = "LIKE" | "LOVE" | "HAHA" | "WOW" | "SAD" | "ANGRY"
export type ReactionCounts = Partial<Record<Reaction, number>>
/** The answer to giving or taking back a reaction. */
export type Liking = { liked: boolean; likes: number; reaction?: Reaction | null; reactions?: ReactionCounts }
export type PostKind = "TEXT" | "NEWS" | "VIDEO"
export const postKindLabels: Record<PostKind, string> = { TEXT: "Bài viết", NEWS: "Tin tức", VIDEO: "Video" }
/** The published page a feed post belongs to; the avatar follows the representative's presentation. */
export type PageCard = {
  id: string
  code: string
  kind: ProfileKind
  name: string
  avatarUrl?: string | null
  represented: boolean
  /** On a player's card: the team they play for now. */
  team?: TeamBadge | null
  /** The region the page names, as its editors wrote it: a code such as `VN`, or a country's name. */
  country?: string | null
}
/** A team as a player's posts show it, beside the player's name. */
export type TeamBadge = { id: string; code: string; name: string; logoUrl?: string | null }
/** An item of the cross-page feed (`GET /posts`, `GET /me/feed`); a member's own post has no page. */
export type FeedPost = { post: CommunityPost; page: PageCard | null }
export type CommunityComment = {
  id: string
  postId: string
  authorName: string
  asPage: boolean
  body: string
  createdAt: string
  own: boolean
  /** The comment this one answers; null or absent for a comment on the post itself. Replies are one level deep. */
  parentId?: string | null
  /** Absent in responses from services older than comment likes, which then offer no like. */
  likes?: number
  /** Always false in the anonymous public list. */
  liked?: boolean
  /** The writer's member page; null for a comment that speaks for the page or a writer who hides their page. */
  authorId?: string | null
  /** As on a post. */
  reaction?: Reaction | null
  reactions?: ReactionCounts
  authorRegion?: string | null
  authorProfileKey?: string | null
}
/** A member page: the name the account wrote under last, since when, and how much of its writing is on show. */
export type CommunityMember = {
  id: string
  name: string
  /** The country the member chose (ISO 3166), or null. */
  region: string | null
  /** The key of the account's profile card in wiki-service: introduction, avatar and cover (ADR-042). */
  profileKey?: string
  activeSince: string
  posts: number
  comments: number
  /** Reactions the member's posts and comments received. */
  likesReceived?: number
  /** How many members and pages the member follows. */
  following?: number
  /** How many members follow the member. */
  followers?: number
  /** Whether the signed-in reader follows the member; null for a guest. */
  followed?: boolean | null
  /** How many of the member's collections everybody sees (ADR-107). */
  collections?: number
}
/** A member in a list of follows; `followed` says whether the signed-in reader follows them, null for a guest. */
export type MemberCard = {
  id: string
  name: string
  region: string | null
  /** As on a member page. */
  profileKey?: string
  followed?: boolean | null
}
/** What an account follows without a page, as its address names it (spec 04, follows). */
export type FollowKind = "competitions" | "teams" | "players" | "people" | "heroes"
/** Whether the signed-in reader follows a competition, team, player, person or hero (null for a guest), and how many do. */
export type FollowState = { following: boolean | null; followers: number }
/** One of the reader's follows without a page; `name` is null once it is no longer on show. */
export type FollowedEntity = {
  kind: FollowKind
  id: string
  name: string | null
  imageUrl: string | null
  /** The published page of a person, which their row opens. */
  code: string | null
  followedAt: string
}
/** A post as a line about it: its words, who wrote it, and the page it speaks for if any. */
export type PostBrief = {
  id: string
  title?: string | null
  body: string
  authorName: string
  pageId?: string | null
  pageName?: string | null
}
/** A comment a member wrote, with the post it is under. */
export type MemberComment = { comment: CommunityComment; post: PostBrief }
/** The reader's own member page; `id` is null until they write as themselves or choose whether to hide it. */
export type MemberSettings = { id: string | null; hidden: boolean; region: string | null }
/** What a notification tells its reader; the app words it in the reader's language. See spec 04, notifications. */
export type NotificationKind =
  | "PAGE_POST_PUBLISHED"
  | "PAGE_LIVE_STARTED"
  | "POST_COMMENTED"
  | "REPORT_RESOLVED"
  | "PAGE_CLAIM_APPROVED"
  | "PAGE_CLAIM_REJECTED"
  | "CHANNEL_SUGGESTION_APPROVED"
  | "CHANNEL_SUGGESTION_REJECTED"
  | "PAGE_OWNERSHIP_RECEIVED"
  | "PAGE_MEMBERSHIP_REVOKED"
/**
 * An inbox line. `kind` and its `parameters` (`pageName`, plus `title` for a broadcast) say what happened; a line sent
 * before kinds existed has no kind and keeps the sentence it was stored with in `message`.
 */
export type CommunityNotification = {
  id: string
  /** Null when no page is behind it, as for a nominated person who got none. */
  pageId: string | null
  kind?: NotificationKind | null
  parameters?: Record<string, string>
  message?: string | null
  createdAt: string
  read: boolean
}
export type CommunityReport = {
  id: string
  /** Null for a report on a member's own post, which belongs to no page. */
  pageId: string | null
  pageName?: string | null
  /** Null for a report on the page itself. */
  postId?: string | null
  /** The comment under `postId` it is about; null when it is about the post. */
  commentId?: string | null
  /** The member's collection it is about; then there is no post and no page. */
  collectionId?: string | null
  /** Who wrote the reported post or comment, or gathered the collection. */
  authorName?: string | null
  reason: string
  reportedContent: string
  createdAt: string
}

export const emptyProfile = (name = ""): ProfileContent => ({
  name,
  biography: "",
  links: [],
  sources: [],
  history: [],
  achievements: [],
  roster: [],
})
export const profileKindLabels: Record<ProfileKind, string> = {
  CIRCUIT: "Hệ thống giải",
  ORGANIZATION: "Tổ chức",
  TEAM: "Đội tuyển",
  PLAYER: "Tuyển thủ",
  PERSON: "Nhân sự",
}
