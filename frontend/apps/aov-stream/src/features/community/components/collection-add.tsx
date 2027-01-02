import { useState } from "react"
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CommunityPost, MemberCollection } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { TimeAgo } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, refreshCollections } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { pinnedSummary } from "../model/post-form"
import { CollectionLinks, LinkViewSwitch, type LinkView } from "./collection-links"
import { CollectionSheet } from "./collection-sheet"
import { CollectionTick } from "./collection-tick"
import "./collection-add.css"

/** The ways to fill a collection: links of videos and pictures, or the posts the member already wrote. */
export function CollectionAddSheet({
  collection,
  open,
  onClose,
}: {
  collection: MemberCollection
  open: boolean
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const [from, setFrom] = useState<"links" | "posts">("links")
  const [view, setView] = useState<LinkView>("fields")
  return (
    <CollectionSheet
      open={open}
      onClose={onClose}
      title={text(`Thêm vào “${collection.title}”`, `Add to “${collection.title}”`)}
      tools={from === "links" && <LinkViewSwitch view={view} onView={setView} />}
    >
      <div className="hub-pills cl-add-from" role="group" aria-label={text("Thêm từ đâu", "Where from")}>
        <button type="button" aria-pressed={from === "links"} onClick={() => setFrom("links")}>
          <StreamIcon name="link" size={16} />
          {text("Link video, ảnh", "Video or picture links")}
        </button>
        <button type="button" aria-pressed={from === "posts"} onClick={() => setFrom("posts")}>
          <StreamIcon name="edit" size={16} />
          {text("Bài của tôi", "My posts")}
        </button>
      </div>
      {from === "links" ? (
        <CollectionLinks view={view} collectionId={collection.id} onDone={onClose} />
      ) : (
        <OwnPosts collection={collection} />
      )}
    </CollectionSheet>
  )
}

/** The member's own posts, each put in or taken out with one press. */
function OwnPosts({ collection }: { collection: MemberCollection }) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const { revision } = useCommunitySession()
  const posts = useInfiniteQuery({
    queryKey: communityKeys.memberPosts(collection.owner.id, revision),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberPosts(collection.owner.id, pageParam, true),
    getNextPageParam: nextPageOf,
  })
  const held = useQuery({
    queryKey: communityKeys.collectionHeld(collection.id, revision),
    queryFn: () => communityApi.collectionPostIds(collection.id),
  })
  const change = useMutation({
    mutationFn: ({ postId, put }: { postId: string; put: boolean }): Promise<unknown> =>
      put
        ? communityApi.addToCollection(collection.id, { postId })
        : communityApi.removePostFromCollection(collection.id, postId),
    onSuccess: () => refreshCollections(client),
  })
  const items = posts.data?.pages.flatMap((page) => page.items) ?? []
  if (posts.isPending || held.isPending)
    return <div className="hub-skeleton cl-add-skeleton" role="status" aria-label={text("Đang tải", "Loading")} />
  const failed = posts.error ?? held.error ?? change.error
  return (
    <>
      {failed && (
        <p className="cp-error" role="alert">
          {failed.message}
        </p>
      )}
      {!items.length && !posts.isError && (
        <p className="cl-add-empty">{text("Bạn chưa đăng bài nào.", "You have not posted yet.")}</p>
      )}
      <ul className="cl-add-posts">
        {items.map(({ post }) => {
          const inside = held.data?.includes(post.id) ?? false
          const busy = change.isPending && change.variables.postId === post.id
          return (
            <li key={post.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={inside}
                disabled={busy}
                onClick={() => change.mutate({ postId: post.id, put: !inside })}
              >
                <PostLine post={post} />
                <CollectionTick on={inside} />
              </button>
            </li>
          )
        })}
      </ul>
      <InfiniteScroll query={posts} label={text("Đang tải thêm bài viết", "Loading more posts")} />
    </>
  )
}

function PostLine({ post }: { post: CommunityPost }) {
  const { text } = useStreamLocale()
  const { picture, headline } = pinnedSummary(post)
  return (
    <>
      <span className="cl-add-picture">
        {picture ? <img src={picture} alt="" loading="lazy" /> : <StreamIcon name="edit" size={18} />}
      </span>
      <span className="cl-add-words">
        <strong>{headline || text("Bài không có chữ", "A post without words")}</strong>
        <span>{post.status === "DRAFT" ? text("Bản nháp", "Draft") : <TimeAgo value={post.createdAt} />}</span>
      </span>
    </>
  )
}
