import type { HTMLAttributes, ReactNode } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import "./map-panel.css"

/** A panel by the name it goes by in the page, and the id of its title, for the card around it. */
export const panelTitle = (id: string) => `${id}-name`

/** The way to a panel, at the end of the line of the match; gold while what it holds is not as a match begins. */
export function PanelButton({
  id,
  icon,
  name,
  word,
  tip,
  beta,
  on,
  open,
  actions,
}: {
  id: string
  icon: ReactNode
  name: string
  /** A short name beside the icon, or null for the icon alone. */
  word: string | null
  /** Says the name to a pointer that rests on it, where resting opens nothing. */
  tip?: boolean
  /** Marks what is still being tried out. */
  beta?: boolean
  on: boolean
  open: boolean
  /** What opens the panel. */
  actions: HTMLAttributes<HTMLButtonElement>
}) {
  return (
    <WikiTip title={name} disabled={!tip}>
      <button
        type="button"
        className="wiki-map-panel-open"
        data-on={on || undefined}
        data-bare={word == null || undefined}
        aria-label={beta ? `${name} (Beta)` : name}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        {...actions}
      >
        {icon}
        {(word || beta) && (
          <span>
            {word}
            {beta && <small>Beta</small>}
          </span>
        )}
      </button>
    </WikiTip>
  )
}

/** What a panel wears in its card or drawer: a title bar it is dragged by, with the way back to how it began. */
export function MapPanel({
  id,
  title,
  beta,
  changed,
  onReset,
  onClose,
  children,
}: {
  id: string
  title: string
  /** For what is still being tried out: what a reader should not take for certain. */
  beta?: string
  /** Whether there is something to take back. */
  changed?: boolean
  /** For a panel whose content the reader changes. */
  onReset?: () => void
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
  children: ReactNode
}) {
  const text = useWikiText()
  return (
    <section className="wiki-map-panel" id={id} aria-labelledby={panelTitle(id)}>
      <header data-grip>
        <div>
          <h2 id={panelTitle(id)}>{title}</h2>
          {beta && (
            <WikiTip title={text("Tính năng thử nghiệm", "Experimental feature")} line={beta} press>
              <button type="button" className="wiki-map-panel-beta">
                Beta
              </button>
            </WikiTip>
          )}
        </div>
        {onReset && (
          <button type="button" className="wiki-map-panel-reset" disabled={!changed} onClick={onReset}>
            {text("Làm lại", "Reset")}
          </button>
        )}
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
