import { useMemo, useState, type PointerEvent } from "react"
import { RankingChange } from "../../components/ranking-change"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { niceTicks } from "../../lib/chart-scale"
import { MEASURE_NAMES, measureText, type RankingRow } from "../../lib/ranking-series"
import { useElementWidth } from "../../lib/use-element-width"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace } from "./ranked-hero"
import "./meta-map.css"

const PRESENCE_TICKS = [0.1, 0.3, 1, 3, 10, 30, 100]
const EDGE = { top: 14, right: 18, bottom: 50, left: 54 }

/** How many matches of a hundred a hero shapes: those it is picked in and those it is banned from. */
const presence = (values: RankingRow["now"]) =>
  values.pickRate === null || values.banRate === null ? null : values.pickRate + values.banRate

/**
 * The board as a map: how often a hero is picked or banned from left to right, how often it wins from bottom to top. The strong
 * heroes nobody plays, and the popular ones that lose, stand out at once. Presence is on a log scale, since most
 * heroes crowd below ten percent. The hero pointed at shows where it stood before the comparison; a press opens it.
 */
export function MetaMap({
  rows,
  links,
  lit,
  compact,
  onOpen,
}: {
  rows: readonly RankingRow[]
  links: ReadonlyMap<string, HeroLink>
  /** The heroes left by the filters; the others stay on the map, faded. */
  lit: ReadonlySet<string>
  compact: boolean
  onOpen: (heroId: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [frame, width] = useElementWidth<HTMLDivElement>()
  const [read, setRead] = useState<string | null>(null)
  const height = compact ? 440 : 560
  const size = compact ? 22 : 30

  const map = useMemo(() => {
    const known = rows.filter((row) => row.now.winRate !== null && (presence(row.now) ?? 0) > 0)
    if (!known.length || !width) return null
    const wins = known.map((row) => row.now.winRate!)
    const ticks = niceTicks(Math.min(...wins), Math.max(...wins), 5)
    const shares = known.map((row) => presence(row.now)!)
    const low = Math.log10(Math.min(...shares) * 0.85)
    const high = Math.log10(Math.max(...shares) * 1.15)
    const clamp = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value))
    const x = (share: number) =>
      clamp(
        EDGE.left + ((Math.log10(share) - low) / (high - low)) * (width - EDGE.left - EDGE.right),
        EDGE.left,
        width - EDGE.right,
      )
    const y = (win: number) =>
      clamp(
        height - EDGE.bottom - ((win - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * (height - EDGE.top - EDGE.bottom),
        EDGE.top,
        height - EDGE.bottom,
      )
    const places = known
      .map((row) => {
        const before = presence(row.before)
        return {
          row,
          x: x(presence(row.now)!),
          y: y(row.now.winRate!),
          from: before && row.before.winRate !== null ? { x: x(before), y: y(row.before.winRate) } : null,
        }
      })
      .sort((a, b) => a.x - b.x)
    const shareTicks = PRESENCE_TICKS.filter((tick) => Math.log10(tick) >= low && Math.log10(tick) <= high)
    return { ticks, x, y, places, shareTicks }
  }, [rows, width, height])

  const nearest = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = { x: event.clientX - box.left, y: event.clientY - box.top }
    let best: { id: string; far: number } | null = null
    for (const place of map?.places ?? []) {
      if (!lit.has(place.row.heroId)) continue
      const far = Math.hypot(place.x - at.x, place.y - at.y)
      if (far < 30 && (!best || far < best.far)) best = { id: place.row.heroId, far }
    }
    return best?.id ?? null
  }
  const chosen = map?.places.find((place) => place.row.heroId === read)

  return (
    <div className="wiki-meta-map-frame">
      <div
        ref={frame}
        className="wiki-meta-map"
        style={{ height }}
        role="img"
        aria-label={text(
          "Biểu đồ meta: càng cao càng thắng nhiều, càng sang phải càng hay được chọn hoặc bị cấm. Các số có trong bảng Tỷ lệ.",
          "Meta chart: higher wins more, further right is picked or banned more. The numbers are in the Rates table.",
        )}
        onPointerMove={(event) => setRead(nearest(event))}
        onPointerDown={(event) => setRead(nearest(event))}
        onPointerLeave={(event) => event.pointerType === "mouse" && setRead(null)}
        onClick={() => !compact && read && onOpen(read)}
        data-reading={read ? "" : undefined}
      >
        {map && (
          <>
            <svg width={width} height={height} aria-hidden="true">
              {map.ticks.map((tick) => (
                <g key={tick}>
                  <line
                    className="wiki-meta-map-grid"
                    data-half={tick === 50 ? "" : undefined}
                    x1={EDGE.left}
                    x2={width - EDGE.right}
                    y1={map.y(tick)}
                    y2={map.y(tick)}
                  />
                  <text className="wiki-meta-map-tick" x={EDGE.left - 10} y={map.y(tick) + 4} textAnchor="end">
                    {tick.toLocaleString(locale)}%
                  </text>
                </g>
              ))}
              {map.shareTicks.map((tick) => (
                <text key={tick} className="wiki-meta-map-tick" x={map.x(tick)} y={height - 31} textAnchor="middle">
                  {tick.toLocaleString(locale)}%
                </text>
              ))}
              <text className="wiki-meta-map-axis" x={width - EDGE.right} y={height - 12} textAnchor="end">
                {text("Chọn + cấm", "Picked + banned")}
              </text>
              <text className="wiki-meta-map-axis" x={EDGE.left} y={height - 12}>
                {text("Dọc: tỷ lệ thắng", "Upward: win rate")}
              </text>
              <text className="wiki-meta-map-corner" x={EDGE.left + 8} y={EDGE.top + 20}>
                {text("Thắng nhiều, ít gặp", "Wins a lot, seldom seen")}
              </text>
              <text className="wiki-meta-map-corner" x={width - EDGE.right - 8} y={EDGE.top + 20} textAnchor="end">
                {text("Thắng nhiều, hay gặp", "Wins a lot, often seen")}
              </text>
              <text
                className="wiki-meta-map-corner"
                x={width - EDGE.right - 8}
                y={height - EDGE.bottom - 10}
                textAnchor="end"
              >
                {text("Hay gặp, thắng ít", "Often seen, wins less")}
              </text>
              {chosen?.from && (
                <g className="wiki-meta-map-move">
                  <line x1={chosen.from.x} y1={chosen.from.y} x2={chosen.x} y2={chosen.y} />
                  <circle cx={chosen.from.x} cy={chosen.from.y} r="4" />
                </g>
              )}
            </svg>
            {map.places.map((place) => (
              <span
                key={place.row.heroId}
                className="wiki-meta-map-hero"
                data-dim={lit.has(place.row.heroId) ? undefined : ""}
                data-read={place === chosen ? "" : undefined}
                style={{ left: place.x, top: place.y }}
              >
                <RankedFace link={links.get(place.row.heroId)} code={place.row.heroCode} size={size} />
              </span>
            ))}
          </>
        )}
        {chosen && !compact && (
          <span
            className="wiki-meta-map-card"
            data-side={chosen.x > width / 2 ? "left" : "right"}
            style={{ left: chosen.x, top: Math.min(chosen.y, height - 130) }}
          >
            <MapReading row={chosen.row} name={links.get(chosen.row.heroId)?.name ?? chosen.row.heroCode} />
          </span>
        )}
      </div>
      {/* A finger covers what it points at, so a phone reads the hero in a line under the map. */}
      {compact && (
        <button
          type="button"
          className="wiki-meta-map-line"
          disabled={!chosen}
          onClick={() => chosen && onOpen(chosen.row.heroId)}
        >
          {chosen ? (
            <MapReading row={chosen.row} name={links.get(chosen.row.heroId)?.name ?? chosen.row.heroCode} />
          ) : (
            text("Chạm vào một tướng để xem số liệu", "Tap a hero to read it")
          )}
        </button>
      )}
    </div>
  )
}

function MapReading({ row, name }: { row: RankingRow; name: string }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <>
      <strong>{name}</strong>
      {(["winRate", "pickRate", "banRate"] as const).map((rate) => (
        <span key={rate} className="wiki-meta-map-rate">
          <span>{text(...MEASURE_NAMES[rate].short)}</span>
          <b>{measureText(rate, row.now[rate], locale)}</b>
          <RankingChange measure={rate} change={row.change[rate]} />
        </span>
      ))}
    </>
  )
}
