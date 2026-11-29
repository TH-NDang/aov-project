import { DRAW_ORDER, FIGHT_PLACES, fightPlace } from "../../model/fight-places"

const RIVER = FIGHT_PLACES.find((place) => place.code === "song")!.shape
const LANES = FIGHT_PLACES.filter((place) => place.kind === "lane")
const BASES = { BLUE: fightPlace("nha-xanh")!.shape, RED: fightPlace("nha-do")!.shape }

/** The middle of an outline, as the mean of its corners. */
function middleOf(shape: string) {
  const numbers = shape.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
  let x = 0
  let y = 0
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    x += numbers[index]!
    y += numbers[index + 1]!
  }
  const corners = Math.max(1, Math.floor(numbers.length / 2))
  return { cx: x / corners, cy: y / corners }
}

/**
 * The 5v5 battlefield in small with the place of a fight lit, dark in both themes as the game's own map is. With
 * `onPlace` a press on an area or a lane chooses it; the names beside it do the same for the keyboard.
 */
export function FightMap({
  place,
  size,
  onPlace,
}: {
  place: string | null | undefined
  size: number
  onPlace?: (code: string) => void
}) {
  const lit = fightPlace(place)
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="esp-fight-map"
      data-choosing={onPlace ? "" : undefined}
      aria-hidden="true"
    >
      <rect width="100" height="100" className="esp-fight-map-ground" />
      <path d={BASES.BLUE} data-side="BLUE" className="esp-fight-map-base" />
      <path d={BASES.RED} data-side="RED" className="esp-fight-map-base" />
      <path d={RIVER} className="esp-fight-map-river" />
      {LANES.map((lane) => (
        <path key={lane.code} d={lane.shape} className="esp-fight-map-lane" />
      ))}
      {onPlace
        ? DRAW_ORDER.map((entry) => (
            <path
              key={entry.code}
              d={entry.shape}
              className="esp-fight-map-place"
              data-kind={entry.kind}
              data-lit={entry.code === lit?.code || undefined}
              onClick={() => onPlace(entry.code)}
            >
              <title>{entry.name}</title>
            </path>
          ))
        : lit && (
            <>
              <path d={lit.shape} className="esp-fight-map-place" data-kind={lit.kind} data-lit />
              {/* In a chip the map is a few pixels wide: a den or a forest is a dot where it lies. */}
              {lit.kind === "area" && size < 40 && (
                <circle {...middleOf(lit.shape)} r={16} className="esp-fight-map-dot" />
              )}
            </>
          )}
    </svg>
  )
}
