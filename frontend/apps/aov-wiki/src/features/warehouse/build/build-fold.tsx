import { useId, useState, type ReactNode } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import "./build-fold.css"

/** Which lines of a list are open, by their keys, each on its own or all at once. */
export function useFolds(keys: readonly string[]) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const all = keys.every((key) => opened.has(key))
  return {
    all,
    /** One line alone needs no way to open them all. */
    several: keys.length > 1,
    toggleAll: () => setOpened(new Set(all ? [] : keys)),
    /** What a line's `Fold` takes. */
    line: (key: string) => ({
      open: opened.has(key),
      onToggle: () => {
        const next = new Set(opened)
        if (!next.delete(key)) next.add(key)
        setOpened(next)
      },
    }),
  }
}

/** The name of a list of lines, which opens or closes them all; the arrows at its end stand over those of the lines. */
export function FoldHead({ title, folds }: { title: string; folds: ReturnType<typeof useFolds> }) {
  const text = useWikiText()
  if (!folds.several) return title
  const action = folds.all ? text("Thu gọn tất cả", "Collapse all") : text("Mở rộng tất cả", "Expand all")
  return (
    <WikiTip title={action}>
      <button type="button" className="wiki-build-fold-head" aria-expanded={folds.all} onClick={folds.toggleAll}>
        {title}
        <span className="sr-only">: {action}</span>
        <WikiIcon name="unfold" size={16} />
      </button>
    </WikiTip>
  )
}

/** A line that opens what stands behind it. It takes a press anywhere but on its hint, a button of its own. */
export function Fold({
  icon,
  name,
  hint,
  end,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode
  name: ReactNode
  hint?: ReactNode
  /** What the line says at its end, before the arrow. */
  end: ReactNode
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <>
      <div className="wiki-build-stat" data-open={open || undefined}>
        {icon}
        <button
          type="button"
          className="wiki-build-stat-name"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
        >
          {name}
        </button>
        {hint}
        <span className="wiki-build-stat-end">{end}</span>
        <WikiIcon name="chevron" size={14} />
      </div>
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </>
  )
}
