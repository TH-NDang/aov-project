import { useState, type ClipboardEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { canReadClipboard, pastedFrom, readClipboardLinks, type CopiedLinks } from "../model/clipboard-links"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { linkBox, pastedLinks, spread, type LinkBox, type PastedLink } from "../model/pasted-links"
import { boxLink, CollectionLinkBox } from "./collection-link-box"
import "./collection-links.css"

/** What came of the last paste. */
type Pasted = { put: number; twice: number } | "none" | "file" | "refused"

/**
 * Links of videos and pictures, each in a field of its own. What is pasted is taken apart into its links, whatever stands
 * between them, and each goes to a field; "add a field" gives one more, and a button takes what was copied.
 */
export function CollectionLinks({ collectionId, onDone }: { collectionId: string; onDone: () => void }) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const [boxes, setBoxes] = useState<LinkBox[]>(() => [linkBox()])
  const [pasted, setPasted] = useState<Pasted | null>(null)
  // The field that asks for the reader once it appears: the first, then each one added by hand.
  const [asks, setAsks] = useState(boxes[0]!.id)
  const links = boxes.map(boxLink)
  const twice = links.map((link, at) => !!link && links.findIndex((other) => other?.key === link.key) < at)
  const ready = boxes.filter((_, at) => links[at] && !links[at].broken && !twice[at])

  const put = (at: number, found: PastedLink[]) => {
    const next = spread(boxes, at, found)
    setBoxes(next.rows)
    setPasted(found.length > 1 || next.twice ? { put: next.put, twice: next.twice } : null)
  }
  const take = (at: number, { links: found, file }: CopiedLinks) => {
    if (found.length) put(at, found)
    else setPasted(file ? "file" : "none")
  }
  const change = (id: number, more: Partial<LinkBox>) => {
    // A phone's keyboard may put in what was copied as if it had been typed.
    const typed = more.value === undefined ? [] : pastedLinks(more.value)
    if (typed.length > 1) {
      const next = spread(
        boxes.map((box) => (box.id === id ? { ...box, value: "" } : box)),
        id,
        typed,
      )
      setBoxes(next.rows)
      setPasted({ put: next.put, twice: next.twice })
    } else setBoxes((all) => all.map((box) => (box.id === id ? { ...box, ...more } : box)))
  }
  const onPaste = (id: number) => (event: ClipboardEvent) => {
    const found = pastedFrom(event.clipboardData)
    if (!found.links.length && !found.file) return
    event.preventDefault()
    take(id, found)
  }
  /** One more field after `id`, or at the end. */
  const addBox = (id?: number) => {
    const box = linkBox()
    const at = id === undefined ? boxes.length : boxes.findIndex((other) => other.id === id) + 1
    setBoxes([...boxes.slice(0, at), box, ...boxes.slice(at)])
    setAsks(box.id)
  }
  const remove = (id: number) => setBoxes((all) => (all.length > 1 ? all.filter((box) => box.id !== id) : [linkBox()]))

  const add = useMutation({
    mutationFn: async () => {
      // One after another, so that they stand in the order of the fields; those that went in leave theirs.
      for (const box of ready) {
        const { url, kind } = boxLink(box)!
        await communityApi.addToCollection(collectionId, { url, kind, caption: box.caption?.trim() || null })
        remove(box.id)
      }
    },
    onSuccess: () => boxes.filter(({ value }) => value.trim()).length === ready.length && onDone(),
    onSettled: () => refreshCollections(client),
  })
  return (
    <form
      className="cl-form cl-links"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready.length) add.mutate()
      }}
    >
      <ol>
        {boxes.map((box, at) => (
          <CollectionLinkBox
            key={box.id}
            box={box}
            place={at + 1}
            alone={boxes.length === 1 && !box.value}
            twice={twice[at]!}
            focus={box.id === asks}
            change={(more) => change(box.id, more)}
            onPaste={onPaste(box.id)}
            onEnter={() => addBox(box.id)}
            onRemove={() => remove(box.id)}
          />
        ))}
      </ol>
      <div className="cl-links-more">
        <button type="button" className="cp-button" onClick={() => addBox()}>
          <StreamIcon name="plus" size={16} />
          {text("Thêm ô", "Add a field")}
        </button>
        {canReadClipboard() && (
          <button
            type="button"
            className="cp-button"
            onClick={() =>
              void readClipboardLinks().then(
                (found) => take(boxes.at(-1)!.id, found),
                () => setPasted("refused"),
              )
            }
          >
            <StreamIcon name="paste" size={16} />
            {text("Dán link đã sao chép", "Paste copied links")}
          </button>
        )}
      </div>
      <div className="cl-links-foot">
        <p className="cl-links-told" role="status">
          <PastedWords pasted={pasted} />
        </p>
        {add.isError && (
          <p className="cp-error" role="alert">
            {add.error.message}
          </p>
        )}
        <button className="cp-button cp-primary cl-links-send" disabled={add.isPending || !ready.length}>
          {ready.length > 1
            ? text(`Thêm ${ready.length} mục vào bộ sưu tập`, `Add ${ready.length} items to the collection`)
            : text("Thêm vào bộ sưu tập", "Add to the collection")}
        </button>
      </div>
    </form>
  )
}

function PastedWords({ pasted }: { pasted: Pasted | null }) {
  const { text } = useStreamLocale()
  if (!pasted)
    return text("Dán nhiều link một lúc cũng được, mỗi link tự vào một ô.", "Paste many at once: each gets a field.")
  if (pasted === "none") return text("Chưa thấy link nào trong phần đã sao chép.", "No link in what you copied.")
  if (pasted === "file")
    return text("Bạn đang sao chép một tệp ảnh. Chỗ này cần link của ảnh.", "That is a picture file. A link is needed.")
  if (pasted === "refused")
    return text(
      "Trình duyệt chưa cho đọc phần đã sao chép. Bấm vào ô rồi dán nhé.",
      "The browser did not allow it. Press a field and paste there.",
    )
  const { put, twice } = pasted
  return (
    <>
      {put > 0 && text(`Đã tách thành ${put} ô.`, `Split into ${put} ${put === 1 ? "field" : "fields"}.`)}{" "}
      {twice > 0 && text(`Bỏ ${twice} link đã có.`, `Left out ${twice} already here.`)}
    </>
  )
}
