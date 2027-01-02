import { useState } from "react"
import { useNavigate } from "react-router"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { CollectionCard } from "./collection-card"
import { CollectionFormSheet } from "./collection-form"
import "./member-collections.css"

/** The reader's own collections among the screens of their account, where a hidden page or none does not matter. */
export function AccountCollections() {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: session.status === "authenticated",
  })
  return (
    <section className="cp-section" aria-labelledby="account-collections">
      <div className="tn-heading" data-flush="">
        <h2 id="account-collections">{text("Bộ sưu tập", "Collections")}</h2>
      </div>
      {own.isError ? (
        <p className="cp-error">{own.error.message}</p>
      ) : own.data ? (
        <MemberCollections member={{ id: own.data.id, name: session.name ?? "" }} mine />
      ) : (
        <div className="hub-skeleton-rows" role="status" aria-label={text("Đang tải", "Loading")} />
      )}
    </section>
  )
}

/**
 * What a member gathered (ADR-107): one album per collection, the one changed last first. On their own page the first
 * place starts a new one, which opens with the way to fill it.
 */
export function MemberCollections({
  member,
  mine,
}: {
  /** Without an id for somebody who has no member page yet; their first collection gives them one. */
  member: { id: string | null; name: string }
  mine: boolean
}) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const [starting, setStarting] = useState(false)
  const collections = useInfiniteQuery({
    queryKey: communityKeys.memberCollections(member.id ?? "", signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberCollections(member.id!, pageParam, signedIn),
    getNextPageParam: nextPageOf,
    enabled: !!member.id,
  })
  const items = collections.data?.pages.flatMap((page) => page.items) ?? []
  return (
    <section className="cp-member-list" aria-label={text("Bộ sưu tập", "Collections")}>
      {collections.isLoading ? (
        <div className="cl-shelf" role="status" aria-label={text("Đang tải", "Loading")}>
          <div className="hub-skeleton cl-shelf-skeleton" />
          <div className="hub-skeleton cl-shelf-skeleton" />
        </div>
      ) : collections.isLoadingError ? (
        <div className="hub-state" role="alert">
          <h3>{text("Chưa tải được bộ sưu tập", "The collections could not be loaded")}</h3>
          <button className="cp-button" onClick={() => void collections.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : mine || items.length ? (
        <ul className="cl-shelf">
          {mine && (
            <li>
              <button type="button" className="cl-start" onClick={() => setStarting(true)}>
                <span className="cl-start-mark">
                  <StreamIcon name="plus" size={24} />
                </span>
                <strong>{text("Tạo bộ sưu tập", "New collection")}</strong>
                <span>{text("Gom bài, video và ảnh vào một chỗ", "Posts, videos and pictures in one place")}</span>
              </button>
            </li>
          )}
          {items.map((collection) => (
            <li key={collection.id}>
              <CollectionCard collection={collection} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="hub-state">
          <p>{text(`${member.name} chưa có bộ sưu tập nào.`, `${member.name} has no collections yet.`)}</p>
        </div>
      )}
      <InfiniteScroll
        query={collections}
        label={text("Đang tải thêm bộ sưu tập", "Loading more collections")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
      <CollectionFormSheet
        open={starting}
        onClose={() => setStarting(false)}
        onSaved={({ id }) => void navigate(`/collections/${id}`, { state: { adding: true } })}
      />
    </section>
  )
}
