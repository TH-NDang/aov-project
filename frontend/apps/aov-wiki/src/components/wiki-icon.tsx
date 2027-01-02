import type { ReactNode } from "react"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"

/**
 * The marks of the wiki's sections and of a skin tier, from Game Icons as Admin draws them (the tier wears the mark of
 * Admin's skin badges, `matchups` a shape of our own); every other name is a line drawing below.
 */
const SECTION_ICONS = {
  home: "family-house",
  hero: "samurai-helmet",
  skin: "robe",
  ranked: "podium-winner",
  matchups: "shield-breaker",
  battlePass: "book-cover",
  items: "battle-gear",
  enchantments: "winged-emblem",
  arcana: "gem-pendant",
  spells: "magic-swirl",
  builds: "anvil-impact",
  mode: "gamepad",
  map: "compass",
  statLimits: "speedometer",
  gameSettings: "cog",
  updates: "tied-scroll",
  terms: "spell-book",
  video: "clapperboard",
  officialLinks: "wax-seal",
  skinTier: "rank-3",
} satisfies Record<string, GameIconName>
type SectionIcon = keyof typeof SECTION_ICONS

const PATHS = {
  sort: <path d="M6 4v15m-3-3 3 3 3-3M12 5h9m-9 6h6m-6 6h3" />,
  settings: <path d="M4 7h7m4 0h5M4 17h3m4 0h9M11 5v4m-4 6v4" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6m0-10v.1" />
    </>
  ),
  feedback: (
    <>
      {/* A rounded pen resting on the corner of an open page: suggest a change to what is written. */}
      <path d="M12 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V12" />
      <path d="M17.6 3.4a1.9 1.9 0 0 1 2.7 2.7l-7.6 7.6a2 2 0 0 1-.9.5l-2.6.7.7-2.6a2 2 0 0 1 .5-.9Z" />
    </>
  ),
  imagePlus: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="8" cy="9" r="1.5" />
      <path d="m4 17 5-5 4 4 3-3 5 5M16 7h4m-2-2v4" />
    </>
  ),
  picture: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 17.5 5-5 4 4 3-3 4.5 4.5" />
    </>
  ),
  season: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2" />
    </>
  ),
  patch: (
    <>
      <path d="M7 6v8a5 5 0 0 0 5 5h4M7 8h5a5 5 0 0 0 5-3" />
      <circle cx="7" cy="4" r="2" />
      <circle cx="17" cy="3" r="2" />
      <circle cx="18" cy="19" r="2" />
    </>
  ),
  /** A cut gem: a skin's grade. Girdle and two facets only, so it still reads at 16px. */
  badge: (
    <>
      <path d="M7 4h10l4.5 5.5L12 20.5 2.5 9.5Z" />
      <path d="M2.5 9.5h19M9.5 4 8 9.5l4 11 4-11L14.5 4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  /** A magnifier with a plus: opens a picture large. */
  enlarge: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5M10.5 7.75v5.5M7.75 10.5h5.5" />
    </>
  ),
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  back: <path d="M20 12H4m6-6-6 6 6 6" />,
  up: <path d="m6 14 6-6 6 6" />,
  down: <path d="m6 10 6 6 6-6" />,
  pause: <path d="M8 5v14M16 5v14" />,
  sound: <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
  muted: <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4ZM16 9.5l5 5m0-5-5 5" />,
  play: <path d="m8 5 11 7-11 7Z" />,
  external: <path d="M14 4h6v6m0-6-9 9m7 1v6H4V6h6" />,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  /** One script beside another: a name put into the reader's language. */
  translated: (
    <path d="M3 5.5h10M8 3v2.5m2.8 0C9.9 9.7 7.2 12.6 4 14m1.4-5.6C6.6 11 8.8 13 11.4 14M12 20.5l4.5-10 4.5 10M13.4 17.5h6.2" />
  ),
  /** An arrow coming down into a tray. */
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M4 15v5h16v-5" />,
  /** A wrapped box: a code that gives something in the game. */
  gift: (
    <>
      <path d="M3.5 7.5h17V11h-17zM5 11v9h14v-9M12 7.5V20" />
      <path d="M12 7.5C10.6 4 7 3.4 7 5.6c0 1.5 2.2 1.9 5 1.9 2.8 0 5-.4 5-1.9 0-2.2-3.6-1.6-5 1.9Z" />
    </>
  ),
  headset: (
    <path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2M4.5 13h3v5.5H6A1.5 1.5 0 0 1 4.5 17ZM19.5 13h-3v5.5H18a1.5 1.5 0 0 0 1.5-1.5ZM17.8 18.5c-.3 1.3-1.6 2-3.3 2H13" />
  ),
  open: (
    <>
      <path d="M14 4h6v6m0-6-9 9M9 4H4v16h16v-5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  coins: (
    <>
      <circle cx="8.25" cy="8.25" r="6" />
      <path d="M16.75 9.75a6 6 0 1 1-7 7" />
    </>
  ),
  spark: <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" />,
  /** A lab flask: the game's test server. */
  flask: (
    <path d="M9 3.5h6M10.2 3.5v5.7L5 18.2a1.9 1.9 0 0 0 1.6 2.8h10.8a1.9 1.9 0 0 0 1.6-2.8l-5.2-9V3.5M7.4 14.5h9.2" />
  ),
  reset: <path d="M4 10a8 8 0 1 1 1 8M4 4v6h6" />,
  all: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  switch: <path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" />,
  /** Two arrows with solid heads, one each way: switch to another hero. The solid heads still read at 12px. */
  swap: (
    <>
      <path d="M4.5 8.5h10.5M19.5 15.5H9" />
      <g fill="currentColor" stroke="none">
        <path d="M14 4.6 20.2 8.5 14 12.4Z" />
        <path d="M10 11.6 3.8 15.5 10 19.4Z" />
      </g>
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
    </>
  ),
  chevron: <path d="m7 9.5 5 5 5-5" />,
  // The marks of a change: stronger, weaker, remade.
  stronger: <path d="m7 12.5 5-5 5 5M7 18l5-5 5 5" />,
  weaker: <path d="m7 6 5 5 5-5M7 11.5l5 5 5-5" />,
  remade: (
    <path d="M19.5 10.5A7.5 7.5 0 0 0 6 6.6L4.5 8.2M4.5 4v4.2h4.2M4.5 13.5A7.5 7.5 0 0 0 18 17.4l1.5-1.6m0 4.2v-4.2h-4.2" />
  ),
  // What unlocks a skill's variant or a hero's form.
  unlock: <path d="M6.5 11h11v9h-11zM9 11V8.2a3 3 0 0 1 5.6-1.5M12 14.5v2" />,
  /** A closed padlock: what others may see of the reader. */
  lock: <path d="M6.5 11h11v9h-11zM9 11V8a3 3 0 0 1 6 0v3M12 14.5v2" />,
  /** A hand-held game pad: the controls. */
  gamepad: (
    <>
      <path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l1 5a2.6 2.6 0 0 1-4.6 2.2L15.6 16H8.4l-1.7 1.8a2.6 2.6 0 0 1-4.6-2.2l1-5A4.5 4.5 0 0 1 7.5 7Z" />
      <path d="M8 10v3m-1.5-1.5h3M15.5 10.5v.1M17.5 12.5v.1" />
    </>
  ),
  /** A screen on its stand, a hill on it: the picture the game draws. */
  screen: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16v4M6.5 13l3.5-3.5 2.5 2.5 1.5-1.5 3.5 2.5" />
    </>
  ),
  chevronRight: <path d="m9.5 7 5 5-5 5" />,
  chevronLeft: <path d="m14.5 7-5 5 5 5" />,
  rows: <path d="M4 7h16M4 12h16M4 17h16" />,
  copy: <path d="M9 9h10v11H9zM6 15H5V4h10v1" />,
  /** Two links of a chain: the address of a place. */
  link: (
    <path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" />
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  /** Passing a link on: a hollow arrow whose tail curves up into its head, as Facebook draws its share button. */
  share: <path d="M12.5 4 21 12l-8.5 8v-4.5c-3.8 0-6.6 1-8.5 3 .4-5.3 3.6-9 8.5-9.5Z" />,
  /** Taking something to another page of the Wiki: an arrow out of a tray. */
  carry: <path d="M4 13v6h16v-6M12 3v12M7.5 7.5 12 3l4.5 4.5" />,
  /** A broom, tilted as if sweeping: handle, binding, a fanned head with bristles. Clears without deleting. */
  broom: (
    <g transform="translate(14.3 10.9) rotate(30) scale(0.9) translate(-12 -12)">
      <path d="M12 2v8.5" />
      <path d="M8.5 10.5h7l.5 2.5H8Z" />
      <path d="M8 13 5.5 21h13L16 13" />
      <path d="m10 15.5-.7 5.5M12 15.5V21M14 15.5l.7 5.5" />
    </g>
  ),
  clipboard: <path d="M9 4h6v3H9zM8 5.5H6v14.5h12V5.5h-2M9 12h6M9 15.5h4" />,
  /** Paste: a clipboard with an arrow coming down into it. */
  paste: <path d="M9 4h6v3H9zM8 5.5H6v14.5h12V5.5h-2M12 10v6.5m-3-3 3 3 3-3" />,
  /** Two chevrons down: opens every line of a list at once. */
  unfold: <path d="m7 5 5 5 5-5M7 13l5 5 5-5" />,
  /** A page of panels, a wide one over two: the whole of something at a glance. */
  overview: <path d="M4 4.5h16v6H4zM4 13.5h9v6H4zM16 13.5h4v6h-4z" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />,
  /** Cards in a grid. */
  cards: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  /** Stats: three bars rising from a baseline. */
  stats: (
    <>
      <path d="M3.5 20h17" />
      <rect x="5" y="13" width="3.5" height="7" rx="1" />
      <rect x="10.25" y="8.5" width="3.5" height="11.5" rx="1" />
      <rect x="15.5" y="4" width="3.5" height="16" rx="1" />
    </>
  ),
  /** A list beside an open entry. */
  detail: <path d="M3 5h18v14H3zM10 5v14M5 8.5h3M5 12h3M5 15.5h3M13 9h5M13 12.5h5M13 16h3" />,
  /** A board of three rows of square cells. */
  chessboard: <path d="M3 6h18v12H3zM3 10h18M3 14h18M7.5 6v12M12 6v12M16.5 6v12" />,
  /** A table of rows and columns. */
  table: <path d="M3 5h18v14H3zM3 10h18M3 14.5h18M8 5v14M13.5 5v14" />,
  board: <path d="M4 5h5v5H4zM15 5h5v5h-5zM15 14h5v5h-5zM9 7.5h6M9 7.5l6 9" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  contents: <path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1" />,
  // Bolder marks for the compact header, where they sit over artwork on a phone.
  /** A house with a door. */
  house: <path d="M4 10.2 12 4l8 6.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z" />,
  /** Four rounded tiles: every section of the wiki. */
  sections: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
    </>
  ),
  /** Three solid dots, large enough to read at 20px. */
  dots: (
    <g fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="2.1" />
      <circle cx="12" cy="12" r="2.1" />
      <circle cx="19" cy="12" r="2.1" />
    </g>
  ),
} satisfies Record<string, ReactNode>
export type WikiIconName = keyof typeof PATHS | SectionIcon

function isSectionIcon(name: WikiIconName): name is SectionIcon {
  return name in SECTION_ICONS
}

export function WikiIcon({
  name,
  size = 20,
  weight = "regular",
  className,
}: {
  name: WikiIconName
  size?: number
  /** "bold" is the heavier line of the compact header, whose buttons sit over artwork on a phone. */
  weight?: "regular" | "bold"
  className?: string
}) {
  if (isSectionIcon(name)) return <GameIcon name={SECTION_ICONS[name]} size={size} className={className} />
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight === "bold" ? 2.2 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
