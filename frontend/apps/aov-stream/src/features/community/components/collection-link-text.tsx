import { useEffect, useRef, useState, type ClipboardEvent } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { pastedFrom } from "../model/clipboard-links"
import { linesOf, linkBox, missing, readLines, type LinkBox } from "../model/pasted-links"
import { boxLink, linkPicture, type LinkBoxes } from "./use-link-boxes"
import "./collection-link-text.css"

/** Typing by hand: how long the keys rest before an address is looked up or called wrong. */
const REST_MS = 600

/** A value once it has stood still, the first one at once. */
export function useRested<T>(value: T): T {
  const [rested, setRested] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setRested(value), REST_MS)
    return () => clearTimeout(timer)
  }, [value])
  return rested
}

/**
 * The links as a text, one a line, with the note after the link. Each line shows at its head what the link leads to. The
 * field lies over a copy of its own text, which gives every line its height, however often a long address breaks.
 */
export function CollectionLinkText({ links }: { links: LinkBoxes }) {
  const { text } = useStreamLocale()
  const field = useRef<HTMLTextAreaElement>(null)
  const { script, twice, broken, markBroken, setPasted } = links
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const { links: found, file } = pastedFrom(event.clipboardData)
    if (!found.length && !file) return
    event.preventDefault()
    if (!found.length) return setPasted("file")
    const { selectionStart, selectionEnd, value } = event.currentTarget
    const before = value.slice(0, selectionStart)
    const after = value.slice(selectionEnd)
    const fresh = missing(found, readLines(`${before}\n${after}`, []).flat())
    const twice = found.length - fresh.length
    setPasted(found.length > 1 || twice ? { put: fresh.length, twice } : null)
    if (!fresh.length) return
    const lines = linesOf(fresh.map(({ url, caption }) => linkBox(url, caption)))
    const put = `${before && !before.endsWith("\n") ? "\n" : ""}${lines}${after && !after.startsWith("\n") ? "\n" : ""}`
    // Put in as if typed, so that undo takes it out again.
    if (!document.execCommand("insertText", false, put)) links.write(before + put + after)
  }
  return (
    <div className="cl-text" onClick={() => field.current?.focus()}>
      <ol aria-hidden="true">
        {script.text.split("\n").map((line, at) => {
          const boxes = script.lines[at] ?? []
          return (
            <li key={boxes[0]?.id ?? `line-${at}`}>
              <LineMark boxes={boxes} broken={broken} twice={twice} onBroken={markBroken} />
              {/* An empty line is as high as any other. */}
              <span>{line || " "}</span>
            </li>
          )
        })}
      </ol>
      <textarea
        ref={field}
        autoFocus
        aria-label={text("Các link, mỗi dòng một link", "Links, one a line")}
        aria-describedby="cl-links-told"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        value={script.text}
        placeholder="https://"
        onChange={(event) => links.write(event.target.value)}
        onPaste={onPaste}
      />
    </div>
  )
}

/** What a line leads to: a small picture, a sign that it does not go in, or how many links share it. */
function LineMark({
  boxes,
  broken,
  twice,
  onBroken,
}: {
  boxes: LinkBox[]
  broken: ReadonlySet<string>
  twice: ReadonlySet<number>
  onBroken: (url: string) => void
}) {
  const [box] = boxes
  const value = box?.value ?? ""
  const rested = useRested(value)
  if (!box) return <i />
  if (boxes.length > 1) return <i data-many="">{boxes.length}</i>
  const link = boxLink({ ...box, value: rested }, broken)
  if (rested !== value && !link) return <i />
  if (!link || link.broken || twice.has(box.id)) return <i data-wrong="">!</i>
  const picture = linkPicture(link)
  return (
    <i data-picture="">
      {picture ? (
        <img src={picture} alt="" onError={() => link.kind === "IMAGE" && onBroken(link.url)} />
      ) : (
        <StreamIcon name={link.kind === "VIDEO" ? "play" : "image"} size={14} />
      )}
    </i>
  )
}
