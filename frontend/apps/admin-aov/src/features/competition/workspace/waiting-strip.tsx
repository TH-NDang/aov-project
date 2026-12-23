import { ChevronRight, CircleAlert } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { WayButton } from "./data-checks-panel"
import type { Workspace } from "./parts"
import { useGamePublishing } from "./use-game-publishing"
import type { WaitingRow, WaitingWork } from "./use-waiting-work"
import "./waiting-strip.css"

/** How many of the things that wait stand on the line; a narrower page keeps fewer. */
const SHOWN = 3

/**
 * What waits in the tournament, on one line over every tab, each done from here with one press. What does not fit, or
 * has more than one way out, waits in the list the line ends with.
 */
export function WaitingStrip({ ws, work }: { ws: Workspace; work: WaitingWork }) {
  const { ready, failures, run, busy, start, label } = useGamePublishing(ws)
  const openAll = () => ws.go("publish")
  const games: WaitingRow[] = []
  if (failures.length)
    games.push({
      key: "refused",
      title: `${failures.length} ván không xuất bản được`,
      detail: "Mở để xem lý do của từng ván",
      ways: [{ label: "Xem lý do", run: openAll }],
    })
  if (ws.access.canPublish && (ready.length || run.running?.batch === "ready"))
    games.push({
      key: "ready",
      title: `${ready.length} ván đủ dữ liệu`,
      detail: "Đã ghi đủ mục và chưa lên trang công khai",
      ways: [{ label: label("ready", `Xuất bản ${ready.length} ván`), run: () => void start("ready", ready) }],
    })
  // The scores of the matches just played come first, then the games they left.
  const first = work.rows.slice(0, work.rows.findIndex((row) => row.key === "results") + 1)
  const rows = [...first, ...games, ...work.rows.filter((row) => !first.includes(row))]
  if (!rows.length) return null
  return (
    <section className="wst" aria-label="Việc đang chờ">
      <CircleAlert className="wst-sign" aria-hidden />
      <ul>
        {rows.slice(0, SHOWN).map((row) => (
          <li key={row.key} title={row.detail}>
            <span className="type-body">{row.title}</span>
            <WayButton
              way={row.ways.length === 1 ? row.ways[0]! : { label: "Xem", run: openAll }}
              busy={row.key === "ready" ? busy : work.busy}
            />
          </li>
        ))}
      </ul>
      {rows.length > 1 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-haspopup="dialog"
          aria-label={`Xem cả ${rows.length} việc đang chờ`}
          onClick={openAll}
        >
          <span className="wst-all">Cả {rows.length} việc</span>
          <span className="wst-more">+{rows.length - 1}</span>
          <ChevronRight aria-hidden />
        </Button>
      )}
    </section>
  )
}
