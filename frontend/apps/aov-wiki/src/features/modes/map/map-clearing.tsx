import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { GRAND, strongest, SUPER, type WaveLane } from "@aov/ui/lib/map-waves"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-marker"
import { laneShort } from "./map-parts"
import { MapSaid } from "./map-said"
import type { Battle } from "./use-battle"
import "./map-clearing.css"

const SIDES = [
  { side: "BLUE", vi: "Xanh", en: "Blue" },
  { side: "RED", vi: "Đỏ", en: "Red" },
] as const satisfies readonly { side: Side; vi: string; en: string }[]

/** Says that the soldiers are still on trial, until the owner of the site finds them right. */
export function BetaMark() {
  const text = useWikiText()
  return (
    <WikiTip
      title={text("Tính năng thử nghiệm", "Experimental feature")}
      line={text(
        "Cách lính đi và giao nhau còn sai sót so với trong trận.",
        "How the minions walk and fight still differs from a real match.",
      )}
    >
      <small className="wiki-map-beta">Beta</small>
    </WikiTip>
  )
}

/**
 * In the card of a soldier: a sword for each side, whose heroes then clear the enemy's soldiers in that lane, so its own
 * walk on into the enemy's towers. The one in use is lit, and another press on it calls the heroes off.
 */
export function LaneClearing({ lane, battle }: { lane: WaveLane; battle: Battle }) {
  const text = useWikiText()
  const { code, name } = lane.lane
  const now = battle.clearers.get(code)
  return (
    <section className="wiki-map-clearing">
      <h3>
        {text(`Dọn lính ở ${name.charAt(0).toLowerCase() + name.slice(1)}`, `Clear the minions: ${name}`)}
        <BetaMark />
      </h3>
      <div role="group">
        {SIDES.map(({ side, vi, en }) => (
          <button
            type="button"
            key={side}
            data-side={side}
            aria-pressed={now === side}
            onClick={() => battle.clear([code], now === side ? null : side)}
          >
            <SwordMark />
            {text(`${vi} dọn`, `${en} clears`)}
          </button>
        ))}
      </div>
      <p>
        {now
          ? text(
              `Lính ${now === "BLUE" ? "xanh" : "đỏ"} đang đi tiếp tới trụ.`,
              `The ${now === "BLUE" ? "blue" : "red"} minions walk on to the towers.`,
            )
          : text(
              "Bên nào dọn thì lính bên đó đi tiếp tới trụ.",
              "The minions of the side that clears walk on to the towers.",
            )}
      </p>
    </section>
  )
}

/** A sword in the middle of its blow. */
function SwordMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16.5 3.5 20 3l-.5 3.5-9.7 9.7-3-3ZM5.2 11.6l6.2 6.2M7.8 15.2l-4 4" />
      <path d="M21 10.5a11 11 0 0 1-8 9.5M17.800 13a8 8 0 0 1-3.3 3.9" />
    </svg>
  )
}

/** Under the line of the match while the lanes are not as a match begins: what has been made of them, and the way back. */
export function BattleSaid({
  content,
  images,
  battle: { lanes, fallen, clearers, reset },
  seconds,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  battle: Battle
  seconds: number
}) {
  const text = useWikiText()
  const clears = SIDES.flatMap(({ side, vi, en }) => {
    const names = lanes.filter(({ lane }) => clearers.get(lane.code) === side).map(({ lane }) => laneShort(lane.name))
    return names.length ? [text(`${vi} dọn lính: ${names.join(", ")}.`, `${en} clears: ${names.join(", ")}.`)] : []
  })
  const down = fallen.size > 0 && text(`Đã phá ${fallen.size} trụ.`, `Towers broken: ${fallen.size}.`)
  const strong = SIDES.flatMap(({ side }) => {
    const counts = strongest(lanes, side, seconds, fallen)
    return (
      [
        [SUPER, "common"],
        [GRAND, "enhanced"],
      ] as const
    ).flatMap(([code, of]) => {
      const object = content.objects.find((each) => each.code === code)
      return object && counts[of] ? [{ side, object, count: counts[of] }] : []
    })
  })
  return (
    <MapSaid action={{ name: text("Làm lại", "Reset"), onPress: reset }}>
      {[down, ...clears].filter(Boolean).join(" ")}
      {strong.length > 0 && (
        <span className="wiki-map-strong">
          {text("Mỗi đợt thêm", "More in each wave")}
          {strong.map(({ side, object, count }) => (
            <WikiTip key={side + object.code} title={object.name}>
              <b data-side={side}>
                <ObjectIcon object={object} images={images} size={18} />
                {count}
              </b>
            </WikiTip>
          ))}
        </span>
      )}
    </MapSaid>
  )
}
