import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { Side } from "@aov/ui/lib/battle-map"
import { lightOf, seersOf, shareLit, sidesOf, type Statue, type View, type Watch } from "@aov/ui/lib/map-sight"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes } from "../../../lib/hero-forms"
import { MapChoice } from "./map-choice"
import { MOST, NOTE, SIDES, teamOf, type Formation } from "./map-formation"
import { MapPanel, PanelButton } from "./map-panel"
import { EyeIcon, StatueFace, useStatueName, type HeroesByCode } from "./map-statues"
import "./map-sight.css"

export const SIGHT_ID = "wiki-map-sight"

const SHORT_NAMES: Record<Side, [string, string]> = { BLUE: ["Xanh", "Blue"], RED: ["Đỏ", "Red"] }

/** The heroes an eye can be, by code; they are only asked for once the reader looks at what a side sees. */
export function useHeroesByCode(wanted: boolean): HeroesByCode {
  const scope = useWikiContext()
  const heroes = useQuery({ ...heroCatalogQuery(scope), enabled: wanted })
  return useMemo(() => new Map(libraryHeroes(heroes.data?.items ?? []).map((hero) => [hero.code, hero])), [heroes.data])
}

/** The way to what a side sees, at the end of the line of the match; gold while the board shows it. */
export function SightButton({
  on,
  short,
  open,
  onOpen,
}: {
  on: boolean
  /** Shows the eye alone; its name comes with the pointer. */
  short: boolean
  open: boolean
  onOpen: (open: boolean) => void
}) {
  const text = useWikiText()
  const name = text("Tầm nhìn", "Vision")
  return (
    <PanelButton
      id={SIGHT_ID}
      icon={<EyeIcon size={18} />}
      name={name}
      word={short ? null : name}
      tip={short && !open}
      on={on}
      open={open}
      actions={{ onClick: () => onOpen(!open) }}
    />
  )
}

/**
 * What a side sees and the eyes that make it so: whose sight the board shows, whom a press on the map plants an eye for,
 * the eyes of each side, and a note. All of it is in the address, so the page's own link shares it.
 */
