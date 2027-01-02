import { Link } from "react-router"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { TERM_ITEM_FILTERS } from "@aov/ui/lib/hero-stat-terms"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { limitFigure, type LimitLine, type StatLimit } from "../../lib/stat-limits/stat-limits"
import { warehousePath } from "../../lib/wiki-catalog"
import { LimitWords } from "./limit-words"
import "./limit-board.css"

/** The figure of a limit, such as "200%" or "800", under what it is. */
function LimitFigure({ limit }: { limit: StatLimit }) {
  const text = useWikiText()
  const figures = [
    limit.most !== undefined && { name: text("Tối đa", "Most"), value: limit.most },
    limit.least !== undefined && { name: text("Thấp nhất", "Least"), value: limit.least },
  ].filter((figure) => figure !== false)
  if (!figures.length) return <p className="wiki-limit-none">{text("Chưa thấy giới hạn", "No limit found")}</p>
  return (
    <dl className="wiki-limit-figures">
      {figures.map(({ name, value }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{limitFigure(value, limit.percent)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Short lines under each other, each a sentence or two. */
export function LimitLines({ lines }: { lines: readonly LimitLine[] }) {
  return (
    <ul className="wiki-limit-lines">
      {lines.map((line) => (
        <li key={line.words[1]}>
          <LimitWords line={line} />
        </li>
      ))}
    </ul>
  )
}

/** How far each stat goes, one under the other: the stat, its figure, then what to know of it. */
export function LimitBoard({ limits, target }: { limits: readonly StatLimit[]; target?: string }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  return (
    <ul className="wiki-limit-board">
      {limits.map((limit) => {
        const Icon = gameplayIcons[limit.icon]
        // A row of several stats links to their items only when one filter lists them all.
        const [filter, ...others] = new Set(limit.terms.map((term) => TERM_ITEM_FILTERS[term]))
        return (
          <li key={limit.id} id={limit.id} data-current={target === limit.id || undefined}>
            <div className="wiki-limit-stat">
              <Icon size={28} />
              <div>
                <h3>{text(...limit.name)}</h3>
                {filter && !others.length && (
                  <Link to={href(`${warehousePath("items")}?${new URLSearchParams({ stats: filter })}`)}>
                    {text("Xem trang bị", "See items")}
                  </Link>
                )}
              </div>
            </div>
            <LimitFigure limit={limit} />
            <LimitLines lines={limit.lines} />
          </li>
        )
      })}
    </ul>
  )
}
