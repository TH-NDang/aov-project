import { useMemo, useState, type Ref } from "react"
import { useQuery } from "@tanstack/react-query"
import type { Side } from "@aov/ui/lib/battle-map"
import { SIDES, type Statue } from "@aov/ui/lib/map-sight"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes } from "../../../lib/hero-forms"
import { MOST, NOTE, teamOf, type Formation } from "./map-formation"
import { StatueFace, useStatueName, type HeroesByCode } from "./map-statues"
import "./map-teams.css"

const SHORT_NAMES: Record<Side, [string, string]> = { BLUE: ["Xanh", "Blue"], RED: ["Đỏ", "Red"] }

/** The heroes one can be, by code; they are only asked for once the reader puts some on the map. */
export function useHeroesByCode(wanted: boolean): HeroesByCode {
  const scope = useWikiContext()
  const heroes = useQuery({ ...heroCatalogQuery(scope), enabled: wanted })
  return useMemo(() => new Map(libraryHeroes(heroes.data?.items ?? []).map((hero) => [hero.code, hero])), [heroes.data])
}

/**
 * The heroes of both sides over the foot of the board: what to do next, five places a side and a note. A press on a side
 * or on its next place makes the map wait for one of its heroes. All of it is in the address, so the page's own link
 * shares it.
 */
export function MapTeams({
  ref,
  formation,
  heroes,
  team,
  onTeam,
  onPlant,
  onHero,
  onRemove,
  onNote,
}: {
  ref?: Ref<HTMLElement>
  formation: Formation
  heroes: HeroesByCode
  /** The side a press on the map puts a hero down for. */
  team: Side
  onTeam: (side: Side) => void
  /** Puts a hero of a side where its roles play, for a reader who has no pointer to say where. */
  onPlant: (side: Side) => void
  /** Says who the one at an index of the formation is. */
  onHero: (index: number, hero: string) => void
  onRemove: (index: number) => void
  onNote: (note: string) => void
}) {
  const text = useWikiText()
  const { statues, note } = formation
  // A press on a free place lights up the words that say to press the map, until a hero has come or gone.
  const [asked, setAsked] = useState({ times: 0, among: null as Formation["statues"] | null })
  const asks = asked.among === statues
  const own = teamOf(formation, team)
  const name = text(...SHORT_NAMES[team])
  const full = own.length >= MOST
  return (
    <section className="wiki-map-teams" ref={ref} aria-label={text("Cắm tướng", "Place heroes")}>
      <p key={asked.times} data-asked={asks || undefined}>
        {full
          ? text(`Đã đủ ${MOST} tướng ${name.toLowerCase()}.`, `All ${MOST} heroes of ${name} are placed.`)
          : text(
              `Bấm lên bản đồ để cắm tướng ${name.toLowerCase()}.`,
              `Press the map to place a hero of ${name}.`,
            )}{" "}
        {statues.length > 0 &&
          text("Kéo ghim để đổi chỗ, bấm ghim để chọn tướng.", "Drag a pin to move it, press it to pick the hero.")}
      </p>
      {SIDES.map((side) => (
        <Team
          key={side}
          side={side}
          statues={statues}
          heroes={heroes}
          chosen={side === team}
          onChoose={() => onTeam(side)}
          onAsk={() => {
            onTeam(side)
            setAsked({ times: asked.times + 1, among: statues })
          }}
          onPlant={() => onPlant(side)}
          onHero={onHero}
          onRemove={onRemove}
        />
      ))}
      <label>
        <span className="sr-only">{text("Ghi chú", "Note")}</span>
        <input
          type="text"
          maxLength={NOTE}
          placeholder={text("Ghi chú", "Note")}
          // The address is written once the reader is done, not with every letter.
          key={note}
          defaultValue={note}
          onBlur={(event) => event.target.value !== note && onNote(event.target.value)}
        />
      </label>
    </section>
  )
}

/**
 * A side by its name, which picks it as the one a press on the map plants for, and its five places: those taken
 * wear the hero, or open the heroes to choose one, and have a cross to take it off. The first free one asks for a place
 * on the map; only a key plants there and then, as it cannot point at one.
 */
function Team({
  side,
  statues,
  heroes,
  chosen,
  onChoose,
  onAsk,
  onPlant,
  onHero,
  onRemove,
}: {
  side: Side
  /** Those of both sides, by which one goes in the formation. */
  statues: readonly Statue[]
  heroes: HeroesByCode
  chosen: boolean
  onChoose: () => void
  onAsk: () => void
  onPlant: () => void
  onHero: (index: number, hero: string) => void
  onRemove: (index: number) => void
}) {
  const text = useWikiText()
  const nameOf = useStatueName(statues, heroes)
  const name = text(...SHORT_NAMES[side])
  const own = [...statues.entries()].filter(([, statue]) => statue.side === side)
  return (
    <div className="wiki-map-team" data-side={side} role="group" aria-label={name}>
      <button
        type="button"
        className="wiki-map-team-side"
        aria-pressed={chosen}
        aria-label={text(`Cắm cho phe ${name.toLowerCase()}`, `Place for ${name}`)}
        onClick={onChoose}
      >
        {name}
      </button>
      <ul>
        {own.map(([index, statue]) => {
          const called = nameOf(statue)
          return (
            <li key={index}>
              <WikiTip
                title={called}
                line={statue.hero ? undefined : text("Bấm để chọn tướng", "Press to pick the hero")}
              >
                <span className="wiki-map-team-hero">
                  <HeroQuickSwitch
                    label={text("Chọn tướng", "Pick a hero")}
                    currentHeroId={statue.hero ? heroes.get(statue.hero)?.id : undefined}
                    onHero={(hero) => onHero(index, hero)}
                    trigger={
                      <button type="button" aria-label={text(`${called}. Chọn tướng`, `${called}. Pick a hero`)}>
                        <StatueFace statue={statue} heroes={heroes} width={32} />
                      </button>
                    }
                  />
                </span>
              </WikiTip>
              <button
                type="button"
                className="wiki-map-team-off"
                aria-label={text(`Bỏ ${called}`, `Remove ${called}`)}
                onClick={() => onRemove(index)}
              >
                <WikiIcon name="close" size={10} />
              </button>
            </li>
          )
        })}
        {Array.from({ length: MOST - own.length }, (_, free) => (
          <li key={`free-${free}`}>
            <button
              type="button"
              className="wiki-map-team-free"
              disabled={free > 0}
              aria-hidden={free > 0 || undefined}
              aria-label={text(`Cắm tướng ${name.toLowerCase()}`, `Place a hero of ${name}`)}
              onClick={(event) => (event.detail ? onAsk() : onPlant())}
            >
              {!free && <WikiIcon name="plus" size={14} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
