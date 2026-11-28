import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CommunityMember } from "@aov/community-contracts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { PageBar } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { hueOf, regionName } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
import { ApiError } from "../../../lib/api-client"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useProfileCard } from "../../../lib/profile-cards"
import { initials, type ProfileCard } from "../../../lib/profile-model"
import { FollowMemberButton, FollowsSheet, type FollowSide } from "../components/member-follows"
import { MemberComments, MemberLikes, MemberPosts } from "../components/member-lists"
import "../components/community.css"
import "./community-member.css"

const missing = (error: Error) => error instanceof ApiError && error.status === 404

type MemberTab = "posts" | "comments" | "likes"
const memberTabs: [MemberTab, StreamIconName, readonly [string, string]][] = [
  ["posts", "edit", ["Bài viết", "Posts"]],
  ["comments", "message", ["Bình luận", "Comments"]],
  ["likes", "heart", ["Yêu thích", "Likes"]],
]

/**
 * A community member's page (spec 04, member pages): the head as game communities draw it, with the cover, avatar and
 * introduction of their profile card (ADR-039), then three tabs: their posts, their comments, and the posts they
 * reacted to. On a computer an "About" column stands beside the tabs. The tab is in the address
 * (`?tab=`), so a link and the back button keep it. A page its member hides, or an id that names nobody, reads as
 * missing. Search engines are asked not to index it.
 */
export function CommunityMemberPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const [params, setParams] = useSearchParams()
  const requested = params.get("tab") as MemberTab | null
  const tab = memberTabs.some(([value]) => value === requested) ? requested! : "posts"
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const member = useQuery({
    queryKey: communityKeys.member(id, signedIn ? session.revision : 0),
    queryFn: () => communityApi.member(id, signedIn),
    retry: (count, error) => !missing(error) && count < 2,
  })
  const name = member.data?.name
  const mine = useOwnMemberPage(member.data?.id)
  // On a phone the page stands on its own: back, the member's name, and the page's menu in a bar of its own.
  const bar = (
    <PageBar
      title={name ?? text("Thành viên", "Member")}
      menu={member.data && <MemberMenu member={member.data} mine={mine} bare />}
    />
  )
  return (
    <StreamShell bar={bar}>
      <StreamHead
        title={name ? `${name} — AOV Stream` : text("Thành viên — AOV Stream", "Member — AOV Stream")}
        noindex
      />
      <div className="cp-container">
        <div className="cp-member-page">
          {member.isPending ? (
            <div className="hub-skeleton cp-member-skeleton" role="status" aria-label={text("Đang tải", "Loading")} />
          ) : member.isError ? (
            <section className="hub-state" role={missing(member.error) ? undefined : "alert"}>
              {missing(member.error) ? (
                <>
                  <h1>{text("Không xem được trang thành viên này", "This member page is not available")}</h1>
                  <p>
                    {text(
                      "Trang không có hoặc người dùng đã ẩn trang của mình.",
                      "There is no such page, or its member has hidden it.",
                    )}
                  </p>
                </>
              ) : (
                <>
                  <h1>{text("Chưa tải được trang thành viên", "The member page could not be loaded")}</h1>
                  <p>{member.error.message}</p>
                  <button className="cp-button" onClick={() => void member.refetch()}>
                    {text("Thử lại", "Retry")}
                  </button>
                </>
              )}
            </section>
          ) : (
            <MemberBody member={member.data} mine={mine}>
              <nav className="cp-member-tabs" aria-label={text("Mục của thành viên", "Member sections")}>
                {memberTabs.map(([value, icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-current={tab === value ? "page" : undefined}
                    onClick={() => setParams(value === "posts" ? {} : { tab: value }, { replace: true })}
                  >
                    <StreamIcon name={icon} size={16} />
                    {text(...label)}
                  </button>
                ))}
              </nav>
              {tab === "comments" ? (
                <MemberComments member={member.data} />
              ) : tab === "likes" ? (
                <MemberLikes member={member.data} />
              ) : (
                <MemberPosts member={member.data} />
              )}
            </MemberBody>
          )}
        </div>
      </div>
    </StreamShell>
  )
}

