import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { ArcanaTotals } from "./arcana-totals"
import { PopoverPoint } from "./popover-point"
import type { ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { localeText } from "@aov/ui/lib/locale-text"
import "./arcana-level-ring.css"

/*
 * The ring the game draws before an arcana page, traced from the game's Prepare screen at 1:1 (centre of the ring at
 * 0,0; its line runs on a circle of radius 40.26): the line with its two side points and the point below, the dark
 * disc with its light band cut twice, and the level in the game's narrow gold figures. Colours are sampled from the
 * game, so they stay in the drawing rather than in the token sheet.
 */
const LINE =
  "M0 -40.26A40.26 40.26 0 0 1 33.04 -23L42.5 -23.5 40 -20.1 36.94 -16A40.26 40.26 0 0 1 7.5 39.55L0 47.6-7.5 39.55" +
  "A40.26 40.26 0 0 1 -36.94 -16L-40 -20.1-42.5 -23.5-33.04 -23A40.26 40.26 0 0 1 0 -40.26Z"
const TIP = "M-4.9 44.6C-4.2 46.6-2.6 50.5 0 52.6 2.6 50.5 4.2 46.6 4.9 44.6Z"
const BAND_CUTS = "M2.6-34.5 8.3-20.4M-5.5 21.4-1.4 34.2"
const BAND = "M-33 0a33 33 0 1 0 66 0a33 33 0 1 0-66 0ZM-22 0a22 22 0 1 0 44 0a22 22 0 1 0-44 0Z"

/** Each figure drawn as a 5.5 wide line in a 16 by 34 cell, the shapes of the game's "7" and "0" carried to the rest. */
const DIGITS: Record<string, string> = {
  "0": "M7.25 2.75H8.75A4.5 4.5 0 0 1 13.25 7.25V26.75A4.5 4.5 0 0 1 8.75 31.25H7.25A4.5 4.5 0 0 1 2.75 26.75V7.25A4.5 4.5 0 0 1 7.25 2.75Z",
  "1": "M4 8.5 10.25 2.75V31.25",
  "2": "M2.75 8.5V7.75Q2.75 2.75 8 2.75T13.25 7.75V10.5Q13.25 13.6 11 16.4L2.75 31.25H13.25",
  "3": "M2.75 8Q2.75 2.75 8 2.75T13.25 8V10.75Q13.25 16 8 16H6.75M8 16Q13.25 16 13.25 21.25V26Q13.25 31.25 8 31.25T2.75 26",
  "4": "M10.75 31.25V2.75L2.75 22.75H13.25",
  "5": "M13 2.75H3.5L2.75 15.5Q4.5 13.75 8 13.75 13.25 13.75 13.25 19V26Q13.25 31.25 8 31.25T2.75 26",
  "6": "M13.1 7.25Q12.75 2.75 8 2.75 2.75 2.75 2.75 8V26Q2.75 31.25 8 31.25T13.25 26V20Q13.25 14.75 8 14.75T2.75 20",
  "7": "M2.75 2.75H13.25Q10.5 14.6 6.1 31.25",
  "8": "M7.75 2.75H8.25A4.5 4.5 0 0 1 12.75 7.25V11.5A4.5 4.5 0 0 1 8.25 16H7.75A4.5 4.5 0 0 1 3.25 11.5V7.25A4.5 4.5 0 0 1 7.75 2.75ZM7.5 16H8.5A4.75 4.75 0 0 1 13.25 20.75V26.5A4.75 4.75 0 0 1 8.5 31.25H7.5A4.75 4.75 0 0 1 2.75 26.5V20.75A4.75 4.75 0 0 1 7.5 16Z",
  "?": "M2.75 8.5Q2.75 2.75 8 2.75T13.25 8V9.75Q13.25 12.9 10.6 15.1L8 17.25V21.5M8 29.6V30.1",
  "9": "M2.9 26.75Q3.25 31.25 8 31.25 13.25 31.25 13.25 26V8Q13.25 2.75 8 2.75T2.75 8V14Q2.75 19.25 8 19.25T13.25 14",
}

/** The level's figures side by side, centred where the game centres them, a little right of and below the middle. */
function figures(level: number | null) {
  const text = level === null ? "?" : String(Math.max(0, Math.round(level)))
  const width = text.length * 16 + (text.length - 1) * 3.2
  return [...text].map((digit, at) => ({
    d: DIGITS[digit] ?? "",
    x: 0.68 - width / 2 + at * 19.2,
  }))
}

/** The ring itself, without anything to press; the page's level in its middle, a question mark while nobody knows it. */
export function ArcanaLevelRingArt({ level, className }: { level: number | null; className?: string }) {
  const id = useId().replace(/:/g, "")
  const at = (name: string) => `${id}-${name}`
  const digits = figures(level)
  return (
    <svg className={className} viewBox="-45 -43 90 96.5" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={at("line")} gradientUnits="userSpaceOnUse" x1="-11.9" y1="-42.2" x2="14" y2="50">
          <stop offset="0" stopColor="#5c6ce2" />
          <stop offset=".125" stopColor="#5b63e0" />
          <stop offset=".5" stopColor="#5b70e1" />
          <stop offset=".625" stopColor="#5e79e3" />
          <stop offset=".708" stopColor="#6388e6" />
          <stop offset=".792" stopColor="#6b9be8" />
          <stop offset=".875" stopColor="#73a8eb" />
          <stop offset=".958" stopColor="#7cb4f0" />
        </linearGradient>
        <radialGradient id={at("disc")} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="38">
          <stop offset="0" stopColor="#2e3664" />
          <stop offset=".34" stopColor="#2c3460" />
          <stop offset=".42" stopColor="#212955" />
          <stop offset=".59" stopColor="#202853" />
          <stop offset=".63" stopColor="#2a3364" />
          <stop offset=".66" stopColor="#313b6f" />
          <stop offset=".684" stopColor="#323c72" />
          <stop offset=".816" stopColor="#313b6f" />
          <stop offset=".842" stopColor="#2b3466" />
          <stop offset=".868" stopColor="#222a5a" />
          <stop offset=".895" stopColor="#1d2757" />
          <stop offset="1" stopColor="#1b2658" />
        </radialGradient>
        <linearGradient id={at("gold")} gradientUnits="userSpaceOnUse" x1="0" y1="-16" x2="0" y2="18.5">
          <stop offset="0" stopColor="#e6d8a3" />
          <stop offset="1" stopColor="#d1c385" />
        </linearGradient>
        <clipPath id={at("band")}>
          <path fillRule="evenodd" d={BAND} />
        </clipPath>
      </defs>
      <circle r="38.4" fill={`url(#${at("disc")})`} />
      <path fill="#1b2658" d="M-6 37.4H6L0 46Z" />
      <path clipPath={`url(#${at("band")})`} fill="none" stroke="#1c2757" strokeWidth="2.6" d={BAND_CUTS} />
      <path fill="none" stroke={`url(#${at("line")})`} strokeWidth="4.15" strokeLinejoin="round" d={LINE} />
      <path fill={`url(#${at("line")})`} d={TIP} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -15.83)">
        {digits.map((digit, index) => (
          <g key={index} transform={`translate(${digit.x.toFixed(2)} 0)`}>
            <path stroke="#141a3c" strokeOpacity=".55" strokeWidth="7.4" d={digit.d} />
            <path stroke={`url(#${at("gold")})`} strokeWidth="5.5" d={digit.d} />
          </g>
        ))}
      </g>
    </svg>
  )
}

