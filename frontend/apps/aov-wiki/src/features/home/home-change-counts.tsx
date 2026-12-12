import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import { useWikiContext } from "../../context/wiki-context"
import "./home-change-counts.css"
import { WikiTip } from "../../components/wiki-tip"

/** How many heroes the version in force changed in each way, as the change marks with a number: ▲ 5 ▼ 1. */
export function HomeChangeCounts({ tally }: { tally: [kind: string, count: number][] }) {
  const { locale } = useWikiContext()
  if (!tally.length) return null
  const label = tally.map(([kind, count]) => `${count} ${changeKindLabel(kind, locale)}`).join(", ")
  return (
    <WikiTip title={label}>
      <span className="wiki-home-change-counts" role="img" aria-label={label}>
        {tally.map(([kind, count]) => (
          <span key={kind}>
            <ChangeKindMark kind={kind} size={18} />
            {count.toLocaleString(locale)}
          </span>
        ))}
      </span>
    </WikiTip>
  )
}
