import type { ReactNode } from "react"
import { PageTabs, usePageTabs } from "@/components/page-tabs"
import "./parted-head.css"

/** The head of a page that fills the screen: its name, its parts, and what can be done on it, on one line. */
export function PartedHead({
  title,
  within,
  counts,
  children,
}: {
  title: string
  /** The address of the part being read, when something opened from it has an address of its own. */
  within?: string
  counts?: Record<string, number | undefined>
  children?: ReactNode
}) {
  const parts = usePageTabs(within)
  return (
    <header className="pth">
      <h1 className="type-page-title">{title}</h1>
      {parts && <PageTabs {...parts} counts={counts} />}
      {children}
    </header>
  )
}
