import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { videoEmbed, videoThumbnail } from "../../../lib/post-media-model"
import { pastedLinks, type PastedLink } from "../model/collection-model"
import "./collection-links.css"

/** What the member says of a pasted link: another kind than the guessed one, and a line about it. */
type Said = { kind?: PastedLink["kind"]; caption?: string; broken?: boolean }

/**
 * Links of videos and pictures, one or many at once. Each shows what it is before it goes in; an address that does not
 * say is taken for a picture until the member calls it a video, and a picture that does not open cannot go in.
 */
export function CollectionLinks({ collectionId, onDone }: { collectionId: string; onDone: () => void }) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const [pasted, setPasted] = useState("")
  const [said, setSaid] = useState<Record<string, Said>>({})
  const say = (url: string, more: Said) => setSaid((all) => ({ ...all, [url]: { ...all[url], ...more } }))
  const links = pastedLinks(pasted).map((link) => ({ ...link, ...said[link.url], guessed: link.kind }))
  const ready = links.filter((link) => link.kind === "VIDEO" || !link.broken)
  const add = useMutation({
    mutationFn: async () => {
      // One after another, so that they stand in the order they were pasted; those that went in leave the field.
      for (const { url, kind, caption } of ready) {
        await communityApi.addToCollection(collectionId, { url, kind, caption: caption?.trim() || null })
        setPasted((now) => without(now, url))
      }
    },
    onSuccess: () => links.length === ready.length && onDone(),
    onSettled: () => refreshCollections(client),
  })
  return (
    <form
      className="cl-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready.length) add.mutate()
      }}
    >
      <label>
        {text("Dán link, mỗi dòng một link", "Paste links, one per line")}
        <textarea
          autoFocus
          rows={3}
          value={pasted}
          placeholder={"https://youtu.be/…\nhttps://…/anh.jpg"}
          spellCheck={false}
          onChange={(event) => setPasted(event.target.value)}
        />
      </label>
      {!!pasted.trim() && !links.length && (
        <p className="cp-field-error">
          {text("Chưa thấy link nào bắt đầu bằng https://", "No link starting with https:// yet")}
        </p>
      )}
      {links.length > 0 && (
        <ul className="cl-links">
          {links.map((link) => (
            <LinkLine
              key={link.url}
              link={link}
              say={(more) => say(link.url, more)}
              leaveOut={() => setPasted(without(pasted, link.url))}
            />
          ))}
        </ul>
      )}
      {add.isError && (
        <p className="cp-error" role="alert">
          {add.error.message}
        </p>
      )}
      <button className="cp-button cp-primary" disabled={add.isPending || !ready.length}>
        {ready.length > 1 ? text(`Thêm ${ready.length} mục`, `Add ${ready.length} items`) : text("Thêm", "Add")}
      </button>
    </form>
  )
}

const without = (pasted: string, url: string) =>
  pasted
    .split("\n")
    .map((line) =>
      line
        .split(/\s+/)
        .filter((word) => word.replace(/[,;]+$/, "") !== url)
        .join(" "),
    )
    .filter(Boolean)
    .join("\n")

function LinkLine({
  link,
  say,
  leaveOut,
}: {
  link: PastedLink & Said
  say: (more: Said) => void
  leaveOut: () => void
}) {
  const { text } = useStreamLocale()
  const video = link.kind === "VIDEO"
  const embed = videoEmbed(link.url)
  const picture = video ? videoThumbnail(link.url) : link.broken ? null : link.url
  const platform = embed?.kind === "youtube" ? "YouTube" : embed?.platform
  return (
    <li data-broken={(!video && link.broken) || undefined}>
      <span className="cl-link-picture">
        {picture ? (
          <img src={picture} alt="" onError={() => !video && say({ broken: true })} />
        ) : (
          <StreamIcon name={video ? "play" : "image"} size={18} />
        )}
      </span>
      <span className="cl-link-words">
        <span className="cl-link-kind">
          {video ? (
            text(`Video ${platform}`, `${platform} video`)
          ) : link.broken ? (
            <em>{text("Không mở được ảnh này", "This picture does not open")}</em>
          ) : (
            text("Ảnh", "Picture")
          )}
          {!link.sure && (
            <button type="button" onClick={() => say({ kind: video ? "IMAGE" : "VIDEO" })}>
              {video ? text("Là ảnh?", "A picture?") : text("Là video?", "A video?")}
            </button>
          )}
        </span>
        <input
          aria-label={text(`Ghi chú cho ${link.url}`, `Note for ${link.url}`)}
          maxLength={200}
          value={link.caption ?? ""}
          placeholder={text("Ghi chú (không bắt buộc)", "Note (optional)")}
          onChange={(event) => say({ caption: event.target.value })}
        />
      </span>
      <button
        type="button"
        className="hub-icon-button cl-link-out"
        aria-label={text("Bỏ link này", "Leave this link out")}
        onClick={leaveOut}
      >
        <StreamIcon name="close" size={16} />
      </button>
    </li>
  )
}
