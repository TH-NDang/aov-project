import { useStreamLocale } from "../../../components/stream-locale"
import type { AwardKind } from "../model/award-kinds"
import "./award-chips.css"

/** The individual awards of a page at a glance: each kind with how many times it was won, the finest kind first. */
export function AwardChips({ kinds }: { kinds: AwardKind[] }) {
  const { text, languageTag } = useStreamLocale()
  if (!kinds.length) return null
  return (
    <ul className="pf-award-chips" aria-label={text("Giải cá nhân", "Individual awards")}>
      {kinds.map(({ kind, name, count }) => (
        <li key={kind}>
          {text(...name)}
          {count > 1 && <b>×{count.toLocaleString(languageTag)}</b>}
        </li>
      ))}
    </ul>
  )
}
