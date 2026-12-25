import { useState } from "react"
import { Link } from "react-router"
import { Check } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { tournamentError } from "@/features/tournaments/api/tournament-api"
import { Chip } from "./parts"
import { SheetSection } from "./side-sheet"
import type { WaitingWork, Way } from "./use-waiting-work"

const SHOWN = 6

/** Everything that still has to be done in the tournament, each with what is done about it. */
export function DataChecksPanel({ work }: { work: WaitingWork }) {
  const [all, setAll] = useState(false)
  const { rows, checking, busy, error } = work
  return (
    <SheetSection title="Cần làm" meta={rows.length || undefined}>
      {error && (
        <p className="type-body px-5 pb-3 text-destructive" role="alert">
          {tournamentError(error)}
        </p>
      )}
      {!rows.length && (
        <p className="type-body flex items-center gap-2 px-5 pb-3 text-muted-foreground">
          {!checking && <Check className="size-4 text-(--aov-success)" aria-hidden />}
          {checking ? "Đang kiểm tra…" : "Không còn việc nào đang chờ."}
        </p>
      )}
      <ul className="pb-2 empty:hidden">
        {(all ? rows : rows.slice(0, SHOWN)).map(({ key, title, detail, ways, required }) => (
          <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2">
            <span className="min-w-60 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="type-body">{title}</span>
                {required && <Chip tone="warn">Cần để xuất bản</Chip>}
              </span>
              <span className="type-meta block">{detail}</span>
            </span>
            {ways.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {ways.map((way) => (
                  <WayButton key={way.label} way={way} busy={busy} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && (
        <button type="button" className="type-body w-full px-5 py-2 text-left underline" onClick={() => setAll(!all)}>
          {all ? "Thu gọn" : `Xem thêm ${rows.length - SHOWN} việc`}
        </button>
      )}
    </SheetSection>
  )
}

/** Does something about what waits, or leads to where it is done. */
export function WayButton({ way, busy }: { way: Way; busy?: boolean }) {
  if ("to" in way)
    return (
      <Button asChild variant="outline" size="sm">
        <Link to={way.to}>{way.label}</Link>
      </Button>
    )
  return (
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={way.run}>
      {way.label}
    </Button>
  )
}
