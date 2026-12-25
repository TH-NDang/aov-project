import type { HTMLAttributes, ReactNode } from "react"

/** A panel in the Wiki's game frame (`src/styles/game-frame.css`): cut corners, one quiet grey line, a flat panel. */
export function GameFrame({
  as: Tag = "div",
  selected = false,
  hover = false,
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: "div" | "li" | "nav" | "section"
  /** Brightens the line and tints the panel, for the chosen one of several frames. */
  selected?: boolean
  /** Brightens the line under the pointer, for a frame that can be pressed. */
  hover?: boolean
  children?: ReactNode
}) {
  return (
    <Tag
      {...rest}
      className={`wiki-frame ${hover ? "wiki-frame-hover" : ""} ${className}`}
      data-selected={selected || undefined}
    >
      {children}
    </Tag>
  )
}
