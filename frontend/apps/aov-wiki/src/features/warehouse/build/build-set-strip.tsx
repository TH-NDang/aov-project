import { useEffect, useRef, type ReactNode } from "react"
import { PRIMARY_SLOTS, SECONDARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { useWikiText } from "../../../context/wiki-context"
import type { SetSlot } from "./build-set"
import "./build-set-strip.css"

/** The two bars a phone shows a set in: the primary enchantments, then the secondary ones. */
export function useSetBars(): readonly { name: string; slots: readonly SetSlot[] }[] {
  const text = useWikiText()
  return [
    { name: text("Nhánh chính", "Primary branch"), slots: PRIMARY_SLOTS },
    { name: text("Nhánh phụ", "Secondary branches"), slots: SECONDARY_SLOTS },
  ]
}

/**
 * What stands over the choices of a phone's drawer: the whole set in its two bars, to go from one piece to another, and
 * under it the branches the slot may take from. Another branch only shows its enchantments; the one taken brings it.
 */
export function SetStrip({
  slot,
  spot,
  branches,
  branch,
  onBranch,
}: {
  /** The slot whose choices stand under the strip. */
  slot: SetSlot
  spot: (slot: SetSlot) => ReactNode
  branches: readonly { code: string; name: string }[]
  /** The branch whose enchantments are shown. */
  branch: string | null
  onBranch: (code: string) => void
}) {
  const text = useWikiText()
  const bars = useSetBars()
  const row = useRef<HTMLDivElement>(null)
  // The names slide sideways: the shown one stands in the middle.
  useEffect(() => {
    const shown = row.current?.querySelector<HTMLElement>("[aria-pressed=true]")
    if (shown) row.current!.scrollTo({ left: shown.offsetLeft - (row.current!.clientWidth - shown.offsetWidth) / 2 })
  }, [branch, slot])
  return (
    <div className="wiki-build-strip">
      <div className="wiki-build-strip-bars">
        {bars.map((bar) => (
          <section key={bar.name} aria-label={bar.name} data-at={bar.slots.includes(slot) || undefined}>
            <span aria-hidden>{bar.name}</span>
            <ol>
              {bar.slots.map((other) => (
                <li key={other}>{spot(other)}</li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <div
        ref={row}
        className="wiki-build-strip-branches"
        role="group"
        aria-label={text("Nhánh phù hiệu", "Enchantment branch")}
      >
        {branches.map(({ code, name }) => (
          <button key={code} type="button" aria-pressed={code === branch} onClick={() => onBranch(code)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
