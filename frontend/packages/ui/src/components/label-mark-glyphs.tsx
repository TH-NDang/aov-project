import { useId, type ReactNode } from "react"

/** The pictures a short label can wear, each drawn for one idea so it is told apart without its word. */
export type LabelMarkGlyph =
  | "victory"
  | "defeat"
  | "star"
  | "medal"
  | "crown"
  | "format"
  | "armband"
  | "live"
  | "tier"
  | "sparkle"
  | "flask"
  | "level"
  | "hourglass"

/** The points of a star of `points` tips around (cx, cy), the first tip at `rotation` degrees. */
function starPoints(cx: number, cy: number, points: number, outer: number, inner: number, rotation = -90) {
  return Array.from({ length: points * 2 }, (_, index) => {
    const radius = index % 2 ? inner : outer
    const angle = ((rotation + (180 / points) * index) * Math.PI) / 180
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`
  }).join(" ")
}

const BURST = starPoints(16, 16, 10, 15.6, 10.6, -81)
const STAR = starPoints(16, 16.6, 5, 10.2, 4.4)
const MEDAL_STAR = starPoints(16, 16.5, 5, 5.2, 2.2)
const SPARKLE = starPoints(14.5, 17.5, 4, 12.6, 3.3)
const SPARKLE_SMALL = starPoints(25.2, 6.6, 4, 5, 1.5)

/** One feather of the winner's wings; the three of a wing grow lower and shorter. */
const feather = (index: number) =>
  `M17.5 ${9 + index * 4.2} C 22 ${6.5 + index * 4.4}, 27 ${4.5 + index * 4.6}, ${31.2 - index * 1.8} ${3.2 + index * 5.1} C 28 ${8.2 + index * 4.4}, 23 ${11.4 + index * 4}, 18.6 ${12.6 + index * 4} Z`

/**
 * The two halves of a flat-topped shield split down a crack, each drawn from the top of the crack round its own side,
 * and the inner line of each half's rim.
 */
const SHIELD_CRACK = "L17 23.8 14.9 19.4 17.7 14 14.6 9.4Z"
const SHIELD_HALVES = [
  {
    half: `M16.6 4.6H4.6V14.4C4.6 21.2 9.4 26.2 16 29.4${SHIELD_CRACK}`,
    rim: "M14.4 7.2H7.2V14.4C7.2 19.6 10.6 23.6 15.2 26.2",
  },
  {
    half: `M16.6 4.6H27.4V14.4C27.4 21.2 22.6 26.2 16 29.4${SHIELD_CRACK}`,
    rim: "M18.8 7.2H24.8V14.4C24.8 19.6 21.4 23.6 16.8 26.2",
  },
]

/**
 * A short label's picture in a 32 box: the tone's metal (its colours come from the mark around it as CSS variables),
 * a dark outline, and for the honours a burst of light behind. `figure` is the number or letter some pictures carry,
 * such as the 5 of BO5, the S of a tier or the 20 of a pass level.
 */
export function LabelMarkGlyphArt({ glyph, figure, size }: { glyph: LabelMarkGlyph; figure?: string; size: number }) {
  const id = `lm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const fill = `url(#${id}f)`
  const outline = {
    stroke: "var(--mark-ink)",
    strokeWidth: 1.5,
    strokeLinejoin: "round",
    paintOrder: "stroke",
  } as const
  const burst = <polygon points={BURST} fill={`url(#${id}b)`} />
  const lettered = (x: number, y: number, fontSize: number, color: string, text = figure) => (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontWeight={700}
      fontSize={fontSize}
      fill={color}
      transform={`skewX(-10) translate(${(y * Math.tan(Math.PI / 18)).toFixed(2)} 0)`}
    >
      {text}
    </text>
  )
  const art: Record<LabelMarkGlyph, ReactNode> = {
    victory: (
      <>
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "matrix(-1 0 0 1 32 0)" : undefined}>
            {[0, 1, 2].map((index) => (
              <path key={index} d={feather(index)} fill={fill} {...outline} strokeWidth={1.1} />
            ))}
          </g>
        ))}
        <path d="M8.6 6.4h6.2l2.6 11.6 5-11.6h6.1L18.3 27h-5.6z" fill={fill} {...outline} />
      </>
    ),
    // The loser's shield, split down a crack, its halves coming apart.
    defeat: (
      <>
        {SHIELD_HALVES.map(({ half, rim }, index) => (
          <g
            key={index}
            transform={index ? "rotate(4 16 29.4) translate(1.1 1)" : "rotate(-3 16 29.4) translate(-0.9 0)"}
          >
            <path d={half} fill={fill} {...outline} />
            <path d={rim} fill="none" stroke="var(--mark-ink)" strokeOpacity=".4" strokeWidth="1" />
          </g>
        ))}
      </>
    ),
    star: (
      <>
        {burst}
        <polygon points={STAR} fill={fill} {...outline} />
      </>
    ),
    medal: (
      <>
        {burst}
        <circle cx="16" cy="16" r="9.6" fill={fill} {...outline} />
        <circle cx="16" cy="16" r="6.7" fill="none" stroke="var(--mark-ink)" strokeOpacity=".55" strokeWidth="1" />
        <polygon points={MEDAL_STAR} fill="var(--mark-ink)" />
      </>
    ),
    crown: (
      <>
        {burst}
        <path d="M6.2 22.8 5 10.6l5.6 4.6L16 6.6l5.4 8.6 5.6-4.6-1.2 12.2z" fill={fill} {...outline} />
        <rect x="6.6" y="22.6" width="18.8" height="3.6" rx="1" fill={fill} {...outline} />
        <circle cx="16" cy="17.4" r="1.9" fill="var(--mark-ink)" />
      </>
    ),
    format: (
      <>
        <path
          d="M16 2 28.6 9v14L16 30 3.4 23V9z"
          fill="var(--aov-mark-plate)"
          stroke={fill}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M6.2 10.6 16 5.2l9.8 5.4" fill="none" stroke="var(--mark-top)" strokeOpacity=".3" strokeWidth="1" />
        <g stroke="var(--mark-ink)" strokeWidth="1.4" paintOrder="stroke">
          {lettered(16, 22.6, 17, fill)}
        </g>
      </>
    ),
    armband: (
      <>
        <path d="M3.5 11.4 28.5 7v14.6l-25 4.4z" fill={fill} {...outline} />
        <path d="M3.5 14.6 28.5 10.2M3.5 22.8l25-4.4" stroke="var(--mark-ink)" strokeOpacity=".35" strokeWidth="1" />
        {lettered(16.4, 21.3, 12.5, "var(--mark-ink)", figure ?? "C")}
      </>
    ),
    live: (
      <>
        <circle cx="16" cy="16" r="5" fill={fill} {...outline} />
        <path
          d="M22.4 9.6a9 9 0 0 1 0 12.8M9.6 9.6a9 9 0 0 0 0 12.8M26.6 5.6a14.6 14.6 0 0 1 0 20.8M5.4 5.6a14.6 14.6 0 0 0 0 20.8"
          fill="none"
          stroke="var(--mark-body)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </>
    ),
    tier: (
      <>
        <path
          d="M3 3.5 7.6 7 12 1l4.4 6L21 3.5V13c0 4.4-3.8 7.7-9 10-5.2-2.3-9-5.6-9-10z"
          transform="translate(4 4.2)"
          fill={fill}
          {...outline}
        />
        {lettered(16, 23, 11.5, "var(--mark-ink)")}
      </>
    ),
    sparkle: (
      <>
        <polygon points={SPARKLE} fill={fill} {...outline} />
        <polygon points={SPARKLE_SMALL} fill={fill} {...outline} strokeWidth={1} />
      </>
    ),
    flask: (
      <>
        <path
          d="M12.4 3.6h7.2M13.6 3.8v7.6L5.4 24.6c-1.1 1.8.2 3.8 2.3 3.8h16.6c2.1 0 3.4-2 2.3-3.8l-8.2-13.2V3.8"
          fill="var(--aov-mark-plate)"
          stroke="var(--mark-ink)"
          strokeWidth="3.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path d="M8.6 19.4h14.8l3 5.2c.6 1-.1 2.2-1.3 2.2H6.9c-1.2 0-1.9-1.2-1.3-2.2z" fill={fill} />
        <path
          d="M12.4 3.6h7.2M13.6 3.8v7.6L5.4 24.6c-1.1 1.8.2 3.8 2.3 3.8h16.6c2.1 0 3.4-2 2.3-3.8l-8.2-13.2V3.8"
          fill="none"
          stroke="var(--mark-body)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="15" cy="15.6" r="1.5" fill="var(--mark-top)" />
        <circle cx="18.2" cy="12.8" r="1" fill="var(--mark-top)" />
      </>
    ),
    level: (
      <>
        <path d="M3.6 5.2 16 1.8l12.4 3.4v13.6L16 30.2 3.6 18.8z" fill={fill} {...outline} />
        <path d="M7 21.6 16 27l9-5.4" fill="none" stroke="var(--mark-ink)" strokeOpacity=".45" strokeWidth="1.2" />
        {lettered(16, 18.2, (figure?.length ?? 0) > 2 ? 9 : 11.6, "var(--mark-ink)")}
      </>
    ),
    hourglass: (
      <>
        <path d="M8 3.6h16M8 28.4h16" stroke="var(--mark-body)" strokeWidth="2.8" strokeLinecap="round" />
        <path
          d="M9.6 5h12.8c0 5.6-3.8 8.6-6.4 11 2.6 2.4 6.4 5.4 6.4 11H9.6c0-5.6 3.8-8.6 6.4-11-2.6-2.4-6.4-5.4-6.4-11z"
          fill="var(--aov-mark-plate)"
          {...outline}
        />
        <path
          d="M12.4 9.4h7.2c-.9 2-2.4 3.2-3.6 4.2-1.2-1-2.7-2.2-3.6-4.2zM11.6 25.6c.6-2.8 2.6-4.4 4.4-5.6 1.8 1.2 3.8 2.8 4.4 5.6z"
          fill={fill}
        />
      </>
    ),
  }
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="aov-mark-glyph">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.08" stopColor="var(--mark-top)" />
          <stop offset="0.5" stopColor="var(--mark-body)" />
          <stop offset="0.95" stopColor="var(--mark-deep)" />
        </linearGradient>
        <radialGradient id={`${id}b`}>
          <stop offset="0.2" stopColor="var(--mark-body)" />
          <stop offset="0.62" stopColor="var(--mark-hot)" />
          <stop offset="1" stopColor="var(--mark-hot)" stopOpacity="0.15" />
        </radialGradient>
      </defs>
      {art[glyph]}
    </svg>
  )
}
