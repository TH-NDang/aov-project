import type { ReactNode } from "react"
import { ArrowLeft } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import "./entry-page.css"

/**
 * What is opened from a list, read as a page and changed where it stands: its name and actions stay in sight above its
 * parts, and under them the bar of what is not on the Wiki yet.
 */
export function EntryPage({
  mark,
  name,
  tabs,
  actions,
  strip,
  notice,
  bar,
  back = "Về danh sách",
  onBack,
  children,
  ...body
}: {
  /** A small picture before the name. */
  mark?: ReactNode
  name: string
  tabs?: ReactNode
  actions?: ReactNode
  /** A band right under the head, which scrolls away with the parts, such as what a later patch changes. */
  strip?: ReactNode
  /** Said above the parts, such as that an older version is open. */
  notice?: ReactNode
  bar?: ReactNode
  /** Where the way back leads, for its button. */
  back?: string
  /** The way to the list where the two take turns, or to the page this one belongs to. */
  onBack: () => void
  children: ReactNode
  /** Set where the parts are the panel of a tab. */
  id?: string
  role?: "tabpanel"
}) {
  return (
    <div className="etp-page">
      <div className="etp-scroll">
        <header className="etp-head">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-way-back
            aria-label={back}
            title={back}
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
          {mark}
          <h1 className="etp-name">{name}</h1>
          {tabs}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div>
        </header>
        {strip && <div className="etp-strip">{strip}</div>}
        {notice && (
          <p role="status" className="etp-notice type-body">
            {notice}
          </p>
        )}
        <div className="etp-body" {...body}>
          {children}
        </div>
      </div>
      {bar}
    </div>
  )
}
