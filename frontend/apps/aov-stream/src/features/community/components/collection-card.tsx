import { useState } from "react"
import { Link } from "react-router"
import type { CollectionCoverTile, CollectionItemKindPath, MemberCollection } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { videoThumbnail } from "../../../lib/post-media-model"
import { COLLECTION_KINDS } from "../model/collection-model"
import "./collection-card.css"

export const kindName: Record<CollectionItemKindPath, readonly [string, string]> = {
  posts: ["Bài viết", "Posts"],
  videos: ["Video", "Videos"],
  images: ["Ảnh", "Pictures"],
}
/** A number of them: one, then more. */
const counted: Record<CollectionItemKindPath, readonly [vi: string, one: string, more: string]> = {
  posts: ["bài", "post", "posts"],
  videos: ["video", "video", "videos"],
  images: ["ảnh", "picture", "pictures"],
}

/** How many posts, videos and pictures a collection has; a kind it has none of is left out. */
export function CollectionCounts({ counts }: Pick<MemberCollection, "counts">) {
  const { text, languageTag } = useStreamLocale()
  return (
    <MetaFacts
      className="cl-counts"
      facts={COLLECTION_KINDS.map(
        (kind) =>
          counts[kind] > 0 && {
            key: kind,
            value: `${counts[kind].toLocaleString(languageTag)} ${text(counted[kind][0], counted[kind][counts[kind] === 1 ? 1 : 2])}`,
          },
      )}
    />
  )
}

/** Says that only its owner sees a collection: by choice, or because it was taken down. Nothing for a public one. */
export function CollectionSeen({ status }: Pick<MemberCollection, "status">) {
  const { text } = useStreamLocale()
  if (status === "PUBLIC") return null
  return (
    <span className="cl-seen" data-status={status}>
      <StreamIcon name={status === "PRIVATE" ? "lock" : "eyeOff"} size={12} />
      {status === "PRIVATE" ? text("Chỉ mình tôi", "Only me") : text("Đã bị gỡ", "Taken down")}
    </span>
  )
}

/**
 * A collection as an album lying on others: its first four items make the cover, two sheets show from under it, and its
 * name and what it holds stand below.
 */
export function CollectionCard({ collection }: { collection: MemberCollection }) {
  const { text } = useStreamLocale()
  const { id, title, cover, counts, status } = collection
  const empty = !cover.length
  return (
    <Link to={`/collections/${id}`} className="cl-card">
      <span className="cl-album" data-empty={empty || undefined}>
        <CollectionCover tiles={cover} />
        <CollectionSeen status={status} />
      </span>
      <span className="cl-card-title">{title}</span>
      {empty ? (
        <span className="cl-card-empty">{text("Chưa có gì", "Nothing yet")}</span>
      ) : (
        <CollectionCounts counts={counts} />
      )}
    </Link>
  )
}

/** Up to four items beside each other, the first the largest. */
function CollectionCover({ tiles }: { tiles: CollectionCoverTile[] }) {
  return (
    <span className="cl-cover" data-count={tiles.length || undefined} aria-hidden="true">
      {tiles.map((tile, index) => (
        <CoverTile key={index} tile={tile} />
      ))}
      {!tiles.length && <StreamIcon name="layers" size={32} />}
    </span>
  )
}

function CoverTile({ tile }: { tile: CollectionCoverTile }) {
  const [failed, setFailed] = useState(false)
  const picture = tile.imageUrl ?? videoThumbnail(tile.videoUrl)
  const video = tile.kind === "VIDEO"
  if (picture && !failed)
    return (
      <span className="cl-cover-tile">
        <img src={picture} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </span>
    )
  return (
    <span className="cl-cover-tile" data-words="">
      {tile.words && !video ? (
        <span className="cl-cover-words">{tile.words}</span>
      ) : (
        <StreamIcon name={video ? "play" : tile.kind === "IMAGE" ? "image" : "edit"} size={22} />
      )}
    </span>
  )
}