/**
 * The ring as a mark of an arcana page, nothing to press; faded with a question mark while the page is not known. A host
 * that shows something when the mark is pointed at wraps it.
 */
export function ArcanaRingMark({
  level,
  locale,
  className,
  style,
}: {
  level: number | null
  locale: string
  className?: string
  style?: CSSProperties
}) {
  const text = localeText(locale)
  return (
    <span
      className={className ? `aov-arcana-ring ${className}` : "aov-arcana-ring"}
      role="img"
      aria-label={
        level === null
          ? text("Bảng ngọc chưa rõ", "Arcana page not known")
          : text(`Bảng ngọc cấp ${level}`, `Arcana page level ${level}`)
      }
      data-empty={level === null ? "" : undefined}
      style={style}
    >
      <ArcanaLevelRingArt level={level} />
    </span>
  )
}

const OPEN_DELAY = 120
const CLOSE_DELAY = 160

/**
 * The ring before an arcana page, as on the game's Prepare screen, with the page's level in it. Hovering, focusing or
 * pressing it shows `card` (`ArcanaPagePeek` gives it the page's card), or else what the page gives in all, the way
 * holding the ring does in the game. A page with neither draws the ring alone.
 */
export function ArcanaLevelRing({
  level,
  totals,
  card,
  locale,
  className,
}: {
  level: number
  totals: readonly ArcanaStat[]
  card?: ReactNode
  locale: string
  className?: string
}) {
  const text = localeText(locale)
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const anchor = useRef<HTMLButtonElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const classes = className ? `aov-arcana-ring ${className}` : "aov-arcana-ring"
  const label = text(`Bảng ngọc cấp ${level}`, `Arcana page level ${level}`)

  if (!totals.length && !card) return <ArcanaRingMark level={level} locale={locale} className={className} />

  const later = (next: boolean, delay: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(next), delay)
  }
  const close = () => {
    clearTimeout(timer.current)
    pinned.current = false
    setOpen(false)
  }
  /** A press keeps open what hovering started; the next one closes it. */
  const press = (event: MouseEvent | KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
    clearTimeout(timer.current)
    if (pinned.current) close()
    else {
      pinned.current = true
      setOpen(true)
    }
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && !pinned.current) later(false, CLOSE_DELAY)
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <PopoverPrimitive.Anchor asChild>
        <button
          ref={anchor}
          type="button"
          className={classes}
          aria-label={
            card
              ? text(`${label}, xem bảng ngọc`, `${label}, see the page`)
              : text(`${label}, xem tổng chỉ số`, `${label}, see its totals`)
          }
          aria-expanded={open}
          data-open={open || undefined}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") later(true, OPEN_DELAY)
          }}
          onPointerLeave={leave}
          onClick={press}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") press(event)
            if (event.key === "Escape") close()
          }}
        >
          <ArcanaLevelRingArt level={level} />
        </button>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          className="aov-arcana-ring-popup"
          side="top"
          sideOffset={2}
          collisionPadding={12}
          arrowPadding={10}
          aria-label={card ? text("Bảng ngọc", "Arcana page") : text("Tổng chỉ số ngọc", "Arcana page totals")}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (anchor.current?.contains(event.target as Node)) event.preventDefault()
          }}
          onPointerEnter={() => clearTimeout(timer.current)}
          onPointerLeave={leave}
          // React events bubble through the portal, so a click here would still reach a surrounding link or button.
          onClick={(event) => event.stopPropagation()}
        >
          {card ?? (
            <>
              <p className="aov-arcana-ring-title">{text("Tổng chỉ số ngọc", "Arcana page totals")}</p>
              <ArcanaTotals totals={totals} locale={locale} />
            </>
          )}
          <PopoverPoint />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
