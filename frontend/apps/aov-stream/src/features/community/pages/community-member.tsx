import { useState, type CSSProperties } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CommunityMember } from "@aov/community-contracts"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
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
import { initials } from "../../../lib/profile-model"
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
 * A community member's page (spec 04, member pages): who they are as their writing names them and how much of it there
 * is, then three tabs: their posts, their comments, and the posts they reacted to. The tab is in the address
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
  return (
    <StreamShell>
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
            <>
              <MemberHead member={member.data} />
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
            </>
          )}
        </div>
      </div>
    </StreamShell>
  )
}

/**
 * The member's band in their own colour, the large mark over its lower edge with the follow button across from it, the
 * name with the flag of their region, since when they write, and four figures in a row: posts, whom they follow, who
 * follows them and the reactions their writing received. The two follow figures open their lists. Their own page has
 * no follow button; it says it is theirs and points to where it can be hidden.
 */
function MemberHead({ member }: { member: CommunityMember }) {
  const [lists, setLists] = useState<FollowSide | null>(null)
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const session = useCommunitySession()
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: session.status === "authenticated",
    staleTime: 60_000,
  })
  const since = new Intl.DateTimeFormat(languageTag, { month: "numeric", year: "numeric", timeZone }).format(
    new Date(member.activeSince),
  )
  const region = regionName(member.region, languageTag)
  const mine = own.data?.id === member.id
  const figures: [number, readonly [string, string], FollowSide | null][] = [
    [member.posts, ["Bài viết", "Posts"], null],
    [member.following ?? 0, ["Đang theo dõi", "Following"], "following"],
    [member.followers ?? 0, ["Người theo dõi", "Followers"], "followers"],
    [member.likesReceived ?? 0, ["Được thích", "Reactions"], null],
  ]
  return (
    <header className="cp-member-head" style={{ "--hub-hue": hueOf(member.name) } as CSSProperties}>
      <div className="cp-member-band" aria-hidden="true" />
      <div className="cp-member-top">
        <span className="cp-member-mark" aria-hidden="true">
          {initials(member.name)}
        </span>
        {!mine && <FollowMemberButton memberId={member.id} name={member.name} followed={member.followed === true} />}
      </div>
      <h1 className="cp-member-name">
        {member.name}
        {region && (
          <span className="cp-member-flag" title={region} role="img" aria-label={region}>
            <RegionMark code={member.region} size={22} />
          </span>
        )}
      </h1>
      <p className="cp-member-since">{text(`Hoạt động từ ${since}`, `Writing since ${since}`)}</p>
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
      {mine && (
        <p className="cp-member-own">
          <StreamIcon name="user" size={15} />
          {text("Đây là trang của bạn.", "This is your page.")}{" "}
          <Link to="/account?tab=settings">{text("Ẩn trang trong Cài đặt", "Hide it in Settings")}</Link>
        </p>
      )}
    </header>
  )
}
