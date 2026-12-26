import type { ComponentProps } from "react"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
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

/** A kind of change by its mark, which alone carries its colour, and its full name, with how many entries it covers. */
export function PatchKind({
  as: Tag = "span",
  kind,
  count,
  lined,
}: {
  as?: "span" | "h3" | "h4"
  kind: string
  count?: number
  /** Whether a line runs on from the name, over entries that stand on no ground of their own. */
  lined?: boolean
}) {
  return (
    <Tag className="wiki-patch-kind" data-large={Tag === "h3" || undefined} data-lined={lined || undefined}>
      <KindWords kind={kind} count={count} size={Tag === "h3" ? 26 : 20} />
    </Tag>
  )
}

/** All that a patch did in one way, on a ground of its own under the name of the kind. */
export function KindZone({
  as,
  kind,
  count,
  className,
  children,
  ...props
}: { as: "h3" | "h4"; kind: string; count: number; className: string } & Omit<ComponentProps<"div">, "className">) {
  return (
    <div {...props} className={`wiki-patch-ground ${className}`}>
      <PatchKind as={as} kind={kind} count={count} />
      {children}
    </div>
  )
}

/** The same as a button over a list: it leaves only its own kind there. */
export function PatchKindChoice({
  kind,
  count,
  ...props
}: { kind: string; count: number } & Omit<ComponentProps<"button">, "type" | "className" | "children">) {
  return (
    <button {...props} type="button" className="wiki-patch-kind" data-choice>
      <KindWords kind={kind} count={count} size={18} />
    </button>
  )
}
