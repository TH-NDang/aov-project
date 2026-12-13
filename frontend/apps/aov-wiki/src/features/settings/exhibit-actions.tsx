import { useEffect, useState } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import "./exhibit-actions.css"

/**
 * The two small buttons of a piece of the settings page: one copies the address of its place, the other opens the
 * device's share sheet with its words and address, or copies them as text where the device has no share sheet.
 * Without `words` only the first is shown.
 */
export function ExhibitActions({
  name,
  address,
  words,
}: {
  name: string
  /** The address of the piece's place on the page. */
  address: string
  /** The piece as plain text, with the address given at its end. */
  words?: (address?: string) => string
}) {
  const text = useWikiText()
  const [done, setDone] = useState<"link" | "text" | null>(null)
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => setDone(null), 1600)
    return () => window.clearTimeout(timer)
  }, [done])

  const url = () => new URL(address, window.location.origin).href
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"
  const copy = (value: string, what: "link" | "text") =>
    void navigator.clipboard
      ?.writeText(value)
      .then(() => setDone(what))
      .catch(() => {})

  const linkLabel = done === "link" ? text("Đã chép link", "Link copied") : text("Chép link", "Copy link")
  const shareLabel = canShare
    ? text("Chia sẻ", "Share")
    : done === "text"
      ? text("Đã chép nội dung", "Text copied")
      : text("Chép nội dung", "Copy as text")

  return (
    <div className="wiki-exhibit-actions">
      <WikiTip title={linkLabel}>
        <button
          type="button"
          aria-label={`${linkLabel}: ${name}`}
          data-done={done === "link" || undefined}
          onClick={() => copy(url(), "link")}
        >
          <WikiIcon name={done === "link" ? "check" : "link"} size={16} />
        </button>
      </WikiTip>
      {words && (
        <WikiTip title={shareLabel}>
          <button
            type="button"
            aria-label={`${shareLabel}: ${name}`}
            data-done={done === "text" || undefined}
            onClick={() =>
              canShare
                ? void navigator.share({ title: name, text: words(), url: url() }).catch(() => {})
                : copy(words(url()), "text")
            }
          >
            <WikiIcon name={done === "text" ? "check" : canShare ? "share" : "copy"} size={16} />
          </button>
        </WikiTip>
      )}
      <span className="sr-only" role="status">
        {done === "link"
          ? text("Đã chép link", "Link copied")
          : done === "text"
            ? text("Đã chép nội dung", "Text copied")
            : ""}
      </span>
    </div>
  )
}
