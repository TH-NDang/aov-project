import { useMemo, useState } from "react"
import { videoThumbnail } from "../../../lib/post-media-model"
import type { CopiedLinks } from "../model/clipboard-links"
import { linesOf, linkBox, linkOf, notedLinks, readLines, spread, type LinkBox } from "../model/pasted-links"

/** What came of the last paste. */
export type Pasted = { put: number; twice: number } | "none" | "file" | "refused"
/** The fields as a text: `lines` are the fields each line stands for, `of` the fields it was read into. */
type Draft = { text: string; lines: LinkBox[][]; of: LinkBox[] }

/** What a field holds: its link with the kind the member settled on, and whether no picture opens there. */
export function boxLink(box: LinkBox, broken: ReadonlySet<string>) {
  const link = linkOf(box.value)
  if (!link) return null
  const kind = box.kind ?? link.kind
  return { ...link, kind, broken: kind === "IMAGE" && broken.has(link.url) }
}

/** The picture a link is known by: itself, or a video's poster where the platform has one. */
export const linkPicture = ({ url, kind, broken }: NonNullable<ReturnType<typeof boxLink>>) =>
  broken ? null : kind === "VIDEO" ? videoThumbnail(url) : url

/** The links being gathered for a collection, seen as fields or as a text of one link a line: two views of one list. */
export function useLinkBoxes() {
  const [boxes, setBoxes] = useState<LinkBox[]>(() => [linkBox()])
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set())
  const [pasted, setPasted] = useState<Pasted | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  // The text stays as it was typed until the fields change under it: pasted from the button, or gone into the collection.
  const script = useMemo<Draft>(
    () =>
      draft?.of === boxes
        ? draft
        : { text: linesOf(boxes), lines: boxes.filter(({ value }) => value.trim()).map((box) => [box]), of: boxes },
    [draft, boxes],
  )
  const links = boxes.map((box) => boxLink(box, broken))
  const twice = new Set(
    boxes.filter((_, at) => links[at] && links.findIndex((other) => other?.key === links[at]!.key) < at).map(byId),
  )
  const ready = boxes.filter((box, at) => links[at] && !links[at].broken && !twice.has(box.id))

  /** Puts links into the field of `at` and after it. Returns the fields as they stand then. */
  const take = ({ links: found, file }: CopiedLinks, at: number, rows = boxes) => {
    if (!found.length) {
      setPasted(file ? "file" : "none")
      return rows
    }
    const next = spread(rows, at, found)
    setBoxes(next.rows)
    setPasted(found.length > 1 || next.twice ? { put: next.put, twice: next.twice } : null)
    return next.rows
  }
  const change = (id: number, more: Partial<LinkBox>) => {
    // A phone's keyboard may put in what was copied as if it had been typed.
    const typed = more.value === undefined ? [] : notedLinks(more.value)
    if (typed.length > 1)
      take(
        { links: typed, file: false },
        id,
        boxes.map((box) => (box.id === id ? { ...box, value: "" } : box)),
      )
    else setBoxes((all) => all.map((box) => (box.id === id ? { ...box, ...more } : box)))
  }
  const write = (text: string) => {
    const lines = readLines(text, boxes)
    const of = lines.some((line) => line.length) ? lines.flat() : [linkBox()]
    setBoxes(of)
    setDraft({ text, lines, of })
  }
  /** One more field after the one of `id`, or at the end. Returns its id. */
  const add = (id?: number) => {
    const box = linkBox()
    const at = id === undefined ? boxes.length : boxes.findIndex((other) => other.id === id) + 1
    setBoxes([...boxes.slice(0, at), box, ...boxes.slice(at)])
    return box.id
  }
  const remove = (id: number) => setBoxes((all) => (all.length > 1 ? all.filter((box) => box.id !== id) : [linkBox()]))
  const markBroken = (url: string) => setBroken((all) => new Set(all).add(url))
  return { boxes, broken, twice, ready, script, pasted, setPasted, take, change, write, add, remove, markBroken }
}

export type LinkBoxes = ReturnType<typeof useLinkBoxes>
const byId = ({ id }: LinkBox) => id
