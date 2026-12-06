import "./draft-marks.css"

/**
 * The marks a draft wears in every app, so Admin records a draft the way Stream shows it.
 *
 * `BAN_FACE` goes on the element that frames a banned hero's picture: the picture turns grey and dim; pointed at, the
 * hero comes back to colour. The face wears no sign of its own: the group it stands in (a tray, a row, the heading of a
 * list) carries `BanSign` once for all its bans. With `data-empty` the frame keeps its place in a dashed line, for a ban
 * nobody made or nobody saw.
 */
export const BAN_FACE = "aov-ban"

/** The class of `BanSign`, for a place that sets its colour through `--aov-ban-sign`. */
export const BAN_SIGN = "aov-ban-sign"

/** The red "no" sign a group of bans carries once, at its head. It says nothing to screen readers: the group does. */
export function BanSign({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className ? `${BAN_SIGN} ${className}` : BAN_SIGN}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m5 5 14 14m2-7a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
    </svg>
  )
}

/**
 * `DRAFT_ROW` goes on a row of one side's turns. Where both sides stand side by side, as a broadcast shows them, the
 * row of the side on the right takes `data-mirrored`: its first turn stands at the outer edge and its turns read from
 * right to left. The document keeps the order of the turns, so the keyboard and screen readers follow the turns.
 */
export const DRAFT_ROW = "aov-draft-row"
