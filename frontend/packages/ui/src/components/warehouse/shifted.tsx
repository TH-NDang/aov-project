import type { ReactNode } from "react"
import { shiftTone, type StatShift } from "@aov/ui/lib/stat-shifts"
import { cn } from "@aov/ui/lib/utils"
import { useWarehouseText } from "./warehouse-view"

/** A value with the one it took the place of struck beside it. */
export function Shifted({ was, children }: { was: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <s className="font-normal text-muted-foreground">{was}</s>
      <span>{children}</span>
    </span>
  )
}

/** The figure of a stat line, with the figure before it when a version changed it, in the colour of its direction. */
export function ShiftedFigure<S extends { value: number }>({
  line,
  format,
}: {
  line: StatShift<S>
  format: (stat: S) => string
}) {
  const tone = shiftTone(line)
  if (line.removed) return <s className="font-normal text-muted-foreground">{format(line.stat)}</s>
  if (line.was === undefined) return format(line.stat)
  return (
    <Shifted was={format({ ...line.stat, value: line.was })}>
      <span data-shift={tone} className={cn(tone === "up" ? "text-(--aov-danger)" : "text-(--aov-success)")}>
        {format(line.stat)}
      </span>
    </Shifted>
  )
}

/** The name of a stat line: struck once a version took the stat off, tagged when it brought it. */
export function ShiftedName({ line, children }: { line: StatShift<{ value: number }>; children: ReactNode }) {
  const t = useWarehouseText()
  if (line.removed) return <s className="text-muted-foreground">{children}</s>
  return (
    <>
      {children}
      {line.added && (
        <span className="ml-1.5 rounded bg-(--aov-info-soft) px-1.5 text-xs font-medium text-(--aov-info)">
          {t("Mới", "New")}
        </span>
      )}
    </>
  )
}
