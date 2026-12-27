import type { ReactNode } from "react"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { cutByDay, type DayPart } from "../../../lib/account-model"
import "./day-parts.css"

const names: Record<DayPart, readonly [string, string]> = {
  today: ["Hôm nay", "Today"],
  yesterday: ["Hôm qua", "Yesterday"],
  earlier: ["Trước đó", "Earlier"],
}

/** A list by time under Today, Yesterday and Earlier, the reader's own days; `children` draws the lines of one part. */
export function DayParts<T>({
  items,
  at,
  children,
}: {
  items: readonly T[]
  at: (item: T) => string
  children: (items: T[]) => ReactNode
}) {
  const { text } = useStreamLocale()
  const timeZone = useUserTimeZone()
  return cutByDay(items, at, Date.now(), timeZone).map((part) => (
    <section key={`${part.day}-${at(part.items[0]!)}`} className="dp" aria-label={text(...names[part.day])}>
      <h3>{text(...names[part.day])}</h3>
      {children(part.items)}
    </section>
  ))
}
