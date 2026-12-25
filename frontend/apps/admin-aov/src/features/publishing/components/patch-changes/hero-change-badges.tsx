import { type ComponentType } from "react"
import { Ellipsis } from "lucide-react"
import { changeKindIcons } from "@aov/ui/components/change-kind-icons"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@aov/ui/components/tooltip"
import { changeTone, useChangeColors } from "./change-color-preferences"

export type ChangeKind = "BUFF" | "NERF" | "ADJUSTMENT" | "REWORK" | "FIX" | "RELEASE" | "OTHER"
type KindStyle = {
  label: string
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
}
const kindStyles: Record<ChangeKind, KindStyle> = {
  BUFF: {
    label: "Tăng sức mạnh",
    icon: changeKindIcons.BUFF,
  },
  NERF: {
    label: "Giảm sức mạnh",
    icon: changeKindIcons.NERF,
  },
  ADJUSTMENT: {
    label: "Điều chỉnh",
    icon: changeKindIcons.ADJUSTMENT,
  },
  REWORK: {
    label: "Làm lại",
    icon: changeKindIcons.REWORK,
  },
  FIX: { label: "Sửa lỗi", icon: changeKindIcons.FIX },
  RELEASE: { label: "Ra mắt", icon: changeKindIcons.ADDED },
  OTHER: { label: "Khác", icon: Ellipsis },
}

export function normalizeChangeKind(kind: string): ChangeKind {
  if (kind === "ADJUST") return "ADJUSTMENT"
  if (kind === "BUG_FIX") return "FIX"
  return Object.hasOwn(kindStyles, kind) ? (kind as ChangeKind) : "OTHER"
}

export function curatedChangeKinds(kinds: readonly string[]): ChangeKind[] {
  const selected = new Set(kinds.map(normalizeChangeKind))
  return (Object.keys(kindStyles) as ChangeKind[]).filter((kind) => selected.has(kind))
}

export function ChangeKindBadge({
  kind,
  compact = false,
  className = "",
}: {
  kind: string
  compact?: boolean
  className?: string
}) {
  const { colors } = useChangeColors()
  const normalized = normalizeChangeKind(kind)
  const { label, icon: Icon } = kindStyles[normalized]
  return (
    <span
      data-change-kind={normalized}
      title={normalized === "OTHER" && kind !== "OTHER" ? `${label} · ${kind}` : label}
      className={`type-label inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border ${compact ? "size-7" : "px-2 py-1"} ${changeTone(normalized, colors)} ${className}`}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={compact ? "sr-only" : ""}>{label}</span>
    </span>
  )
}

/** A line labelled the opposite of what its numbers did, so an editor can correct the label. */
export function KindMismatchNote({ storedKind, effect }: { storedKind: string; effect: "BUFF" | "NERF" }) {
  const stored = kindStyles[normalizeChangeKind(storedKind)].label
  return (
    <span
      role="note"
      className="type-meta inline-flex items-center gap-1 text-(--aov-warning)"
      title={`Nhãn đang ghi "${stored}" nhưng số liệu cho thấy "${kindStyles[effect].label}".`}
    >
      Nhãn ghi "{stored}", số liệu ngược lại
    </span>
  )
}

export function ChangeKindBadges({
  kinds,
  compact = false,
  maxVisible = 3,
  emptyLabel = "Chưa có thay đổi gameplay",
}: {
  kinds: readonly string[]
  compact?: boolean
  maxVisible?: number
  emptyLabel?: string
}) {
  const ordered = curatedChangeKinds(kinds)
  const unknown = kinds.filter((kind) => normalizeChangeKind(kind) === "OTHER" && kind !== "OTHER")
  const visible = ordered.slice(0, Math.max(1, maxVisible))
  const remaining = ordered.slice(visible.length)
  if (!ordered.length) return <span className="text-xs text-muted-foreground">{emptyLabel}</span>
  return (
    <TooltipProvider>
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {visible.map((kind) => (
          <Tooltip key={kind}>
            <TooltipTrigger asChild>
              <span>
                <ChangeKindBadge kind={kind === "OTHER" && unknown.length ? unknown[0] : kind} compact={compact} />
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {kindStyles[kind].label}
              {kind === "OTHER" && unknown.length ? ` · ${unknown.join(", ")}` : ""}
            </TooltipContent>
          </Tooltip>
        ))}
        {remaining.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                title={remaining.map((kind) => kindStyles[kind].label).join(", ")}
                className="inline-flex size-7 items-center justify-center rounded-md border text-xs text-muted-foreground"
              >
                +{remaining.length}
                <span className="sr-only">: {remaining.map((kind) => kindStyles[kind].label).join(", ")}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{remaining.map((kind) => kindStyles[kind].label).join(", ")}</TooltipContent>
          </Tooltip>
        )}
      </span>
    </TooltipProvider>
  )
}
