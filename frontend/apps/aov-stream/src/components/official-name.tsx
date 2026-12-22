import type { ReactNode } from "react"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { useStreamLocale } from "./stream-locale"
import "./official-name.css"

/** The letters that keep the mark beside them; the word they end may still break where it has no room. */
const KEPT = 2

/**
 * A page's name with the mark of its verified representative and what else follows it, such as a flag: they stay on
 * the line the name ends on, so a long name never leaves them alone on a line of their own.
 */
export function OfficialName({ name, official, tail }: { name: string; official: boolean; tail?: ReactNode }) {
  const { text } = useStreamLocale()
  if (!official && !tail) return name
  const letters = [...name]
  return (
    <>
      {letters.slice(0, -KEPT).join("")}
      <span className="on-last">
        {letters.slice(-KEPT).join("")}
        {official && <OfficialBadge label={text("Đại diện đã xác minh", "Verified representative")} />}
        {tail}
      </span>
    </>
  )
}
