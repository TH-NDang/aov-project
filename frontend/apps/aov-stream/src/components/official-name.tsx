import type { ReactNode } from "react"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import type { Official } from "../lib/official"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./official-name.css"

/** What the mark stands for and who vouches for it, in Vietnamese and in English. */
const WORDS: Record<Official, { label: [string, string]; line: [string, string] }> = {
  CHANNEL: {
    label: ["Kênh chính thức", "Official channel"],
    line: ["Do chính tổ chức này vận hành", "Run by the organization itself"],
  },
  PAGE: {
    label: ["Trang chính chủ", "Official page"],
    line: ["Người đại diện đã được xác minh", "Its representative is verified"],
  },
}

/** The official mark, which says in a tip what it stands for: on hover, or on a tap where it is not part of a link. */
export function OfficialMark({ official }: { official: Official }) {
  const { text } = useStreamLocale()
  const { label, line } = WORDS[official]
  return (
    <Tip label={text(...label)} line={text(...line)}>
      <span className="official-mark" role="img" aria-label={text(...label)}>
        <OfficialBadge bare />
      </span>
    </Tip>
  )
}

/** The letters that keep the mark beside them; the word they end may still break where it has no room. */
const KEPT = 2

/**
 * A page's name with its official mark and what else follows it, such as a flag: they stay on the line the name ends
 * on, so a long name never leaves them alone on a line of their own.
 */
export function OfficialName({ name, official, tail }: { name: string; official: Official | null; tail?: ReactNode }) {
  if (!official && !tail) return name
  const letters = [...name]
  return (
    <>
      {letters.slice(0, -KEPT).join("")}
      <span className="on-last">
        {letters.slice(-KEPT).join("")}
        {official && <OfficialMark official={official} />}
        {tail}
      </span>
    </>
  )
}
