import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { SIDE_NAMES, type Side } from "@aov/ui/lib/battle-map"
import { lightOf, seersOf, shareLit, type Statue, type Watch } from "@aov/ui/lib/map-sight"
import { HeroQuickSwitch } from "../../../components/hero-quick-switch"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes } from "../../../lib/hero-forms"
import { MapChoice } from "./map-choice"
import { MOST, NOTE, SIDES, type Formation } from "./map-formation"
import { MapPanel, PanelButton } from "./map-panel"
import type { HeroesByCode } from "./map-statues"
import "./map-sight.css"

export const SIGHT_ID = "wiki-map-sight"

/** The heroes a map can stand, by code; they are only asked for once the reader looks at what a side sees. */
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
      icon={
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      }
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
 * What a side sees and the heroes that make it so: whose sight the board shows, a row of places for the heroes of each
 * side, and a note. All of it is in the address, so the page's own link shares it.
 */
export function MapSight({
  formation,
  heroes,
  watch,
  onSide,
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
  onSide: (side: Side | null) => void
  /** A hero chosen for a side, in place of another when `instead` names one. */
  onHero: (side: Side, hero: string, instead?: string) => void
  onRemove: (statue: Statue) => void
  onNote: (note: string) => void
  onReset: () => void
  /** Without it the panel has no button to close, as in a drawer. */
  onClose?: () => void
}) {
  const text = useWikiText()
  const { side, statues, note } = formation
  // Without the soldiers: they come and go with the match, and a number that never rests says nothing.
  const lit = useMemo(() => (watch ? Math.round(shareLit(lightOf(seersOf(watch, []), []))) : 0), [watch])
  const whose = side && text(...SIDE_NAMES[side])
  return (
    <MapPanel
      id={SIGHT_ID}
      title={text("Tầm nhìn", "Vision")}
      changed={statues.length > 0 || !!note}
      onReset={onReset}
      onClose={onClose}
    >
      <MapChoice<Side | null>
        name={text("Nhìn theo", "Seen by")}
        options={[
          { value: "BLUE", label: text("Xanh", "Blue") },
          { value: "RED", label: text("Đỏ", "Red") },
          { value: null, label: text("Tắt", "Off") },
        ]}
        value={side}
        onChange={onSide}
      />
      {SIDES.map((each) => (
        <Team
          key={each}
          side={each}
          team={statues.filter((statue) => statue.side === each)}
          heroes={heroes}
          onHero={onHero}
          onRemove={onRemove}
        />
      ))}
      <p className="wiki-map-sight-said">
        {!statues.length
          ? text("Thêm tướng rồi kéo trên bản đồ", "Add heroes, then drag them on the map")
          : whose
            ? text(`Trụ và tướng ${whose.toLowerCase()} soi ${lit}% bản đồ`, `${whose} towers and heroes light ${lit}%`)
            : text("Chọn phe để xem vùng tối", "Pick a side to see the dark")}
      </p>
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
      <WikiShareButton worded className="wiki-map-sight-share" disabled={!side && !statues.length} />
    </MapPanel>
  )
}

/** The heroes of a side, each a way to another hero with a cross to take it off, and a free place while there is one. */
function Team({
  side,
  team,
  heroes,
  onHero,
  onRemove,
}: {
  side: Side
  team: readonly Statue[]
  heroes: HeroesByCode
  onHero: (side: Side, hero: string, instead?: string) => void
  onRemove: (statue: Statue) => void
}) {
  const text = useWikiText()
  const name = text(...SIDE_NAMES[side])
  return (
    <div className="wiki-map-sight-team" data-side={side} role="group" aria-label={name}>
      <span aria-hidden="true">{name}</span>
      <ul>
        {team.map((statue) => {
          const hero = heroes.get(statue.hero)
          const called = hero?.name ?? statue.hero
          const face = (hero?.head ?? hero?.portrait)?.currentVersion?.url
          return (
            <li key={statue.hero}>
              <WikiTip title={called}>
                <span className="wiki-map-sight-hero">
                  <HeroQuickSwitch
                    currentHeroId={hero?.id}
                    onHero={(code) => onHero(side, code, statue.hero)}
                    trigger={
                      <button type="button" aria-label={text(`Đổi ${called}`, `Change ${called}`)}>
                        {face ? <WikiImage src={face} frameWidth={44} alt="" /> : called.charAt(0)}
                      </button>
                    }
                  />
                </span>
              </WikiTip>
              <button
                type="button"
                className="wiki-map-sight-off"
                aria-label={text(`Bỏ ${called}`, `Remove ${called}`)}
                onClick={() => onRemove(statue)}
              >
                <WikiIcon name="close" size={10} />
              </button>
            </li>
          )
        })}
        {team.length < MOST && (
          <li>
            <HeroQuickSwitch
              onHero={(code) => onHero(side, code)}
              trigger={
                <button
                  type="button"
                  className="wiki-map-sight-add"
                  aria-label={text(`Thêm tướng ${name.toLowerCase()}`, `Add a hero to ${name}`)}
                >
                  <WikiIcon name="plus" size={16} />
                </button>
              }
            />
          </li>
        )}
      </ul>
    </div>
  )
}