export function MapSight({
  formation,
  heroes,
  watch,
  team,
  onTeam,
  onView,
  onPlant,
  onHero,
  onRemove,
  onNote,
  onReset,
  onClose,
}: {
  formation: Formation
  heroes: HeroesByCode
  /** The sight the board shows, or null while it shows none. */
  watch: Watch | null
  /** The side a press on the map plants for. */
  team: Side
  onTeam: (side: Side) => void
  onView: (view: View | null) => void
  /** Plants an eye for a side where its roles play, for a reader who has no pointer to say where. */
  onPlant: (side: Side) => void
  /** Gives the eye at an index of the formation a hero, or takes it off. */
  onHero: (index: number, hero: string) => void
  onRemove: (index: number) => void
  onNote: (note: string) => void
  onReset: () => void
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const { view, statues, note } = formation
  // A press on a free place lights up the words that say to press the map, until an eye has come or gone.
  const [asked, setAsked] = useState({ times: 0, among: null as Formation["statues"] | null })
  const full = teamOf(formation, team).length >= MOST
  const nameOf = (side: Side) => text(...SHORT_NAMES[side])
  const plant = text(
    `Bấm lên bản đồ để cắm mắt ${nameOf(team).toLowerCase()}.`,
    `Press the map to plant an eye for ${nameOf(team)}.`,
  )
  const hint = full
    ? text(
        `Đủ ${MOST} mắt ${nameOf(team).toLowerCase()}, kéo ghim để đổi chỗ.`,
        "All five planted, drag a pin to move it.",
      )
    : statues.some(({ hero }) => !hero)
      ? `${plant} ${text("Bấm vào ghim để gán tướng.", "Press a pin to give it a hero.")}`
      : plant
  return (
    <MapPanel
      id={SIGHT_ID}
      title={text("Tầm nhìn", "Vision")}
      changed={statues.length > 0 || !!note}
      onReset={onReset}
      onClose={onClose}
    >
      <MapChoice<View | null>
        name={text("Xem", "Show")}
        options={[
          ...SIDES.map((side) => ({ value: side, label: nameOf(side) })),
          { value: "BOTH", label: text("Cả hai", "Both") },
          { value: null, label: text("Tắt", "Off") },
        ]}
        value={view}
        onChange={onView}
      />
      <p className="wiki-map-sight-said" key={asked.times} data-asked={asked.among === statues ? "" : undefined}>
        {hint}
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
      {watch && <Seen watch={watch} />}
      <label className="wiki-map-sight-note">
        <span className="sr-only">{text("Ghi chú", "Note")}</span>
        <textarea
          rows={2}
          maxLength={NOTE}
          placeholder={text("Ghi chú cho thế này", "A note on this setup")}
          // The address is written once the reader is done, not with every letter.
          key={note}
          defaultValue={note}
          onBlur={(event) => event.target.value !== note && onNote(event.target.value)}
        />
      </label>
      <WikiShareButton worded className="wiki-map-sight-share" disabled={!view && !statues.length} />
    </MapPanel>
  )
}

/**
 * How much of the map each side sees, and how much stays dark. Without the soldiers: they come and go with the match,
 * and a number that never rests says nothing.
 */
function Seen({ watch }: { watch: Watch }) {
  const text = useWikiText()
  const shares = useMemo(() => {
    const lights = sidesOf(watch.view).map((side) => ({ side, light: lightOf(seersOf(watch, side, []), []) }))
    const any = lights[0]!.light.map((lit, cell) => Math.max(lit, lights.at(-1)!.light[cell]!))
    const seen = lights.map(({ side, light }) => ({ side, share: Math.round(shareLit(light)) }))
    return [...seen, { side: null, share: 100 - Math.round(shareLit(any)) }]
  }, [watch])
  return (
    <dl className="wiki-map-sight-seen">
      {shares.map(({ side, share }) => (
        <div key={side ?? "dark"} data-side={side ?? undefined}>
          <dt>
            {side ? text(`${SHORT_NAMES[side][0]} thấy`, `${SHORT_NAMES[side][1]} sees`) : text("Vùng tối", "Dark")}
          </dt>
          <dd>{share}%</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * A side by its name, which picks it as the one a press on the map plants for, and its five places: those with an eye
 * wear its hero, or open the heroes to give it one, and have a cross to take it off. The first free one asks for a place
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
  /** The eyes of both sides, by which one goes in the formation. */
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
  const eyes = [...statues.entries()].filter(([, statue]) => statue.side === side)
  return (
    <div className="wiki-map-sight-team" data-side={side} role="group" aria-label={name}>
      <button
        type="button"
        className="wiki-map-sight-side"
        aria-pressed={chosen}
        aria-label={text(`Cắm mắt cho phe ${name.toLowerCase()}`, `Plant for ${name}`)}
        onClick={onChoose}
      >
        {name}
      </button>
      <ul>
        {eyes.map(([index, statue]) => {
          const called = nameOf(statue)
          return (
            <li key={index}>
              <WikiTip
                title={called}
                line={statue.hero ? undefined : text("Bấm để gán tướng", "Press to give it a hero")}
              >
                <span className="wiki-map-sight-eye">
                  <HeroQuickSwitch
                    label={text("Gán tướng", "Assign a hero")}
                    currentHeroId={statue.hero ? heroes.get(statue.hero)?.id : undefined}
                    onHero={(hero) => onHero(index, hero)}
                    trigger={
                      <button type="button" aria-label={text(`${called}. Gán tướng`, `${called}. Assign a hero`)}>
                        <StatueFace statue={statue} heroes={heroes} width={40} />
                      </button>
                    }
                  />
                </span>
              </WikiTip>
              <button
                type="button"
                className="wiki-map-sight-off"
                aria-label={text(`Bỏ ${called}`, `Remove ${called}`)}
                onClick={() => onRemove(index)}
              >
                <WikiIcon name="close" size={10} />
              </button>
            </li>
          )
        })}
        {Array.from({ length: MOST - eyes.length }, (_, free) => (
          <li key={`free-${free}`}>
            <button
              type="button"
              className="wiki-map-sight-free"
              disabled={free > 0}
              aria-hidden={free > 0 || undefined}
              aria-label={text(`Cắm mắt ${name.toLowerCase()}`, `Plant an eye for ${name}`)}
              onClick={(event) => (event.detail ? onAsk() : onPlant())}
            >
              {!free && <WikiIcon name="plus" size={16} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
