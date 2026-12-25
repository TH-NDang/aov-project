import type { ComponentProps } from "react"
import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import { useWikiContext } from "../../context/wiki-context"
import "./patch-kind.css"

function KindWords({ kind, count, size }: { kind: string; count?: number; size: number }) {
  const { locale } = useWikiContext()
  return (
    <>
      <ChangeKindMark kind={kind} size={size} />
      {changeKindLabel(kind, locale)}
      {count !== undefined && <small>{count}</small>}
    </>
  )
}

/** The colour the name of a kind is written in; what a patch takes away is grey, as it is on the page. */
const toneOf = (kind: string) => (kind === "REMOVED" ? "gone" : changeKindTone(kind))

/** A kind of change by its mark and its full name, in its colour, with how many entries it covers. */
export function PatchKind({ as: Tag = "span", kind, count }: { as?: "span" | "h4"; kind: string; count?: number }) {
  return (
    <Tag className="wiki-patch-kind" data-tone={toneOf(kind)}>
      <KindWords kind={kind} count={count} size={20} />
    </Tag>
  )
}

/** The same as a button over a list: it leaves only its own kind there. */
export function PatchKindChoice({
  kind,
  count,
  ...props
}: { kind: string; count: number } & Omit<ComponentProps<"button">, "type" | "className" | "children">) {
  return (
    <button {...props} type="button" className="wiki-patch-kind" data-choice data-tone={toneOf(kind)}>
      <KindWords kind={kind} count={count} size={18} />
    </button>
  )
}
