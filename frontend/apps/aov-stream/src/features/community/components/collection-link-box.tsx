import { useEffect, useState, type ClipboardEvent, type KeyboardEvent } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { videoEmbed } from "../../../lib/post-media-model"
import { NOTE_LENGTH, type LinkBox } from "../model/pasted-links"
import { boxLink, linkPicture } from "./use-link-boxes"
import "./collection-link-box.css"

/**
 * One link of a video or a picture. Once the address reads as a link, the field shows what it leads to and takes a note;
 * an address that does not say is taken for a picture, and asked about only when no picture opens there.
 */
export function CollectionLinkBox({
  box,
  place,
  alone,
  twice,
  broken,
  focus,
  change,
  onBroken,
  onPaste,
  onEnter,
  onRemove,
}: {
  box: LinkBox
  /** Which of the fields it is, from 1. */
  place: number
  /** The only field, which cannot be taken away. */
  alone: boolean
  /** The same link stands in a field above. */
  twice: boolean
  /** The addresses where no picture opened. */
  broken: ReadonlySet<string>
  focus: boolean
  change: (more: Partial<LinkBox>) => void
  onBroken: (url: string) => void
  onPaste: (event: ClipboardEvent) => void
  onEnter: () => void
  onRemove: () => void
}) {
  const { text } = useStreamLocale()
  const [seen, typed, settle] = useSettled(box)
  const link = boxLink(seen, broken)
  const video = link?.kind === "VIDEO"
  const embed = link && videoEmbed(link.url)
  const platform = embed?.kind === "youtube" ? "YouTube" : embed?.platform
  const picture = link && linkPicture(link)
  return (
    <li className="cl-box" data-read={link ? "" : undefined}>
      {link && (
        <span className="cl-box-picture">
          {picture ? (
            <img key={picture} src={picture} alt="" onError={() => link.kind === "IMAGE" && onBroken(link.url)} />
          ) : (
            <StreamIcon name={video ? "play" : "image"} size={20} />
          )}
          <span className="cl-box-kind">{video ? platform : text("Ảnh", "Picture")}</span>
        </span>
      )}
      <span className="cl-box-fields">
        <input
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus={focus}
          maxLength={4000}
          aria-label={text(`Link ${place}`, `Link ${place}`)}
          aria-invalid={(!!seen.value.trim() && !link) || link?.broken || undefined}
          value={box.value}
          placeholder="https://"
          onChange={(event) => {
            typed(event.target.value)
            change({ value: event.target.value, kind: undefined })
          }}
          onPaste={onPaste}
          onBlur={() => {
            settle()
            const link = boxLink(box, broken)
            if (link && link.url !== box.value) change({ value: link.url })
          }}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key !== "Enter" || !box.value.trim() || event.nativeEvent.isComposing) return
            event.preventDefault()
            onEnter()
          }}
        />
        {link && (
          <input
            className="cl-box-note"
            aria-label={text(`Ghi chú cho link ${place}`, `Note for link ${place}`)}
            maxLength={NOTE_LENGTH}
            value={box.caption ?? ""}
            placeholder={text("Thêm ghi chú", "Add a note")}
            onChange={(event) => change({ caption: event.target.value })}
          />
        )}
        <Remark link={link} filled={!!seen.value.trim()} twice={twice} change={change} />
      </span>
      {!alone && (
        <button
          type="button"
          className="hub-icon-button cl-box-out"
          aria-label={text(`Bỏ ô ${place}`, `Remove field ${place}`)}
          onClick={onRemove}
        >
          <StreamIcon name="close" size={16} />
        </button>
      )}
    </li>
  )
}

/** Typing by hand: how long the keys rest before the address is looked up. */
const REST_MS = 600

/** The field as it stood before the member began to type, until the keys rest: half an address leads nowhere. */
function useSettled(box: LinkBox) {
  const [typing, setTyping] = useState<{ value: string; before: string } | null>(null)
  useEffect(() => {
    if (!typing) return
    const timer = setTimeout(() => setTyping(null), REST_MS)
    return () => clearTimeout(timer)
  }, [typing])
  // What was pasted is another value than the typed one, and is shown at once.
  const seen = typing?.value === box.value ? { ...box, value: typing.before } : box
  return [seen, (value: string) => setTyping({ value, before: seen.value }), () => setTyping(null)] as const
}

/** What is wrong with a field, and the way out of it. */
function Remark({
  link,
  filled,
  twice,
  change,
}: {
  link: ReturnType<typeof boxLink>
  filled: boolean
  twice: boolean
  change: (more: Partial<LinkBox>) => void
}) {
  const { text } = useStreamLocale()
  if (!link)
    return filled ? (
      <span className="cl-box-remark">
        {text("Cần link của video hoặc ảnh", "A link of a video or a picture is needed")}
      </span>
    ) : null
  if (twice)
    return <span className="cl-box-remark">{text("Link này đã có ở ô trên", "This link is in a field above")}</span>
  if (link.broken)
    return (
      <span className="cl-box-remark">
        {text("Không mở được ảnh ở link này", "No picture opens at this link")}
        {!link.sure && (
          <button type="button" onClick={() => change({ kind: "VIDEO" })}>
            {text("Đây là video", "It is a video")}
          </button>
        )}
      </span>
    )
  if (link.kind === "VIDEO" && !link.sure)
    return (
      <span className="cl-box-remark" data-tone="calm">
        {text("Thêm như một video", "Added as a video")}
        <button type="button" onClick={() => change({ kind: undefined })}>
          {text("Đây là ảnh", "It is a picture")}
        </button>
      </span>
    )
  return null
}
