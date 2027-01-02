import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { canReadClipboard, pastedFrom, readClipboardLinks } from "../model/clipboard-links"
import { CollectionLinkBox } from "./collection-link-box"
import { CollectionLinkText } from "./collection-link-text"
import { boxLink, useLinkBoxes, type Pasted } from "./use-link-boxes"
import "./collection-links.css"

/** The links as a field each, or as a text of one a line. */
export type LinkView = "fields" | "text"

/** From fields to text and back; what was put in stays. */
export function LinkViewSwitch({ view, onView }: { view: LinkView; onView: (view: LinkView) => void }) {
  const { text } = useStreamLocale()
  return (
    <div className="cl-links-view" role="group" aria-label={text("Cách nhập link", "How to enter links")}>
      <button type="button" aria-pressed={view === "fields"} onClick={() => onView("fields")}>
        <StreamIcon name="feed" size={15} />
        {text("Ô", "Fields")}
      </button>
      <button type="button" aria-pressed={view === "text"} onClick={() => onView("text")}>
        <StreamIcon name="list" size={15} />
        {text("Chữ", "Text")}
      </button>
    </div>
  )
}

/**
 * Links of videos and pictures for a collection. What is pasted is taken apart into its links, whatever stands between
 * them, and each gets a field or a line of its own. The ways to get more and the button that adds them stay at the bottom
 * of the window, however many links there are.
 */
export function CollectionLinks({
  collectionId,
  view,
  onDone,
}: {
  collectionId: string
  view: LinkView
  onDone: () => void
}) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const links = useLinkBoxes()
  const { boxes, broken, ready, twice } = links
  // The field that asks for the reader once it appears: the first, then each one added by hand.
  const [asks, setAsks] = useState(boxes[0]!.id)
  const end = useRef<HTMLDivElement>(null)
  const add = useMutation({
    mutationFn: async () => {
      // One after another, so that they stand in the order of the fields; those that went in leave theirs.
      for (const box of ready) {
        const { url, kind } = boxLink(box, broken)!
        await communityApi.addToCollection(collectionId, { url, kind, caption: box.caption?.trim() || null })
        links.remove(box.id)
      }
    },
    onSuccess: () => boxes.filter(({ value }) => value.trim()).length === ready.length && onDone(),
    onSettled: () => refreshCollections(client),
  })
  const pasteCopied = () =>
    void readClipboardLinks().then(
      (found) => {
        links.take(found, boxes.at(-1)!.id)
        if (found.links.length) requestAnimationFrame(() => end.current?.scrollIntoView({ block: "nearest" }))
      },
      () => links.setPasted("refused"),
    )
  return (
    <form
      className="cl-form cl-links"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready.length) add.mutate()
      }}
    >
      {view === "text" ? (
        <CollectionLinkText links={links} />
      ) : (
        <ol>
          {boxes.map((box, at) => (
            <CollectionLinkBox
              key={box.id}
              box={box}
              place={at + 1}
              alone={boxes.length === 1 && !box.value}
              twice={twice.has(box.id)}
              broken={broken}
              focus={box.id === asks}
              change={(more) => links.change(box.id, more)}
              onBroken={links.markBroken}
              onPaste={(event) => {
                const found = pastedFrom(event.clipboardData)
                if (!found.links.length && !found.file) return
                event.preventDefault()
                links.take(found, box.id)
              }}
              onEnter={() => setAsks(links.add(box.id))}
              onRemove={() => links.remove(box.id)}
            />
          ))}
        </ol>
      )}
      <div ref={end} className="cl-links-end" />
      <div className="cl-links-foot" data-sheet-foot>
        <p className="cl-links-told" id="cl-links-told" role="status">
          <PastedWords pasted={links.pasted} view={view} empty={!boxes.some(({ value }) => value.trim())} />
        </p>
        {add.isError && (
          <p className="cp-error" role="alert">
            {add.error.message}
          </p>
        )}
        <div className="cl-links-bar">
          {view === "fields" && (
            <button type="button" className="cp-button" onClick={() => setAsks(links.add())}>
              <StreamIcon name="plus" size={16} />
              {text("Thêm ô", "Field")}
            </button>
          )}
          {canReadClipboard() && (
            <button
              type="button"
              className="cp-button"
              aria-label={text("Dán link đã sao chép", "Paste copied links")}
              onClick={pasteCopied}
            >
              <StreamIcon name="paste" size={16} />
              {text("Dán", "Paste")}
            </button>
          )}
          <button className="cp-button cp-primary" disabled={add.isPending || !ready.length}>
            {ready.length ? text(`Lưu ${ready.length} link`, `Save ${ready.length}`) : text("Lưu", "Save")}
          </button>
        </div>
      </div>
    </form>
  )
}

function PastedWords({ pasted, view, empty }: { pasted: Pasted | null; view: LinkView; empty: boolean }) {
  const { text } = useStreamLocale()
  if (!pasted) {
    if (view === "text") return text("Mỗi dòng một link, chữ sau link là ghi chú.", "One link a line, then its note.")
    return empty && text("Dán nhiều link một lúc cũng được, mỗi link tự vào một ô.", "Paste many: each gets a field.")
  }
  if (pasted === "none") return text("Chưa thấy link nào trong phần đã sao chép.", "No link in what you copied.")
  if (pasted === "file")
    return text("Bạn đang sao chép một tệp ảnh. Chỗ này cần link của ảnh.", "That is a picture file. A link is needed.")
  if (pasted === "refused")
    return text(
      "Trình duyệt chưa cho đọc phần đã sao chép. Bấm vào ô rồi dán nhé.",
      "The browser did not allow it. Press the field and paste there.",
    )
  const { put, twice } = pasted
  return (
    <>
      {put > 0 && text(`Đã tách thành ${put} link.`, `Split into ${put} ${put === 1 ? "link" : "links"}.`)}{" "}
      {twice > 0 && text(`Bỏ ${twice} link đã có.`, `Left out ${twice} already here.`)}
    </>
  )
}
