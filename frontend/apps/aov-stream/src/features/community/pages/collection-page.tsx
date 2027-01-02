import { useState } from "react"
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { MemberCollection } from "@aov/community-contracts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useSignedInAction } from "../../../components/community-signin"
import { TimeAgo } from "../../../components/community-ui"
import { PageBar, useBarName } from "../../../components/page-bar"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShareButton, streamLink } from "../../../components/stream-share-button"
import { StreamShell } from "../../../components/stream-shell"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { videoThumbnail } from "../../../lib/post-media-model"
import { pageSummary, STREAM_SITE_NAME } from "../../../lib/stream-head"
import { CollectionAddSheet } from "../components/collection-add"
import { CollectionCounts, CollectionSeen, kindName } from "../components/collection-card"
import { CollectionFormSheet } from "../components/collection-form"
import { CollectionItems } from "../components/collection-items"
import { CollectionSheet } from "../components/collection-sheet"
import { AuthorMark } from "../components/post-comments"
import { ReportForm } from "../components/post-forms"
import { goneCollection, useCollection } from "../components/use-collection"
import { COLLECTION_KINDS, collectionTotal } from "../model/collection-model"
import "../components/community.css"
import "./collection-page.css"

/**
 * One collection of a member (ADR-107): what it is called and whose it is, then its wall of posts, videos and pictures,
 * of every kind or one (`?kind=`). Its owner fills it, changes it and deletes it here; others can report it. Search
 * engines are asked not to index it, as with the member's own page.
 */
export function CollectionPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const collection = useCollection(id)
  const { data } = collection
  const compact = usePageLayout() === "compact"
  const title = text("Bộ sưu tập", "Collection")
  return (
    <StreamShell
      bar={
        <PageBar
          title={title}
          name={data?.title}
          menu={data && <CollectionMenu collection={data} bare />}
          up={data ? `/members/${data.owner.id}?tab=collections` : "/"}
        />
      }
    >
      <StreamHead title={`${data?.title ?? title} — ${STREAM_SITE_NAME}`} noindex />
      <div className="cp-container">
        <div className="cl-page">
          {collection.isPending ? (
            <div className="hub-skeleton cl-page-skeleton" role="status" aria-label={text("Đang tải", "Loading")} />
          ) : collection.isError ? (
            <section className="hub-state" role="alert">
              {goneCollection(collection.error) ? (
                <>
                  <h1>{text("Không xem được bộ sưu tập này", "This collection is not available")}</h1>
                  <p>
                    {text("Nó không có hoặc chỉ chủ của nó xem được.", "It is gone, or only its owner can see it.")}
                  </p>
                </>
              ) : (
                <>
                  <h1>{text("Chưa tải được bộ sưu tập", "The collection could not be loaded")}</h1>
                  <button className="cp-button" onClick={() => void collection.refetch()}>
                    {text("Thử lại", "Retry")}
                  </button>
                </>
              )}
            </section>
          ) : (
            <CollectionBody key={id} collection={collection.data} compact={compact} />
          )}
        </div>
      </div>
    </StreamShell>
  )
}

function CollectionBody({ collection, compact }: { collection: MemberCollection; compact: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const [params, setParams] = useSearchParams()
  // A collection just started opens with the way to fill it.
  const { state } = useLocation() as { state: { adding?: boolean } | null }
  const [adding, setAdding] = useState(collection.own && !!state?.adding)
  const barName = useBarName()
  const { title, description, owner, counts, own } = collection
  const total = collectionTotal(collection)
  const kinds = COLLECTION_KINDS.filter((kind) => counts[kind] > 0)
  const kind = kinds.length > 1 ? kinds.find((value) => value === params.get("kind")) : undefined
  return (
    <>
      <header className="cl-head">
        <div className="cl-head-words">
          <Link to={`/members/${owner.id}?tab=collections`} className="cl-owner">
            <AuthorMark name={owner.name} profileKey={owner.profileKey} small />
            {owner.name}
          </Link>
          <h1 ref={barName}>{title}</h1>
          {description && <p className="cl-head-about">{description}</p>}
          <div className="cl-head-facts">
            <CollectionSeen status={collection.status} />
            {kinds.length === 1 && <CollectionCounts counts={counts} />}
            <span>
              {text("Cập nhật", "Updated")} <TimeAgo value={collection.updatedAt} />
            </span>
          </div>
        </div>
        <div className="cl-head-actions" data-beside={!own || total === 0 || undefined}>
          {own && total > 0 && (
            <button type="button" className="cp-button cp-primary cl-head-add" onClick={() => setAdding(true)}>
              <StreamIcon name="plus" size={16} />
              {text("Thêm", "Add")}
            </button>
          )}
          {collection.status === "PUBLIC" && <StreamShareButton link={() => shared(collection)} />}
          {!compact && <CollectionMenu collection={collection} />}
        </div>
      </header>
      {kinds.length > 1 && (
        <div className="hub-pills" role="group" aria-label={text("Loại", "Kind")}>
          <button type="button" aria-pressed={!kind} onClick={() => setParams({}, { replace: true })}>
            {text("Tất cả", "All")}
          </button>
          {kinds.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={kind === value}
              onClick={() => setParams({ kind: value }, { replace: true })}
            >
              {text(...kindName[value])}
              <small>{counts[value].toLocaleString(languageTag)}</small>
            </button>
          ))}
        </div>
      )}
      {total > 0 ? (
        <CollectionItems collection={collection} kind={kind} />
      ) : (
        <section className="hub-state">
          <h2>{text("Chưa có gì trong này", "Nothing in here yet")}</h2>
          {own && (
            <>
              <p>
                {text(
                  "Dán link video, link ảnh, hoặc chọn bài bạn đã đăng.",
                  "Paste links of videos and pictures, or choose posts of yours.",
                )}
              </p>
              <button type="button" className="cp-button cp-primary" onClick={() => setAdding(true)}>
                <StreamIcon name="plus" size={16} />
                {text("Thêm", "Add")}
              </button>
            </>
          )}
        </section>
      )}
      {own && <CollectionAddSheet collection={collection} open={adding} onClose={() => setAdding(false)} />}
    </>
  )
}