/** Whether the reader is looking at their own member page. */
function useOwnMemberPage(memberId: string | undefined) {
  const session = useCommunitySession()
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: session.status === "authenticated",
    staleTime: 60_000,
  })
  return !!memberId && own.data?.id === memberId
}

/** The head across the page, then the tabs and their list in the feed's column, and on a computer "About" beside it. */
function MemberBody({ member, mine, children }: { member: CommunityMember; mine: boolean; children: ReactNode }) {
  const card = useProfileCard(member.profileKey)
  return (
    <>
      <MemberHead member={member} card={card.data ?? null} mine={mine} />
      <div className="cp-member-columns">
        <div className="cp-member-main">{children}</div>
        <MemberAbout member={member} card={card.data ?? null} mine={mine} />
      </div>
    </>
  )
}

/**
 * The cover of the member's card across the top (their colour when they chose none), the avatar over its lower edge,
 * the name with the flag of their region and a line of introduction beside it, ⋯ and Follow at the right, then four
 * figures: posts, whom they follow, who follows them and the reactions their writing received. The two follow figures
 * open their lists. On their own page Follow becomes "Edit profile" and the cover offers to change it. On a phone ⋯ is
 * in the page's bar and Follow is a round plus.
 */
function MemberHead({ member, card, mine }: { member: CommunityMember; card: ProfileCard | null; mine: boolean }) {
  const [lists, setLists] = useState<FollowSide | null>(null)
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const compact = usePageLayout() === "compact"
  const since = new Intl.DateTimeFormat(languageTag, { month: "numeric", year: "numeric", timeZone }).format(
    new Date(member.activeSince),
  )
  const region = regionName(member.region, languageTag)
  const biography = card?.biography.trim() ?? ""
  const figures: [number, readonly [string, string], FollowSide | null][] = [
    [member.posts, ["Bài viết", "Posts"], null],
    [member.following ?? 0, ["Đang theo dõi", "Following"], "following"],
    [member.followers ?? 0, ["Người theo dõi", "Followers"], "followers"],
    [member.likesReceived ?? 0, ["Được thích", "Reactions"], null],
  ]
  return (
    <header className="cp-member-head" style={{ "--hub-hue": hueOf(member.name) } as CSSProperties}>
      <MemberCover url={card?.coverUrl ?? null} mine={mine} />
      <div className="cp-member-identity">
        <MemberAvatar name={member.name} url={card?.avatarUrl ?? null} />
        <div className="cp-member-words">
          <h1 className="cp-member-name">
            <span>{member.name}</span>
            {region && (
              <span className="cp-member-flag" title={region} role="img" aria-label={region}>
                <RegionMark code={member.region} size={22} />
              </span>
            )}
          </h1>
          {biography ? (
            <p className="cp-member-bio">{biography}</p>
          ) : (
            mine && (
              <p className="cp-member-bio" data-empty="">
                <Link to="/account">{text("Thêm lời giới thiệu", "Add an introduction")}</Link>
              </p>
            )
          )}
          <p className="cp-member-since">
            <StreamIcon name="calendar" size={14} />
            {text(`Hoạt động từ ${since}`, `Writing since ${since}`)}
          </p>
        </div>
        <div className="cp-member-actions">
          {!compact && <MemberMenu member={member} mine={mine} />}
          {mine ? (
            <Link to="/account" className="cp-member-edit">
              <StreamIcon name="edit" size={16} />
              {text("Sửa hồ sơ", "Edit profile")}
            </Link>
          ) : (
            <FollowMemberButton
              memberId={member.id}
              name={member.name}
              followed={member.followed === true}
              round={compact}
            />
          )}
        </div>
      </div>
      <dl className="cp-member-facts">
        {figures.map(([value, label, side]) => (
          <div key={label[1]}>
            <dt>{text(...label)}</dt>
            <dd>
              {side ? (
                <button type="button" aria-haspopup="dialog" onClick={() => setLists(side)}>
                  {value.toLocaleString(languageTag)}
                </button>
              ) : (
                value.toLocaleString(languageTag)
              )}
            </dd>
          </div>
        ))}
      </dl>
      <FollowsSheet member={member} side={lists} onClose={() => setLists(null)} />
    </header>
  )
}

