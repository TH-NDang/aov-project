import { useId, type CSSProperties, type ReactNode } from "react"

/** The ranks a skin label can name, lowest first. */
export type SkinRankKey = "a" | "s" | "s-plus" | "ss" | "ss-plus" | "sss" | "sss-plus"

/** The letters the game writes on a rank label. */
export const SKIN_RANK_LETTERS: Record<SkinRankKey, string> = {
  a: "A",
  s: "S",
  "s-plus": "S+",
  ss: "SS",
  "ss-plus": "SS+",
  sss: "SSS",
  "sss-plus": "SSS+",
}

type MarkProps = {
  /** Height of the picture; the rank plate is wider than it is high. */
  size?: number | string
  /** Shown to screen readers; without it the picture is decoration. */
  title?: string
  className?: string
  style?: CSSProperties
}

/** Each rank's plate: its colours from top to bottom, the outline of the letters and the metal of the frame. */
const RANKS: Record<SkinRankKey, { fill: string[]; ink: string; metal: "silver" | "gold"; crown?: true; gem?: true }> =
  {
    a: { fill: ["#43dccb", "#0e7c79"], ink: "#05433f", metal: "silver" },
    s: { fill: ["#a48bff", "#4a2fc2"], ink: "#241064", metal: "silver" },
    "s-plus": { fill: ["#ffb256", "#cf5410"], ink: "#5f2000", metal: "gold" },
    ss: { fill: ["#ffdd6a", "#c48510"], ink: "#553300", metal: "gold" },
    "ss-plus": { fill: ["#ffe066", "#d2301e"], ink: "#5a1100", metal: "gold", gem: true },
    sss: { fill: ["#ff7272", "#a1122c"], ink: "#4a0512", metal: "gold", crown: true },
    "sss-plus": { fill: ["#ff92e2", "#a95dff", "#4c3bff"], ink: "#260b63", metal: "gold", crown: true, gem: true },
  }

/** The colour a rank's plate is filled with at its top, for a line or a glow that goes with the plate. */
export function skinRankTone(rank: SkinRankKey) {
  return RANKS[rank].fill[0]!
}

const METALS = {
  silver: ["#ffffff", "#b9c3d2", "#5f6b7d"],
  gold: ["#fff3bf", "#e2ad4a", "#8a5612"],
}

/**
 * A skin rank drawn as one plate for every label of that rank, in the manner of the game's labels: a chamfered plate
 * in the rank's colour, a silver frame for A and S, a gold one from S+, a gem from SS+ and a crown from SSS.
 */
export function SkinRankPlate({ rank, size = 24, title, className, style }: MarkProps & { rank: SkinRankKey }) {
  const id = `sr${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const look = RANKS[rank]
  const metal = METALS[look.metal]
  const letters = SKIN_RANK_LETTERS[rank]
  const frame = "M8.4 9 H51.6 L58.6 20 L51.6 31 H8.4 L1.4 20 Z"
  const face = "M9.6 11.2 H50.4 L56 20 L50.4 28.8 H9.6 L4 20 Z"
  return (
    <svg
      viewBox="0 0 60 34"
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-skin-rank={rank}
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          {metal.map((color, index) => (
            <stop key={color} offset={index / (metal.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2={look.fill.length > 2 ? "1" : "0"} y2="1">
          {look.fill.map((color, index) => (
            <stop key={color} offset={index / (look.fill.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {look.crown && (
        <path
          d="M21.5 10 L20 2.6 L25.4 6.6 L30 0.8 L34.6 6.6 L40 2.6 L38.5 10 Z"
          fill={`url(#${id}-metal)`}
          stroke={metal[2]}
          strokeWidth=".8"
          strokeLinejoin="round"
        />
      )}
      <path d={frame} fill={`url(#${id}-metal)`} stroke={metal[2]} strokeWidth=".8" strokeLinejoin="round" />
      <path d={face} fill={`url(#${id}-face)`} />
      <path d="M9.6 11.2 H50.4 L54.1 17 H5.9 Z" fill={`url(#${id}-shine)`} />
      {look.gem && (
        <>
          <path d="M2.2 20 L4.6 17.4 L7 20 L4.6 22.6 Z" fill="#fff6d0" stroke={metal[2]} strokeWidth=".6" />
          <path d="M53 20 L55.4 17.4 L57.8 20 L55.4 22.6 Z" fill="#fff6d0" stroke={metal[2]} strokeWidth=".6" />
        </>
      )}
      <text
        x="30"
        y="25.4"
        textAnchor="middle"
        fill="#fff"
        stroke={look.ink}
        strokeWidth="2.6"
        strokeLinejoin="round"
        paintOrder="stroke"
        fontSize="15"
        fontStyle="italic"
        fontWeight="700"
        letterSpacing={letters.length > 2 ? "-.6" : "0"}
        textLength={letters.length > 3 ? 38 : undefined}
        lengthAdjust="spacingAndGlyphs"
        style={{ fontFamily: "inherit" }}
      >
        {letters}
      </text>
    </svg>
  )
}

