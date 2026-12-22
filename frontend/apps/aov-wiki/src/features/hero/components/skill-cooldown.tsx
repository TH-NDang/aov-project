import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import {
  COOLDOWN_REDUCTION_CAP,
  COOLDOWN_REDUCTION_STEP,
  COOLDOWN_REDUCTION_STOPS,
  cooldownReading,
  reducedRanks,
} from "../../../lib/cooldown-reduction"
import { useCooldownReduction } from "../../../lib/use-cooldown-reduction"
import "./skill-cooldown.css"

/** How long the pointer rests on the chip before the card opens, and how long it may be away before it closes. */
const OPEN_DELAY = 120
const CLOSE_DELAY = 220

/**
 * A skill's cooldown chip, which opens a card to try cooldown reduction on it: a slider that stops at every step up to
 * the game's cap, and the cooldown at each rank at the step chosen. The chip reads the reduction too, marked with it,
 * so the reader always sees what is applied.
 *
 * A mouse opens the card by resting on the chip, and it closes once the pointer has left both. A tap, a click or a key
 * opens it to stay until a press outside or Escape; so does moving the slider, so a drag that strays off the card does
 * not close it.
 */
export function SkillCooldown({
  ranks,
  cooldown,
  listed,
}: {
  /** The cooldown in seconds at each rank, or null for a skill without a level table. */
  ranks: readonly number[] | null
  /** The skill's one cooldown, for a skill without one at each rank. */
  cooldown: number | null
  /** The cooldown as the game lists it, shown while no reduction is set; null reads it from the numbers. */
  listed: ReactNode | null
}) {
  const text = useWikiText()
  const id = useId()
  const [reduction, setReduction] = useCooldownReduction()
  const [open, setOpen] = useState(false)
  // Held open: by a press rather than the pointer resting on the chip, so leaving it does not close it.
  const [held, setHeld] = useState(false)
  // Whether the card on screen was opened by a press, which takes the focus into it and back to the chip after.
  const pressed = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const wait = (then: () => void, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(then, delay)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const change = (next: boolean) => {
    window.clearTimeout(timer.current)
    if (next) pressed.current = true
    setOpen(next)
    setHeld(next)
  }
  const rest = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return
    if (open) window.clearTimeout(timer.current)
    else
      wait(() => {
        pressed.current = false
        setOpen(true)
      }, OPEN_DELAY)
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || held) return
    wait(() => setOpen(false), CLOSE_DELAY)
  }

  const base = reducedRanks(ranks, cooldown, 0)
  const values = reducedRanks(ranks, cooldown, reduction)
  const same = values.every((value) => value === values[0])
  const reading = cooldownReading(ranks, cooldown, reduction)
  const listedRanks = same ? values.slice(0, 1) : values

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger
        className="wiki-cooldown-chip"
        data-reduced={reduction > 0 || undefined}
        onPointerEnter={rest}
        onPointerLeave={leave}
        onClick={(event) => {
          // The card the pointer opened is kept by a click on the chip, not closed.
          if (!open || held) return
          event.preventDefault()
          setHeld(true)
        }}
      >
        <small>{text("Hồi chiêu", "Cooldown")}</small>
        <span>{reduction > 0 || !listed ? reading : listed}</span>
        {reduction > 0 && <span className="wiki-cooldown-chip-cut">−{reduction}%</span>}
        <WikiIcon name="settings" size={14} />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="wiki-cooldown-card"
        onPointerEnter={rest}
        onPointerLeave={leave}
        onPointerDown={() => setHeld(true)}
        // A card the pointer opened leaves the focus where it was; one opened by a press takes it to the slider.
        onOpenAutoFocus={(event) => !pressed.current && event.preventDefault()}
        onCloseAutoFocus={(event) => !pressed.current && event.preventDefault()}
      >
        <div className="wiki-cooldown-head">
          <label htmlFor={id}>{text("Giảm hồi chiêu", "Cooldown Speed")}</label>
          <output htmlFor={id}>{reduction}%</output>
        </div>
        <div
          className="wiki-cooldown-slider"
          style={{ "--wiki-cooldown-at": reduction / COOLDOWN_REDUCTION_CAP } as CSSProperties}
        >
          <input
            id={id}
            type="range"
            min={0}
            max={COOLDOWN_REDUCTION_CAP}
            step={COOLDOWN_REDUCTION_STEP}
            value={reduction}
            aria-valuetext={`${reduction}%`}
            onChange={(event) => setReduction(Number(event.target.value))}
          />
          {/* A notch for every step; its number is a shortcut to it, the slider itself is what a keyboard moves. */}
          <div className="wiki-cooldown-stops" aria-hidden="true">
            {COOLDOWN_REDUCTION_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                tabIndex={-1}
                data-on={stop === reduction || undefined}
                data-passed={stop < reduction || undefined}
                style={{ "--wiki-cooldown-stop": stop / COOLDOWN_REDUCTION_CAP } as CSSProperties}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => setReduction(stop)}
              >
                {stop}
              </button>
            ))}
          </div>
        </div>
        <dl
          className="wiki-cooldown-ranks"
          style={{ "--wiki-cooldown-ranks": listedRanks.length } as CSSProperties}
          aria-label={text("Hồi chiêu theo cấp chiêu", "Cooldown by ability level")}
        >
          {listedRanks.map((value, index) => (
            <div key={index}>
              <dt>{same ? text("Mọi cấp", "Every level") : text(`Cấp ${index + 1}`, `Lv ${index + 1}`)}</dt>
              <dd>
                <strong>{value}s</strong>
                {reduction > 0 && (
                  <del>
                    <span className="sr-only">{text("gốc ", "base ")}</span>
                    {base[index]}s
                  </del>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  )
}
