import { useWikiText } from "../context/wiki-context"
import type { ChangeReason as Reason } from "../lib/published-change-subjects"
import "./change-reason.css"

const words = (value: string) => new Set(value.toLocaleLowerCase().match(/[\p{L}\p{M}\d]+/gu))

/** True when the reason already says every word of the one-line summary, which then has nothing to add above it. */
export function reasonCovers(reason: Reason | null | undefined, summary: string) {
  if (!reason?.text || !summary) return false
  const said = words(reason.text)
  return [...words(summary)].every((word) => said.has(word))
}

/**
 * Why the developer changed a hero, quoted from the official notes. Many heroes have none, and
 * then nothing is drawn. The quote keeps the language it was written in, which can differ from the page's.
 */
export function ChangeReason({ reason }: { reason?: Reason | null }) {
  const text = useWikiText()
  if (!reason?.text) return null
  return (
    <figure className="wiki-change-reason">
      <figcaption className="sr-only">{text("Lý do chỉnh sửa", "Why it changed")}</figcaption>
      <blockquote lang={reason.locale}>
        <p>{reason.text}</p>
      </blockquote>
    </figure>
  )
}
