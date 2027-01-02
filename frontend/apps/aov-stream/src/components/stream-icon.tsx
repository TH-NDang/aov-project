const paths = {
  trophy: "M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v4a4 4 0 0 0 4 4m8-8h4v4a4 4 0 0 1-4 4m-4 1v6m-4 1h8",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  /** How long something lasted, such as a game, apart from the hour it began: a stopwatch. */
  timer: "M10 2h4m-2 7v4l2.5 2.5M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  play: "m8 5 11 7-11 7V5Z",
  users: "M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9v-2a6 6 0 0 1 12 0v2m2-17a4 4 0 0 1 0 8m1 3a6 6 0 0 1 5 6",
  /** Men's, women's, and open to both: the signs of a tournament or a team. */
  male: "M15.5 14a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Zm-1.6-3.9L20 4m-5.5 0H20v5.5",
  female: "M17.5 8.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM12 14v7.5M8.5 18h7",
  everyone: "M15.5 11.5a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM14 8l5.5-5.5m-5 0h5v5M10.5 16.5V22m-3-2.7h6",
  sword: "m4 3 14 14-2 2L2 5V3h2m11 12 5 5m-7-3 5 5m-2-2 3 3",
  /** The teamfights of a game: two swords crossed. */
  fight: "M3.5 3.5 17 17M20.5 3.5 7 17M14 19.5l5.5-5.5M10 19.5 4.5 14M17.5 17.5l3 3m-14-3-3 3",
  shield: "m12 3 8 4v5c0 4-3 7-8 10-5-3-8-6-8-10V7l8-4Z",
  spark: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z",
  /** A highlight of a game, such as a teamfight its organizer cut as a Short. */
  star: "m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9L12 2.5Z",
  /** The river of the battlefield. */
  waves:
    "M2 7c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 17c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
  search: "M16 16l5 5m-3-11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  external: "M14 3h7v7m0-7-11 11M10 3H3v18h18v-7",
  info: "M12 10v7m0-11v.1m9 6a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  ban: "m5 5 14 14m2-7a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  plus: "M12 5v14M5 12h14",
  /** What a post is about: a luggage tag. */
  tag: "M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-7.1 7.1a1.4 1.4 0 0 1-2 0l-8-8ZM8 8h.01",
  reset: "M4 10a8 8 0 1 1 1 8M4 4v6h6",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1",
  logout: "M10 4H5v16h5m4-12 4 4-4 4m4-4H9",
  heart: "M12 20s-7.5-4.6-9.2-9.4A4.9 4.9 0 0 1 12 6.9a4.9 4.9 0 0 1 9.2 3.7C19.5 15.4 12 20 12 20Z",
  thumb:
    "M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8a2 2 0 0 1-1.9 1.4H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9Z",
  home: "M3 11 12 4l9 7M5 9.5V20h5v-6h4v6h5V9.5",
  gamepad:
    "M7 6h10a5 5 0 0 1 5 5v1.5a3.5 3.5 0 0 1-6.3 2.1L14.5 13h-5l-1.2 1.6A3.5 3.5 0 0 1 2 12.5V11a5 5 0 0 1 5-5Zm1 3v4m-2-2h4m5-.5h.1m1.9 2h.1",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  building: "M4 21V5l8-2v18m0-12h8v12M3 21h18M8 8h.1M8 12h.1M8 16h.1M16 13h.1M16 17h.1",
  message: "M4 5h16v11H9l-5 4V5Z",
  flag: "M5 21V4m0 0h12l-2.5 4 2.5 4H5",
  edit: "M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4",
  eyeOff:
    "m3 3 18 18M10.6 6.1 12 6c5 0 9 6 9 6a16 16 0 0 1-3 3.4M6.6 6.6C4.4 8.1 3 12 3 12s4 6 9 6c1.6 0 3.1-.4 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  eye: "M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6Zm12 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  sun: "M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  bell: "M6 14.5v-5a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4a2 2 0 0 0 4 0",
  bellOff: "M8.2 4.7A6 6 0 0 1 18 9.5v5l2 2h-3.5M15 16.5H4l2-2v-5c0-.8.2-1.6.5-2.3M10 18.5a2 2 0 0 0 4 0M3 3l18 18",
  calendar: "M4 6h16v15H4V6Zm0 5h16M8 3v5m8-5v5",
  chevronLeft: "m15 5-7 7 7 7",
  chevronRight: "m9 5 7 7-7 7",
  check: "m5 12 5 5L20 7",
  sliders: "M3 7h9m6 0h3M3 17h3m6 0h9M18 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-6 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  compass: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-5-4-2 6-6 2 2-6 6-2Z",
  grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  /** An event and the parts held for it, such as a wildcard: sheets laid on one another. */
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  /** A picture: a frame with the sun over a hill. */
  image: "M4 5h16v14H4V5Zm0 11 4.5-4.5 4 4 3-3L20 17M15.5 9.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0Z",
  /** What was copied, to put in here. */
  paste: "M9 5H6v16h12V5h-3M9 3h6v4H9V3Zm3 7v7m-3-3 3 3 3-3",
  /** Seen by its owner alone. */
  lock: "M5 11h14v10H5V11Zm3 0V7.5a4 4 0 0 1 8 0V11m-4 4v2",
  table: "M4 5h16v14H4V5Zm0 5h16M4 15h16M10 5v14",
  bracket: "M3 5h5v4H3m0 6h5v4H3m5-12h4v10H8m4-5h9",
  close: "M6 6l12 12M18 6 6 18",
  filter: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4",
  send: "M4 12 20 4l-6 16-3-7-7-1Z",
  /** Passing a link on: a hollow arrow whose tail curves up into its head, as Facebook draws its share button. */
  share: "M12.5 4 21 12l-8.5 8v-4.5c-3.8 0-6.6 1-8.5 3 .4-5.3 3.6-9 8.5-9.5Z",
  /** A pushpin: a post pinned to the top of a page. */
  pin: "M8.5 3.5h7M10 3.5v6L6.5 14h11L14 9.5v-6M12 14v7",
  more: "M6.5 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm6.5 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm6.5 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  feed: "M4 4.5h16v6H4v-6Zm0 10h16m-16 5h10",
  /** A megaphone: news posts, kept apart from the whole feed (feed) and from discussion posts (message). */
  news: "M3.5 10v4a1 1 0 0 0 1 1H8l8 4.5v-15L8 9H4.5a1 1 0 0 0-1 1ZM8 15l1.5 5H12l-1-4.5M19 9.5a3.5 3.5 0 0 1 0 5",
  chevronDown: "m5 9 7 7 7-7",
  /** The way ahead and back on a video: past a break, or from one mark to the next. */
  skip: "M5 5l10 7-10 7V5ZM18.5 5v14",
  skipBack: "M19 5 9 12l10 7V5ZM5.5 5v14",
  /** A video into the corner of the window, and back to its room. */
  shrink: "M3 5h18v14H3V5Zm9 7h6v4h-6v-4Z",
  expand: "M9 4H4v5m0-5 6 6M15 20h5v-5m0 5-6-6",
  keyboard: "M3 7h18v10H3V7Zm4 3.2h.1m3.2 0h.1m3.2 0h.1m3.2 0h.1M8 14h8",
  /** The reader's language: a globe. */
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3.5 9h17m-17 6h17M12 3c-2.4 2.6-3.6 5.6-3.6 9s1.2 6.4 3.6 9c2.4-2.6 3.6-5.6 3.6-9S14.4 5.6 12 3Z",
  /** The music of the app, and what it is told to do. */
  music: "M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  pause: "M7.5 5h2.5v14H7.5V5Zm6.5 0h2.5v14H14V5Z",
  shuffle:
    "M3 7h3c2.2 0 3.4 1.1 4.6 3.4l2.8 5.2C14.6 17.9 15.8 19 18 19h3m0 0-2.5-2.5M21 19l-2.5 2.5M3 17h3c1.2 0 2.1-.3 2.9-1M21 7h-3c-1.2 0-2.1.3-2.9 1M21 7l-2.5-2.5M21 7l-2.5 2.5",
  repeat: "M17 3.5 20 6.5l-3 3M20 6.5H8a4 4 0 0 0-4 4v1M7 20.5l-3-3 3-3M4 17.5h12a4 4 0 0 0 4-4v-1",
  repeatOne: "M17 3.5 20 6.5l-3 3M20 6.5H8a4 4 0 0 0-4 4v1M7 20.5l-3-3 3-3M4 17.5h12a4 4 0 0 0 4-4v-1M11 10.5l1.5-1v5",
  volume: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm11.5-1a4.5 4.5 0 0 1 0 7M18 6a8 8 0 0 1 0 12",
  volumeOff: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm11.5.5 5 5m0-5-5 5",
  chevronUp: "m5 15 7-7 7 7",
  /** A closer look along a line, and a wider one: a magnifier with a plus, and with a minus. */
  zoomIn: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-1.8 4.7L20 20M10.5 8v5M8 10.5h5",
  zoomOut: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-1.8 4.7L20 20M8 10.5h5",
  /** Money shown in the reader's currency: a stack of coins. */
  coins:
    "M4 7.5C4 5.6 7.6 4 12 4s8 1.6 8 3.5S16.4 11 12 11 4 9.4 4 7.5Zm0 0V12c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V7.5M4 12v4.5C4 18.4 7.6 20 12 20s8-1.6 8-3.5V12",
} as const

export type StreamIconName = keyof typeof paths

export function StreamIcon({ name, size = 18 }: { name: StreamIconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