/** The chosen skin art, or the member's colour while it loads, when it fails and when there is none. */
function MemberCover({ url, mine }: { url: string | null; mine: boolean }) {
  const { text } = useStreamLocale()
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <div className="cp-member-cover">
      {url && failed !== url && <img src={url} alt="" onError={() => setFailed(url)} />}
      {mine && (
        <Link to="/account#account-cover" className="cp-member-cover-change">
          <StreamIcon name="edit" size={14} />
          {url ? text("Đổi ảnh bìa", "Change cover") : text("Chọn ảnh bìa", "Choose a cover")}
        </Link>
      )}
    </div>
  )
}

/** The avatar of the card over the initials of the name, which show while it loads, when it fails or without one. */
function MemberAvatar({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span className="cp-member-mark" aria-hidden="true">
      {initials(name)}
      {url && failed !== url && <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(url)} />}
    </span>
  )
}

/** ⋯ beside Follow, or in the bar on a phone: copy the page's address, and on the reader's own page where to hide it. */
function MemberMenu({ member, mine, bare = false }: { member: CommunityMember; mine: boolean; bare?: boolean }) {
  const { text } = useStreamLocale()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = () => {
    const address = `${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/members/${member.id}`
    void navigator.clipboard
      ?.writeText(address)
      .then(() => setCopied(true))
      .catch(() => setCopied(false))
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={bare ? "hub-icon-button" : "hub-icon-button cp-member-more"}
          aria-label={copied ? text("Đã sao chép liên kết", "Link copied") : text("Thêm", "More")}
        >
          <StreamIcon name={copied ? "check" : "more"} size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="hub-popover hub-post-menu"
        drawerTitle={text("Tùy chọn trang thành viên", "Member page options")}
      >
        <DropdownMenuItem className="hub-menu-item" onSelect={copy}>
          <StreamIcon name="link" size={16} />
          {text("Sao chép liên kết trang", "Copy page link")}
        </DropdownMenuItem>
        {mine && (
          <DropdownMenuItem className="hub-menu-item" asChild>
            <Link to="/account?tab=settings">
              <StreamIcon name="eyeOff" size={16} />
              {text("Ẩn trang trong Cài đặt", "Hide it in Settings")}
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * "About" in the column beside the tabs on a computer: the whole introduction, the region by name, since when the
 * member writes and how many comments they left. A phone shows the introduction in the head and leaves this out.
 */
function MemberAbout({ member, card, mine }: { member: CommunityMember; card: ProfileCard | null; mine: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const region = regionName(member.region, languageTag)
  const biography = card?.biography.trim() ?? ""
  const since = new Intl.DateTimeFormat(languageTag, { month: "long", year: "numeric", timeZone }).format(
    new Date(member.activeSince),
  )
  return (
    <aside className="cp-member-about" aria-labelledby="member-about-title">
      <h2 id="member-about-title">{text("Giới thiệu", "About")}</h2>
      {biography ? (
        <p className="cp-member-about-bio">{biography}</p>
      ) : (
        <p className="cp-member-about-bio" data-empty="">
          {mine ? (
            <Link to="/account">{text("Thêm lời giới thiệu", "Add an introduction")}</Link>
          ) : (
            text("Chưa có lời giới thiệu.", "No introduction yet.")
          )}
        </p>
      )}
      <dl>
        {region && (
          <div>
            <dt>{text("Khu vực", "Region")}</dt>
            <dd>
              <RegionMark code={member.region} size={16} />
              {region}
            </dd>
          </div>
        )}
        <div>
          <dt>{text("Hoạt động từ", "Writing since")}</dt>
          <dd>{since}</dd>
        </div>
        <div>
          <dt>{text("Bình luận", "Comments")}</dt>
          <dd>{member.comments.toLocaleString(languageTag)}</dd>
        </div>
      </dl>
    </aside>
  )
}
