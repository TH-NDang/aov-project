import type { ReactNode } from "react"
import { cn } from "@aov/ui/lib/utils"

/**
 * Text that opens its own field when it is clicked. It is a shortcut to the pencil of its part, which is what the
 * keyboard and a screen reader use, so it is not a button of its own.
 */
export function EditOnClick({
  onEdit,
  className,
  children,
}: {
  /** None while the text cannot be edited. */
  onEdit?: () => void
  className?: string
  children: ReactNode
}) {
  if (!onEdit) return <div className={className}>{children}</div>
  return (
    <div
      data-edit-on-click
      title="Bấm để sửa"
      className={cn("cursor-text rounded-md outline-offset-4 outline-border hover:outline-1", className)}
      onClick={(event) => {
        // A link inside keeps working, and so does selecting the text to copy it.
        if ((event.target as Element).closest("a, button") || window.getSelection()?.toString()) return
        onEdit()
      }}
    >
      {children}
    </div>
  )
}
