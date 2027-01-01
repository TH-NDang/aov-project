import { useEffect, useRef, useState } from "react"
import { StreamIcon } from "../../../../components/stream-icon"
import { useStreamLocale } from "../../../../components/stream-locale"
import { MOVE } from "./use-map-lands"
import "./year-strip.css"

/** How long each year stays while the years are played. */
const STAY = MOVE + 700

/** The years along the foot of the map: one is chosen, or all of them play from the first to now. */
export function YearStrip({
  years,
  year,
  onChange,
}: {
  years: number[]
  year: number
  onChange: (year: number) => void
}) {
  const { text } = useStreamLocale()
  const [playing, setPlaying] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  const last = years.at(-1)!
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => (year < last ? onChange(year + 1) : setPlaying(false)), STAY)
    return () => window.clearTimeout(timer)
  }, [last, onChange, playing, year])
  useEffect(() => {
    const box = row.current
    const chosen = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (box && chosen) box.scrollLeft = chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2
  }, [year])
  if (years.length < 2) return null
  return (
    <div className="tm-years" role="group" aria-label={text("Năm", "Year")}>
      <button
        type="button"
        className="tm-play"
        aria-label={playing ? text("Dừng", "Pause") : text("Xem qua từng năm", "Play through the years")}
        onClick={() => {
          if (!playing && year === last) onChange(years[0]!)
          setPlaying(!playing)
        }}
      >
        <StreamIcon name={playing ? "pause" : "play"} size={16} />
      </button>
      <div ref={row}>
        {years.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={one === year}
            onClick={() => {
              setPlaying(false)
              onChange(one)
            }}
          >
            {one}
          </button>
        ))}
      </div>
    </div>
  )
}
