import { useState, type ReactNode } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import "./mode-fold.css"

/**
 * A named part of a long list: its name and how many it holds, then the entries. Where it folds, on a phone, a list of
 * many parts is read as an outline first; `open` keeps the part open whatever the reader folded, such as while a search
 * shows only what it found.
 */
export function ModeFold({
  name,
  count,
  foldable,
  open,
  startOpen = false,
  children,
}: {
  name: string
  count: number
  foldable: boolean
  open?: boolean
  startOpen?: boolean
  children: ReactNode
}) {
  const [unfolded, setUnfolded] = useState(startOpen)
  const shown = !foldable || open || unfolded
  const head = (
    <>
      {name} <small>{count}</small>
    </>
  )
  return (
    <section className="wiki-mode-part">
      <h3>
        {foldable && !open ? (
          <button type="button" aria-expanded={shown} onClick={() => setUnfolded(!unfolded)}>
            <span>{head}</span>
            <WikiIcon name="chevron" size={18} />
          </button>
        ) : (
          head
        )}
      </h3>
      {shown && children}
    </section>
  )
}
