import type { ReactNode } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import "./map-panel.css"

/** A panel by the name it goes by in the page, and the id of its title, for the card around it. */
export const panelTitle = (id: string) => `${id}-name`

/** What is read for the whole map in a card or drawer: a title bar it is dragged by, over the rest. */
export function MapPanel({
  id,
  title,
  onClose,
  children,
}: {
  id: string
  title: string
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
  children: ReactNode
}) {
  const text = useWikiText()
  return (
    <section className="wiki-map-panel" id={id} aria-labelledby={panelTitle(id)}>
      <header data-grip>
        <h2 id={panelTitle(id)}>{title}</h2>
        {onClose && (
          <button type="button" className="wiki-map-panel-close" aria-label={text("Đóng", "Close")} onClick={onClose}>
            <WikiIcon name="close" size={16} />
          </button>
        )}
      </header>
      <div>{children}</div>
    </section>
  )
}
