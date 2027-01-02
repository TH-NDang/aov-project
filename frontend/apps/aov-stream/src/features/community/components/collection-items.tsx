import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { CollectionItem, CollectionItemKindPath, MemberCollection } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PictureViewer } from "../../../components/picture-viewer"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { videoEmbed } from "../../../lib/post-media-model"
import { itemAfter } from "../model/collection-model"
import { CollectionPlayer } from "./collection-player"
import { CollectionSheet } from "./collection-sheet"
import { CollectionTile } from "./collection-tile"
import { useArrangeCollection, useCollectionItems } from "./use-collection"
import "./collection-items.css"

/** Opened over the page: a linked picture or video, by its id. */
type Opened = { kind: "IMAGE" | "VIDEO"; id: string }

const plays = (item: CollectionItem) =>
  !item.post && item.kind === "VIDEO" && !!item.url && videoEmbed(item.url)?.kind === "youtube"

/**
 * What a collection holds as one wall of tiles, the first one large. Linked pictures page through each other in the
 * viewer, linked videos play one after another. The owner moves a tile by carrying it, or from its menu, as on a phone.
 */
export function CollectionItems({ collection, kind }: { collection: MemberCollection; kind?: CollectionItemKindPath }) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const query = useCollectionItems(collection.id, kind)
  const { move, takeOut } = useArrangeCollection(collection.id)
  const [opened, setOpened] = useState<Opened | null>(null)
  const [noting, setNoting] = useState<CollectionItem | null>(null)
  const [carried, setCarried] = useState<{ from: number; over: number } | null>(null)
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  const pictures = items.filter((item) => !item.post && item.kind === "IMAGE" && item.url)
  const videos = items.filter(plays)
  const moveTo = (from: number, to: number) => {
    const before = itemAfter(items, from, to, query.hasNextPage)
    return before === undefined ? undefined : () => move.mutate({ item: items[from]!.id, before })
  }
  const failed = move.error ?? takeOut.error
  if (query.isPending)
    return (
      <div className="cl-wall" role="status" aria-label={text("Đang tải", "Loading")}>
        {[0, 1, 2].map((place) => (
          <div key={place} className="hub-skeleton cl-wall-skeleton" />
        ))}
      </div>
    )
  if (query.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h2>{text("Chưa tải được bộ sưu tập", "The collection could not be loaded")}</h2>
        <button className="cp-button" onClick={() => void query.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  return (
    <>
      {failed && (
        <p className="cp-error" role="alert">
          {failed.message}
        </p>
      )}
      <ul className="cl-wall" data-count={items.length < 4 ? items.length : undefined}>
        {items.map((item, index) => (
          <CollectionTile
            key={item.id}
            item={item}
            onOpen={() => setOpened({ kind: item.kind === "VIDEO" ? "VIDEO" : "IMAGE", id: item.id })}
            tools={
              collection.own
                ? {
                    first: index > 1 ? moveTo(index, 0) : undefined,
                    earlier: moveTo(index, index - 1),
                    later: moveTo(index, index + 1),
                    describe: item.post ? undefined : () => setNoting(item),
                    takeOut: () => takeOut.mutate(item.id),
                  }
                : undefined
            }
            drag={
              collection.own && wide
                ? {
                    state:
                      carried?.from === index ? "carried" : carried && carried.over === index ? "under" : undefined,
                    start: () => setCarried({ from: index, over: index }),
                    over: () => setCarried((now) => now && (now.over === index ? now : { ...now, over: index })),
                    drop: () => {
                      if (carried) moveTo(carried.from, index)?.()
                      setCarried(null)
                    },
                    end: () => setCarried(null),
                  }
                : undefined
            }
          />
        ))}
      </ul>
      <InfiniteScroll
        query={query}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
      {opened?.kind === "IMAGE" && (
        <PictureViewer
          urls={pictures.map((item) => item.url!)}
          captions={pictures.map((item) => item.caption)}
          alt={collection.title}
          at={Math.max(
            0,
            pictures.findIndex((item) => item.id === opened.id),
          )}
          onClose={() => setOpened(null)}
        />
      )}
      {opened?.kind === "VIDEO" && (
        <CollectionPlayer
          videos={videos}
          at={videos.findIndex((item) => item.id === opened.id)}
          onGo={(at) => setOpened({ kind: "VIDEO", id: videos[at]!.id })}
          onClose={() => setOpened(null)}
        />
      )}
      <NoteSheet collectionId={collection.id} item={noting} onClose={() => setNoting(null)} />
    </>
  )
}

/** The line under a linked video or picture, changed in a panel; an empty one takes it away. */
function NoteSheet({
  collectionId,
  item,
  onClose,
}: {
  collectionId: string
  item: CollectionItem | null
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: (caption: string) =>
      communityApi.describeCollectionItem(collectionId, item!.id, caption.trim() || null),
    onSuccess: async () => {
      onClose()
      await refreshCollections(client)
    },
  })
  return (
    <CollectionSheet open={!!item} onClose={onClose} title={text("Ghi chú", "Note")}>
      <form
        className="cl-form"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(String(new FormData(event.currentTarget).get("caption") ?? ""))
        }}
      >
        <label>
          <span className="sr-only">{text("Ghi chú", "Note")}</span>
          <input
            key={item?.id}
            autoFocus
            name="caption"
            maxLength={200}
            defaultValue={item?.caption ?? ""}
            placeholder={text("Vài chữ về mục này", "A few words about it")}
          />
        </label>
        {save.isError && (
          <p className="cp-error" role="alert">
            {save.error.message}
          </p>
        )}
        <button className="cp-button cp-primary" disabled={save.isPending}>
          {text("Lưu", "Save")}
        </button>
      </form>
    </CollectionSheet>
  )
}
