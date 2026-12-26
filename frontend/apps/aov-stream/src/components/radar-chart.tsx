import type { Told } from "../lib/score-words"
import { LEVELS } from "../lib/peer-places"
import { Tip } from "./stream-tip"
import "./radar-chart.css"

/** One axis of the chart: its name, what is said where it is pointed at, and whether it stands back from the others. */
export type RadarAxis = { key: string; name: string; told: Told | null; quiet?: boolean }
/** How far out a shape reaches on each axis, from 1 in the middle to 10 at the rim; null leaves the axis out. */
export type RadarShape = (number | null)[]

type Size = "small" | "medium" | "large"
/** Width and radius in pixels: the words round the chart keep their size, so it is drawn for its place, not scaled. */
const SIZES: Record<Size, { width: number; radius: number }> = {
  small: { width: 208, radius: 50 },
  medium: { width: 296, radius: 86 },
  large: { width: 348, radius: 108 },
}
/** Room over and under the rim for the names. */
const ABOVE = 24
const BELOW = 22

/** Where a name stands against the end of its axis: over the upper ones, under the lower ones, clear of the rim. */
function namePlace(angle: number) {
  const [x, y] = [Math.cos(angle), Math.sin(angle)]
  if (Math.abs(x) < 0.01) return { dx: 0, dy: y < 0 ? -9 : 18, anchor: "middle" } as const
  if (Math.abs(y) < 0.01) return { dx: x > 0 ? 8 : -8, dy: 4, anchor: x > 0 ? "start" : "end" } as const
  if (y < 0) return { dx: x > 0 ? -4 : 4, dy: -11, anchor: x > 0 ? "start" : "end" } as const
  return { dx: x > 0 ? 6 : -6, dy: 18, anchor: "middle" } as const
}

/** Which line of the chart is whose: the shape in view, the one over it, and the ring of the middle. */
export function RadarKey({ own, other, middle }: { own: string; other: string; middle: string }) {
  return (
    <ul className="radar-key">
      <li data-kind="own">{own}</li>
      <li data-kind="other">{other}</li>
      <li data-kind="middle">{middle}</li>
    </ul>
  )
}

/**
 * Five to eight figures of one player or team as a shape: each axis runs from the last of those compared, near the middle,
 * to the first of them, at the rim, so the shape tells at a glance where they lead and where they lag. The dashed ring
 * is the middle of the field. `other` is a second shape over it. Pointing at an axis tells its figure.
 */
export function RadarChart({
  axes,
  shape,
  other = null,
  size = "large",
  label,
}: {
  axes: RadarAxis[]
  shape: RadarShape
  other?: RadarShape | null
  size?: Size
  /** The whole chart in words, for those who do not see it. */
  label: string
}) {
  const { width, radius } = SIZES[size]
  const [cx, cy] = [width / 2, radius + ABOVE]
  const angles = axes.map((_, index) => (index * 2 * Math.PI) / axes.length - Math.PI / 2)
  const at = (level: number, index: number) => {
    const reach = (level / LEVELS.most) * radius
    return [cx + reach * Math.cos(angles[index]!), cy + reach * Math.sin(angles[index]!)] as const
  }
  const ring = (level: number) => angles.map((_, index) => at(level, index).join(",")).join(" ")
  const ends = (levels: RadarShape) => levels.flatMap((level, index) => (level == null ? [] : [at(level, index)]))
  const drawn = (levels: RadarShape, kind: "own" | "other") => (
    <g className="radar-shape" data-kind={kind}>
      <polygon points={ends(levels).join(" ")} />
      {size !== "small" && ends(levels).map(([x, y], index) => <circle key={index} cx={x} cy={y} r={4} />)}
    </g>
  )
  return (
    <svg
      className="radar"
      width={width}
      height={Math.ceil(cy + radius * Math.max(...angles.map(Math.sin)) + BELOW)}
      role="img"
      aria-label={label}
    >
      <polygon className="radar-rim" points={ring(LEVELS.most)} />
      {angles.map((_, index) => {
        const [x, y] = at(LEVELS.most, index)
        return <line key={index} className="radar-spoke" x1={cx} y1={cy} x2={x} y2={y} />
      })}
      <polygon className="radar-middle" points={ring((LEVELS.least + LEVELS.most) / 2)} />
      {other && drawn(other, "other")}
      {drawn(shape, "own")}
      {axes.map(({ key, name, told, quiet }, index) => {
        const [x, y] = at(LEVELS.most, index)
        const { dx, dy, anchor } = namePlace(angles[index]!)
        // The outer half of the axis answers the pointer with the name, however far out the shape reaches.
        const [ex, ey] = at(LEVELS.most / 2, index)
        return (
          // The tip opens away from the chart and stays over it, clear of what stands beside.
          <Tip
            key={key}
            label={told?.label}
            line={told?.line}
            side={y > cy ? "bottom" : "top"}
            align={dx === 0 ? "center" : x > cx ? "end" : "start"}
          >
            <g className="radar-axis" data-quiet={quiet || undefined}>
              <line x1={ex} y1={ey} x2={x + dx} y2={y + dy / 2} />
              <text x={x + dx} y={y + dy} textAnchor={anchor}>
                {name}
              </text>
            </g>
          </Tip>
        )
      })}
    </svg>
  )
}
