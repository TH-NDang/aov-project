import { useState, type DragEvent } from "react"
import { Link } from "react-router"
import type { CollectionItem } from "@aov/community-contracts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { videoEmbed } from "../../../lib/post-media-model"
import { itemTile } from "../model/collection-model"
import "./collection-tile.css"

/** Words up to this many characters are drawn large where they stand alone. */
const SHORT_WORDS = 80

/** What the owner does with an item; a move that leads nowhere is missing. */
export type TileTools = {
  first?: () => void
  earlier?: () => void
  later?: () => void
  describe?: () => void
  takeOut: () => void
}
/** Carrying a tile to another place with the pointer. */
export type TileDrag = {
  /** The tile is the one carried, or the one it would land on. */
  state?: "carried" | "under"
  start: () => void
  over: () => void
  drop: () => void
  end: () => void
}

/**
 * An item of a collection: its picture with its words over the foot, or the words alone on a plate. A post opens its own
 * page; a linked picture or video opens over the page (`onOpen`), and a video of another platform opens there.
 */
export function CollectionTile({
  item,
  onOpen,
  tools,
  drag,
}: {
  item: CollectionItem
  onOpen: () => void
  tools?: TileTools
  drag?: TileDrag
}) {
  const { text } = useStreamLocale()
  const [failed, setFailed] = useState(false)
  const tile = itemTile(item)
  const picture = failed ? null : tile.picture
  const post = item.post?.post
  const embed = !post && item.kind === "VIDEO" && item.url ? videoEmbed(item.url) : null
  const kind = post
    ? post.status === "DRAFT"
      ? text("Bản nháp", "Draft")
      : post.kind === "NEWS"
        ? text("Tin", "News")
        : text("Bài viết", "Post")
    : tile.platform
  const name =
    tile.words ||
    (item.kind === "VIDEO"
      ? text(`Video ${tile.platform ?? ""}`, `${tile.platform ?? ""} video`)
      : text("Ảnh", "Picture"))
  const face = (
    <>
      {picture && (
        <img src={picture} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
      )}
      {kind && <span className="cl-tile-kind">{kind}</span>}
      {item.kind === "VIDEO" && (
        <span className="cl-tile-play" aria-hidden="true">
          <StreamIcon name="play" size={22} />
        </span>
      )}
      {tile.words ? (
        <span className="cl-tile-words">{tile.words}</span>
      ) : (
        !picture && item.kind === "IMAGE" && <StreamIcon name="image" size={32} />
      )}
    </>
  )
  const allow = (event: DragEvent) => {
    if (!drag) return
    event.preventDefault()
    drag.over()
  }
  return (
    <li
      className="cl-tile"
      data-plain={picture ? undefined : tile.words.length <= SHORT_WORDS ? "short" : ""}
      data-drag={drag?.state}
      draggable={!!drag}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move"
        drag?.start()
      }}
      onDragEnter={allow}
      onDragOver={allow}
      onDrop={(event) => {
        event.preventDefault()
        drag?.drop()
      }}
      onDragEnd={drag?.end}
    >
      {post ? (
        <Link to={`/posts/${post.id}`} className="cl-tile-face" aria-label={name} draggable={false}>
          {face}
        </Link>
      ) : embed?.kind === "link" ? (
        <a
          className="cl-tile-face"
          href={embed.href}
          target="_blank"
          rel="noreferrer"
          aria-label={name}
          draggable={false}
        >
          {face}
        </a>
      ) : (
        <button type="button" className="cl-tile-face" aria-haspopup="dialog" aria-label={name} onClick={onOpen}>
          {face}
        </button>
      )}
      {tools && <TileMenu name={name} tools={tools} />}
    </li>
  )
}

function TileMenu({ name, tools }: { name: string; tools: TileTools }) {
  const { text } = useStreamLocale()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="cl-tile-more" aria-label={text(`Tùy chọn: ${name}`, `Options: ${name}`)}>
          <StreamIcon name="more" size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="hub-popover hub-post-menu"
        drawerTitle={text("Tùy chọn của mục này", "Item options")}
      >
        {tools.first && (
          <DropdownMenuItem className="hub-menu-item" onSelect={tools.first}>
            <StreamIcon name="pin" size={16} />
            {text("Đưa lên đầu", "Move to the front")}
          </DropdownMenuItem>
        )}
        {tools.earlier && (
          <DropdownMenuItem className="hub-menu-item" onSelect={tools.earlier}>
            <StreamIcon name="chevronLeft" size={16} />
            {text("Lên một chỗ", "Move one place up")}
          </DropdownMenuItem>
        )}
        {tools.later && (
          <DropdownMenuItem className="hub-menu-item" onSelect={tools.later}>
            <StreamIcon name="chevronRight" size={16} />
            {text("Xuống một chỗ", "Move one place down")}
          </DropdownMenuItem>
        )}
        {tools.describe && (
          <DropdownMenuItem className="hub-menu-item" onSelect={tools.describe}>
            <StreamIcon name="edit" size={16} />
            {text("Sửa ghi chú", "Edit the note")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="hub-menu-item" onSelect={tools.takeOut}>
          <StreamIcon name="close" size={16} />
          {text("Gỡ khỏi bộ sưu tập", "Take out of the collection")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