/** The themes a skin label belongs to that have a picture of their own, by the code of their badge group. */
export type SkinThemeKey =
  | "theme-thuong-hang"
  | "theme-so-su-menh"
  | "theme-hop-tac"
  | "theme-giai-dau"
  | "theme-aov-day"
  | "theme-tan-xuan"
  | "theme-sinh-nhat"
  | "theme-le-hoi"
  | "theme-series"

/** How a skin is obtained, for the pictures that are not a theme of their own. */
export type SkinObtainKey = "event" | "not-open" | "other"

type MedalKey = SkinThemeKey | SkinObtainKey | "unknown"

/** Each medal's colours from top to bottom and the colour of its picture. */
const MEDALS: Record<MedalKey, { fill: [string, string]; ink: string }> = {
  "theme-thuong-hang": { fill: ["#c8364d", "#5a0d20"], ink: "#ffd77a" },
  "theme-so-su-menh": { fill: ["#45adff", "#1c3c99"], ink: "#fff" },
  "theme-hop-tac": { fill: ["#ff70b6", "#8c1d68"], ink: "#fff" },
  "theme-giai-dau": { fill: ["#4560dc", "#141e5a"], ink: "#ffd76a" },
  "theme-aov-day": { fill: ["#a184ff", "#3a1d9e"], ink: "#fff" },
  "theme-tan-xuan": { fill: ["#ff5e3a", "#ad1020"], ink: "#ffd84d" },
  "theme-sinh-nhat": { fill: ["#36d8a8", "#0c6a55"], ink: "#fff" },
  "theme-le-hoi": { fill: ["#ffa53f", "#c0440a"], ink: "#fff" },
  "theme-series": { fill: ["#97a3d2", "#353f6c"], ink: "#fff" },
  event: { fill: ["#ffd055", "#b06400"], ink: "#fff" },
  "not-open": { fill: ["#9095a4", "#3a3e4a"], ink: "#fff" },
  other: { fill: ["#9095a4", "#3a3e4a"], ink: "#fff" },
  unknown: { fill: ["#9095a4", "#3a3e4a"], ink: "#fff" },
}

/** A round medal in a gold ring holding the picture of a theme or of a way to obtain a skin. */
function Medal({ kind, size = 24, title, className, style }: MarkProps & { kind: MedalKey }) {
  const id = `sm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const look = MEDALS[kind]
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-skin-medal={kind}
    >
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3bf" />
          <stop offset=".5" stopColor="#e2ad4a" />
          <stop offset="1" stopColor="#8a5612" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.fill[0]} />
          <stop offset="1" stopColor={look.fill[1]} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15.4" fill={`url(#${id}-ring)`} />
      <circle cx="16" cy="16" r="13.4" fill="#1b1630" />
      <circle cx="16" cy="16" r="12.6" fill={`url(#${id}-face)`} />
      <path d="M4.6 14.2 A11.6 11.6 0 0 1 27.4 14.2 Q16 10.6 4.6 14.2 Z" fill="#fff" opacity=".22" />
      <g fill={look.ink} stroke={look.ink}>
        {PICTURES[kind](look.fill[1])}
      </g>
    </svg>
  )
}