/** A collection as its share panel shows it: its name, what it says, and the first picture of its cover. */
function shared({ id, title, description, owner, cover }: MemberCollection) {
  return {
    url: streamLink(`/collections/${id}`),
    title: `${title} — ${STREAM_SITE_NAME}`,
    description: pageSummary(description || owner.name),
    image: cover.map((tile) => tile.imageUrl ?? videoThumbnail(tile.videoUrl)).find((url) => !!url) ?? undefined,
    site: STREAM_SITE_NAME,
  }
}

/** ⋯: for the owner, changing and deleting the collection; for others, reporting it. */
function CollectionMenu({ collection, bare = false }: { collection: MemberCollection; bare?: boolean }) {
  const { text } = useStreamLocale()
  const signedIn = useSignedInAction()
  const [open, setOpen] = useState<"edit" | "delete" | "report" | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="hub-icon-button"
            data-bare={bare || undefined}
            aria-label={text("Tùy chọn bộ sưu tập", "Collection options")}
          >
            <StreamIcon name="more" size={18} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="hub-popover hub-post-menu"
          drawerTitle={text("Tùy chọn bộ sưu tập", "Collection options")}
        >
          {collection.own ? (
            <>
              <DropdownMenuItem className="hub-menu-item" onSelect={() => setOpen("edit")}>
                <StreamIcon name="edit" size={16} />
                {text("Sửa tên, mô tả, ai xem được", "Edit name, description, who sees it")}
              </DropdownMenuItem>
              <DropdownMenuItem className="hub-menu-item" variant="destructive" onSelect={() => setOpen("delete")}>
                <StreamIcon name="close" size={16} />
                {text("Xóa bộ sưu tập", "Delete collection")}
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem
              className="hub-menu-item"
              onSelect={() =>
                signedIn(text("Đăng nhập để báo cáo bộ sưu tập này.", "Sign in to report this collection."), () =>
                  setOpen("report"),
                )
              }
            >
              <StreamIcon name="flag" size={16} />
              {text("Báo cáo bộ sưu tập", "Report collection")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {collection.own && <CollectionFormSheet collection={collection} open={open === "edit"} onClose={close} />}
      {collection.own && <DeleteSheet collection={collection} open={open === "delete"} onClose={close} />}
      <CollectionSheet open={open === "report"} onClose={close} title={text("Báo cáo bộ sưu tập", "Report collection")}>
        <ReportForm
          legend={text("Lý do", "Reason")}
          send={(reason) => communityApi.reportCollection(collection.id, reason)}
          onClose={close}
        />
      </CollectionSheet>
    </>
  )
}

/** Asks once more before a collection goes, then leads back to its owner's others. */
function DeleteSheet({
  collection,
  open,
  onClose,
}: {
  collection: MemberCollection
  open: boolean
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: () => communityApi.deleteCollection(collection.id),
    onSuccess: async () => {
      await navigate(`/members/${collection.owner.id}?tab=collections`, { replace: true })
      await refreshCollections(client)
    },
  })
  return (
    <CollectionSheet open={open} onClose={onClose} title={text("Xóa bộ sưu tập", "Delete collection")}>
      <div className="cl-form">
        <p className="cl-delete-words">
          {text(
            `Xóa “${collection.title}”? Bài viết của bạn vẫn còn, chỉ link video và ảnh trong đây mất đi.`,
            `Delete “${collection.title}”? Your posts stay; only the video and picture links in it go.`,
          )}
        </p>
        {remove.isError && (
          <p className="cp-error" role="alert">
            {remove.error.message}
          </p>
        )}
        <div className="cp-actions">
          <button className="cp-button cp-danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {text("Xóa", "Delete")}
          </button>
          <button className="cp-button cp-quiet" onClick={onClose}>
            {text("Hủy", "Cancel")}
          </button>
        </div>
      </div>
    </CollectionSheet>
  )
}
