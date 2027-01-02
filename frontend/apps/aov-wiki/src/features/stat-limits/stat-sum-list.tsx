import { useWikiText } from "../../context/wiki-context"
import type { StatSum } from "../../lib/stat-limits/stat-sums"
import { LimitLines } from "./limit-board"
import "./stat-sum-list.css"

/** How the same stat from several places adds up, a question to a part. */
export function StatSumList({ sums, target }: { sums: readonly StatSum[]; target?: string }) {
  const text = useWikiText()
  return (
    <ul className="wiki-limit-sums">
      {sums.map(({ id, title, lines }) => (
        <li key={id} id={id} data-current={target === id || undefined}>
          <h3>{text(...title)}</h3>
          <LimitLines lines={lines} />
        </li>
      ))}
    </ul>
  )
}
