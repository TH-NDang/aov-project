import { useRef, type ReactNode } from "react"
import { useTallColumn } from "../lib/use-tall-column"
import { useStreamLocale } from "./stream-locale"
import "./side-column.css"

/** The column beside a page on a wide screen. It follows the reader down the page and back, to its own end and head. */
export function SideColumn({ children }: { children: ReactNode }) {
  const { text } = useStreamLocale()
  const held = useRef<HTMLDivElement>(null)
  useTallColumn(held)
  return (
    <aside className="hub-aside" aria-label={text("Bên cạnh trang", "Beside the page")}>
      <div ref={held} className="hub-aside-held">
        {children}
      </div>
    </aside>
  )
}