/** Where the leaves of the laurel grow on the right, in degrees around the star; the left side mirrors them. */
const LEAVES = [62, 30, -2, -34]

/** The pictures inside a medal, drawn on a 32 grid around its centre; `deep` is the medal's darker colour. */
const PICTURES: Record<MedalKey, (deep: string) => ReactNode> = {
  // A star in a laurel, as a season's reward.
  "theme-thuong-hang": () => (
    <>
      {[1, -1].map((side) => (
        <g key={side} stroke="none" transform={side < 0 ? "matrix(-1 0 0 1 32 0)" : undefined}>
          {LEAVES.map((angle) => (
            <ellipse
              key={angle}
              cx="24.4"
              cy="16.5"
              rx="1.3"
              ry="2.7"
              transform={`rotate(${angle} 16 16.5) rotate(22 24.4 16.5)`}
            />
          ))}
        </g>
      ))}
      <path
        stroke="none"
        d="M16 9.6 L17.8 13.6 L22.1 14 L18.8 16.8 L19.8 21 L16 18.8 L12.2 21 L13.2 16.8 L9.9 14 L14.2 13.6 Z"
      />
    </>
  ),
  // An open book.
  "theme-so-su-menh": (deep) => (
    <>
      <path
        stroke="none"
        d="M16 11.4 C13.4 9.7 10.6 9.5 8 10.3 V21.9 C10.6 21.1 13.4 21.3 16 23 C18.6 21.3 21.4 21.1 24 21.9 V10.3 C21.4 9.5 18.6 9.7 16 11.4 Z"
      />
      <path d="M16 11.6 V22.4" fill="none" stroke={deep} strokeWidth="1.1" />
      <path
        d="M10 13.2 C11.6 12.9 13 13.1 14.3 13.7 M10 16.2 C11.6 15.9 13 16.1 14.3 16.7"
        fill="none"
        stroke={deep}
        strokeWidth=".9"
        strokeLinecap="round"
      />
    </>
  ),
  // Two rings linked together.
  "theme-hop-tac": (deep) => (
    <>
      <circle cx="12.7" cy="16" r="4.7" fill="none" strokeWidth="2.3" />
      <circle cx="19.3" cy="16" r="4.7" fill="none" strokeWidth="2.3" />
      <path d="M16.3 12.3 A4.7 4.7 0 0 1 17.35 16" fill="none" strokeWidth="2.3" />
      <path d="M17.6 13.4 A4.7 4.7 0 0 1 17.35 16" fill="none" stroke={deep} strokeWidth=".7" opacity=".5" />
    </>
  ),
  // A trophy.
  "theme-giai-dau": () => (
    <>
      <path stroke="none" d="M11 9 H21 V13.6 C21 16.6 18.8 18.8 16 18.8 C13.2 18.8 11 16.6 11 13.6 Z" />
      <path
        d="M11.2 10.6 H8.8 C8.8 13.6 10 15 12 15.4 M20.8 10.6 H23.2 C23.2 13.6 22 15 20 15.4"
        fill="none"
        strokeWidth="1.4"
      />
      <path stroke="none" d="M15 18.6 H17 V21.4 H15 Z M12.3 21.4 H19.7 V23.6 H12.3 Z" />
    </>
  ),
  // A sparkling star, as on the AOV Day labels.
  "theme-aov-day": () => (
    <>
      <path stroke="none" d="M15 8 Q16.1 14.9 23 16 Q16.1 17.1 15 24 Q13.9 17.1 7 16 Q13.9 14.9 15 8 Z" />
      <path stroke="none" d="M22 8.6 Q22.4 10.6 24.4 11 Q22.4 11.4 22 13.4 Q21.6 11.4 19.6 11 Q21.6 10.6 22 8.6 Z" />
    </>
  ),
  // An apricot blossom, the flower of the Lunar New Year.
  "theme-tan-xuan": (deep) => (
    <>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} stroke="none" cx="16" cy="11.6" rx="3.2" ry="3.6" transform={`rotate(${angle} 16 16)`} />
      ))}
      <circle cx="16" cy="16" r="2.1" fill={deep} stroke="none" />
      <circle cx="16" cy="16" r=".9" stroke="none" />
    </>
  ),
  // A cake with a candle.
  "theme-sinh-nhat": () => (
    <>
      <path stroke="none" d="M9.6 17.4 Q9.6 15.6 11.4 15.6 H20.6 Q22.4 15.6 22.4 17.4 V23.2 H9.6 Z" />
      <path stroke="none" d="M15.2 10.8 H16.8 V15.6 H15.2 Z" />
      <path stroke="none" fill="#ffd84d" d="M16 7.4 Q17.6 9.2 16 10.4 Q14.4 9.2 16 7.4 Z" />
      <path
        d="M9.8 19.2 Q11.4 20.6 13 19.2 T16 19.2 T19 19.2 T22.2 19.2"
        fill="none"
        stroke="#000"
        strokeOpacity=".22"
        strokeWidth=".9"
      />
    </>
  ),
  // A firework.
  "theme-le-hoi": () => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 16 16)`}>
          <path d="M16 12.6 V8.8" fill="none" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16" cy="7.4" r="1" stroke="none" />
        </g>
      ))}
      <circle cx="16" cy="16" r="2.1" stroke="none" />
    </>
  ),
  // Cards of one set, stacked.
  "theme-series": (deep) => (
    <>
      <rect
        x="12.6"
        y="8"
        width="9.6"
        height="12.4"
        rx="1.4"
        stroke="none"
        opacity=".55"
        transform="rotate(12 17.4 14.2)"
      />
      <rect x="9.8" y="10.6" width="9.6" height="12.8" rx="1.4" stroke={deep} strokeWidth=".9" />
      <path d="M12.2 14.2 H17 M12.2 16.6 H17" fill="none" stroke={deep} strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  // A gift.
  event: (deep) => (
    <>
      <path stroke="none" d="M10 15.2 H22 V23 H10 Z M9 12 H23 V15 H9 Z" />
      <path d="M16 12 V23" fill="none" stroke={deep} strokeWidth="1.6" />
      <path
        d="M16 11.8 C14.4 8.6 11.2 8.8 11.8 10.6 C12.2 11.6 14 11.9 16 11.8 C18 11.9 19.8 11.6 20.2 10.6 C20.8 8.8 17.6 8.6 16 11.8 Z"
        fill="none"
        strokeWidth="1.3"
      />
    </>
  ),
  // A lock.
  "not-open": (deep) => (
    <>
      <path
        d="M12.2 15 V12.6 C12.2 10.4 13.9 8.8 16 8.8 C18.1 8.8 19.8 10.4 19.8 12.6 V15"
        fill="none"
        strokeWidth="2"
      />
      <rect x="10" y="14.6" width="12" height="9" rx="1.6" stroke="none" />
      <path d="M16 17.6 V20.4" fill="none" stroke={deep} strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  other: () => (
    <>
      <circle cx="10.6" cy="16" r="1.9" stroke="none" />
      <circle cx="16" cy="16" r="1.9" stroke="none" />
      <circle cx="21.4" cy="16" r="1.9" stroke="none" />
    </>
  ),
  // A label.
  unknown: (deep) => (
    <>
      <path stroke="none" d="M9 10.6 V16 L16.4 23.4 L23.4 16.4 L16 9 H10.6 Q9 9 9 10.6 Z" />
      <circle cx="12.6" cy="12.6" r="1.4" fill={deep} stroke="none" />
    </>
  ),
}

const THEMES = new Set<string>(Object.keys(MEDALS).filter((key) => key.startsWith("theme-")))

/** The shared picture of a theme of skin labels; a theme drawn later than this file shows a plain label. */
export function SkinThemeMedal({ theme, ...props }: MarkProps & { theme: string }) {
  return <Medal kind={THEMES.has(theme) ? (theme as SkinThemeKey) : "unknown"} {...props} />
}

/** The picture of a way to obtain a skin that is not a theme: an event, not on sale now, another way. */
export function SkinObtainMedal({ way, ...props }: MarkProps & { way: SkinObtainKey }) {
  return <Medal kind={way} {...props} />
}
