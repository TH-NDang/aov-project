import type { RefObject } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import "./build-remove.css"

/** The cross on the corner of a piece of the build that takes it off; it stands beside the piece's button in one box. */
export function BuildRemove({
  name,
  held,
  piece,
  onRemove,
}: {
  /** What it takes off. */
  name: string
  /** The piece is the one being edited, so its cross always shows; any other shows its own while a mouse is on it. */
  held: boolean
  piece: RefObject<HTMLElement | null>
  onRemove: () => void
}) {
  const text = useWikiText()
  return (
    <button
      type="button"
      className="wiki-build-remove"
      data-held={held || undefined}
      aria-label={text(`Bỏ ${name}`, `Remove ${name}`)}
      onClick={(event) => {
        // The cross goes with the piece, so a key press on it hands the focus to the piece's button.
        if (event.detail === 0) piece.current?.focus()
        onRemove()
      }}
    >
      <WikiIcon name="close" size={12} />
    </button>
  )
}
