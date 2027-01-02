import type { ComponentProps, CSSProperties, ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { Tip } from "../../../components/stream-tip"
import { useWatch } from "../../../components/use-watch"
import "./watch-icon.css"

type Press = Omit<ComponentProps<"button">, "children" | "type" | "title" | "aria-label">

/**
 * A round button of the room, which says its name when pointed at; with `words` the name stands in it. `shortcut` is
 * the key that does the same.
 */
export function RoomIcon({
  icon,
  label,
  size = 18,
  shortcut,
  words = false,
  className,
  ...button
}: Press & { icon: StreamIconName; label: string; size?: number; shortcut?: string; words?: boolean }) {
  const keys = useWatch((view) => view.keys)
  const said = shortcut && keys ? `${label} (${shortcut})` : label
  const press = (
    <button
      type="button"
      {...button}
      className={["tn-room-icon", className].filter(Boolean).join(" ")}
      aria-label={words ? undefined : label}
      data-words={words || undefined}
    >
      <StreamIcon name={icon} size={size} />
      {words && <span>{label}</span>}
    </button>
  )
  return words ? (
    press
  ) : (
    <Tip label={said} quiet={!!button["aria-expanded"]}>
      {press}
    </Tip>
  )
}

/** The round buttons at the end of a line, whose signs keep to the margin. */
export function RoomEnds({ children }: { children: ReactNode }) {
  return <span className="tn-room-ends">{children}</span>
}

/**
 * What can be done now, in words: going on past what is on (`skip`), staying with it (`stay`), or another thing. `note`
 * says what is on or how long it lasts, in small words under them.
 */
export function RoomPress({
  kind,
  note,
  children,
  ...button
}: Omit<ComponentProps<"button">, "type" | "className"> & { kind?: "skip" | "stay"; note?: ReactNode }) {
  return (
    <button type="button" {...button} className={kind ? `tn-room-press tn-room-${kind}` : "tn-room-press"}>
      {note ? (
        <span className="tn-room-press-words">
          {children}
          <small>{note}</small>
        </span>
      ) : (
        children
      )}
      {kind === "skip" && <StreamIcon name="skip" size={15} />}
    </button>
  )
}

type Way = { onClick: () => void } | { to: string; state?: unknown } | { href: string }

/**
 * The one thing to do next. `note` says when or how long, and `done` how much of a count has passed, which fills a line
 * along its foot.
 */
export function RoomGo({
  icon,
  note,
  done,
  children,
  ...way
}: Way & { icon: StreamIconName; note?: string | null; done?: number; children: ReactNode }) {
  const inside = (
    <>
      <StreamIcon name={icon} size={16} />
      <span>{children}</span>
      {note && <small>{note}</small>}
      {"href" in way && <StreamIcon name="external" size={14} />}
    </>
  )
  if ("to" in way)
    return (
      <Link className="tn-room-go" to={way.to} state={way.state}>
        {inside}
      </Link>
    )
  if ("href" in way)
    return (
      <a className="tn-room-go" href={way.href} target="_blank" rel="noreferrer noopener">
        {inside}
      </a>
    )
  return (
    <button
      type="button"
      className="tn-room-go"
      data-counting={done != null || undefined}
      style={done != null ? ({ "--done": done } as CSSProperties) : undefined}
      onClick={way.onClick}
    >
      {inside}
    </button>
  )
}
