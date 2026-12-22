import { useState } from "react"
import { Link } from "react-router"
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CommunityMember, CommunityProfile, MemberCard } from "@aov/community-contracts"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useSignedInAction } from "../../../components/community-signin"
import { regionKey, regionName } from "../../../components/community-ui"
import { PageMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, refreshPostLists } from "../../../lib/community-keys"
import { useFollowedIds, useFollowPage } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { AuthorMark } from "./post-comments"
import { Tip } from "../../../components/stream-tip"
import "./member-follows.css"

/** Follows a member or stops, then reads again the counts and lists that name them. */
export function useFollowMember() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, following }: { memberId: string; following: boolean }) =>
      communityApi.followMember(memberId, following),
    onSuccess: async () => {
      await Promise.all(
        [communityKeys.communityMemberAll, communityKeys.memberFollowAll].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      )
      await refreshPostLists(client)
    },
  })
}

/**
 * "Follow" or "Following" for one member; a guest is asked to sign in first. `plus` draws it as a small flat mark, a
 * plus or a tick, as the head of a member page does on a phone.
 */
export function FollowMemberButton({
  memberId,
  name,
  followed,
  compact = false,
  plus = false,
}: {
  memberId: string
  name: string
  followed: boolean
  compact?: boolean
  plus?: boolean
}) {
  const { text } = useStreamLocale()
  const signedIn = useSignedInAction()
  const follow = useFollowMember()
  return (
    <Tip label={plus ? (followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")) : undefined}>
      <button
        type="button"
        className="cp-follow-button"
        data-compact={compact || undefined}
        data-plus={plus || undefined}
        aria-pressed={followed}
        aria-label={
          plus
            ? followed
              ? text(`Đang theo dõi ${name}. Bấm để bỏ theo dõi`, `Following ${name}. Press to unfollow`)
              : text(`Theo dõi ${name}`, `Follow ${name}`)
            : undefined
        }
        disabled={follow.isPending}
        onClick={() =>
          signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () =>
            follow.mutate({ memberId, following: !followed }),
          )
        }
      >
        {plus ? (
          <StreamIcon name={followed ? "check" : "plus"} size={18} />
        ) : followed ? (
          <>
            <StreamIcon name="check" size={16} />
            {text("Đang theo dõi", "Following")}
          </>
        ) : (
          <>
            <StreamIcon name="plus" size={16} />
            {text("Theo dõi", "Follow")}
          </>
        )}
      </button>
    </Tip>
  )
}

export type FollowSide = "followers" | "following"

/**
 * Who follows a member, or whom they follow, in a sheet (a panel on a computer). Whom they follow is split between
 * members and pages. Each row opens that member or page and has its own follow button, except the reader's own row.
 */
export function FollowsSheet({
  member,
  side,
  onClose,
}: {
  member: CommunityMember
  side: FollowSide | null
  onClose: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const [kind, setKind] = useState<"members" | "pages">("members")
  const count = side === "followers" ? member.followers : member.following
  return (
    <Dialog open={side !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="cp-follows-sheet" showCloseButton={false} aria-describedby={undefined}>
        <div className="cp-follows-head">
          <DialogTitle className="cp-follows-title">
            {side === "followers" ? text("Người theo dõi", "Followers") : text("Đang theo dõi", "Following")}
            {!!count && <span>{count.toLocaleString(languageTag)}</span>}
          </DialogTitle>
          <DialogClose asChild>
            <button type="button" className="hub-icon-button cp-follows-close" aria-label={text("Đóng", "Close")}>
              <StreamIcon name="close" size={18} />
            </button>
          </DialogClose>
        </div>
        {side === "following" && (
          <div className="hub-pills cp-follows-kinds" role="group" aria-label={text("Loại", "Kind")}>
            <button type="button" aria-pressed={kind === "members"} onClick={() => setKind("members")}>
              {text("Thành viên", "Members")}
            </button>
            <button type="button" aria-pressed={kind === "pages"} onClick={() => setKind("pages")}>
              {text("Trang", "Pages")}
            </button>
          </div>
        )}
        <div className="cp-follows-body">
          {side === "followers" ? (
            <MemberRows memberId={member.id} kind="followers" onOpen={onClose} />
          ) : side === "following" && kind === "members" ? (
            <MemberRows memberId={member.id} kind="following/members" onOpen={onClose} />
          ) : side === "following" ? (
            <PageRows memberId={member.id} onOpen={onClose} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MemberRows({
  memberId,
  kind,
  onOpen,
}: {
  memberId: string
  kind: "followers" | "following/members"
  onOpen: () => void
}) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: signedIn,
    staleTime: 60_000,
  })
  const rows = useInfiniteQuery({
    queryKey: communityKeys.memberFollows(memberId, kind, signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberFollows(memberId, kind, pageParam, signedIn),
    getNextPageParam: nextPageOf,
  })
  const items = rows.data?.pages.flatMap((page) => page.items) ?? []
  if (rows.isPending) return <div className="hub-skeleton cp-follows-skeleton" role="status" />
  if (!items.length)
    return <p className="cp-follows-empty">{text("Chưa có ai trong danh sách.", "Nobody here yet.")}</p>
  return (
    <ul className="cp-follows-list">
      {items.map((row) => (
        <MemberRow key={row.id} row={row} self={own.data?.id ?? null} onOpen={onOpen} />
      ))}
      <InfiniteScroll query={rows} label={text("Đang tải thêm", "Loading more")} />
    </ul>
  )
}

/** One member in a list of follows; the reader's own row (`self`) has no follow button. */
function MemberRow({ row, self, onOpen }: { row: MemberCard; self: string | null; onOpen: () => void }) {
  const { languageTag } = useStreamLocale()
  const region = regionName(row.region, languageTag)
  return (
    <li className="cp-follows-row">
      <Link to={`/members/${row.id}`} className="cp-follows-who" onClick={onOpen}>
        <AuthorMark name={row.name} profileKey={row.profileKey} small />
        <span className="cp-follows-name">{row.name}</span>
        {region && (
          <Tip label={region}>
            <span className="cp-follows-flag" role="img" aria-label={region}>
              <RegionMark code={row.region} size={16} />
            </span>
          </Tip>
        )}
      </Link>
      {row.id !== self && (
        <FollowMemberButton memberId={row.id} name={row.name} followed={row.followed === true} compact />
      )}
    </li>
  )
}

function PageRows({ memberId, onOpen }: { memberId: string; onOpen: () => void }) {
  const { text } = useStreamLocale()
  const rows = useInfiniteQuery({
    queryKey: communityKeys.memberFollows(memberId, "following/pages", 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberFollowedPages(memberId, pageParam),
    getNextPageParam: nextPageOf,
  })
  const items = rows.data?.pages.flatMap((page) => page.items) ?? []
  if (rows.isPending) return <div className="hub-skeleton cp-follows-skeleton" role="status" />
  if (!items.length)
    return <p className="cp-follows-empty">{text("Chưa theo dõi trang nào.", "No pages followed yet.")}</p>
  return (
    <ul className="cp-follows-list">
      {items.map((page) => (
        <PageRow key={page.id} page={page} onOpen={onOpen} />
      ))}
      <InfiniteScroll query={rows} label={text("Đang tải thêm", "Loading more")} />
    </ul>
  )
}

function PageRow({ page, onOpen }: { page: CommunityProfile; onOpen: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useSignedInAction()
  const followedIds = useFollowedIds()
  const follow = useFollowPage()
  const name = page.content?.name || page.code
  const followed = !!followedIds?.has(page.id)
  const region = regionName(page.content?.country, languageTag)
  return (
    <li className="cp-follows-row">
      <Link to={`/pages/${page.code}`} className="cp-follows-who" onClick={onOpen}>
        <PageMark kind={page.kind} code={page.code} name={name} url={page.content?.avatarUrl} size={32} />
        <span className="cp-follows-name">{name}</span>
        {region && (
          <Tip label={region}>
            <span className="cp-follows-flag" role="img" aria-label={region}>
              <RegionMark code={regionKey(page.content?.country)} size={16} />
            </span>
          </Tip>
        )}
      </Link>
      <button
        type="button"
        className="cp-follow-button"
        data-compact=""
        aria-pressed={followed}
        disabled={follow.isPending}
        onClick={() =>
          signedIn(text(`Đăng nhập để theo dõi ${name}.`, `Sign in to follow ${name}.`), () =>
            follow.mutate({ pageId: page.id, following: !followed }),
          )
        }
      >
        <StreamIcon name={followed ? "check" : "plus"} size={16} />
        {followed ? text("Đang theo dõi", "Following") : text("Theo dõi", "Follow")}
      </button>
    </li>
  )
}
