import type { ReactNode } from "react"
import { GearFrame } from "@aov/ui/components/gear-frame"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { HeroGlyph } from "../../components/hero-glyph"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  HERO_POSITIONS,
  heroOptionShort,
  localizedHeroOptions,
  type HeroPosition,
} from "../../lib/hero-classifications"
import { patchDayLabel } from "../../lib/patch-day-label"
import { warehouseImage } from "../../lib/warehouse-types"
import type { TierStep } from "./model/matchup-file"
import type { LaneStanding, MatchupHero, MatchupSide } from "./model/matchup-model"
import { hasMoved, tierOf } from "./model/matchup-tiers"
import { CHANGE_WORDS, sideTitle } from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"
import "./matchup-parts.css"

/** A hero's face; the place it stands in sizes it with --wiki-matchup-face. The card of a hero points at it. */
export function MatchupFace({ code, guess, children }: { code: string; guess?: boolean; children?: ReactNode }) {
  const { heroOf, heroName } = useMatchupsData()
  const head = heroOf(code)?.head?.currentVersion
  return (
    <span className="wiki-matchup-face" data-guess={guess || undefined} data-peek-point="" aria-hidden="true">
      <span>
        {head ? (
          <WikiImage src={head.url} focus={head.focalPoint} frameWidth={84} alt="" width="84" height="84" />
        ) : (
          heroName(code).charAt(0)
        )}
      </span>
      {children}
    </span>
  )
}

/** An item in its socket. */
export function MatchupItem({ code, size = 44 }: { code: string; size?: number }) {
  const { itemOf } = useMatchupsData()
  const item = itemOf(code)
  const image = item && warehouseImage(item)
  return (
    <span className="wiki-matchup-item" data-peek-point="" aria-hidden="true">
      <GearFrame kind="item" size={size} empty={!image}>
        {image ? <WikiImage src={image} alt="" width="80" height="80" /> : <WikiIcon name="items" size={20} />}
      </GearFrame>
    </span>
  )
}

/** A step of the tiers: the tier's mark with its sign. */
export const StepMark = ({ step, size = 20 }: { step: TierStep; size?: number }) => (
  <HeroTierMark {...tierOf(step)} size={size} />
)

/** A count drawn as marks: how sure a pair is, how hard a hero is to play. The words stand beside it or in its name. */
export function Pips({ count, of = 3 }: { count: number; of?: number }) {
  return (
    <span className="wiki-matchup-pips" aria-hidden="true">
      {Array.from({ length: of }, (_, at) => (
        <i key={at} data-on={at < count || undefined} />
      ))}
    </span>
  )
}

/** The parts of a game, lit where the hero is strong. */
export function GamePartsMark({ parts }: { parts: readonly boolean[] }) {
  return (
    <span className="wiki-matchup-span" aria-hidden="true">
      {parts.map((on, at) => (
        <i key={at} data-on={on || undefined} />
      ))}
    </span>
  )
}

/** Risen or fallen since the players' list, on the corner of a face. */
export const MovedMark = ({ standing }: { standing: LaneStanding }) =>
  hasMoved(standing) && <MoveMark risen={standing.players < standing.playersListed} corner />

export const MoveMark = ({ risen, corner }: { risen: boolean; corner?: boolean }) => (
  <svg
    className="wiki-matchup-move"
    data-way={risen ? "up" : "down"}
    data-corner={corner || undefined}
    viewBox="0 0 8 8"
    aria-hidden="true"
  >
    <path d={risen ? "M4 .8 7.6 7H.4Z" : "M4 7.2.4 1h7.2Z"} />
  </svg>
)

/** Who beats the hero: a broken shield, for the danger to it. Whom it beats: its sword. */
function SideMark({ side }: { side: MatchupSide }) {
  return (
    <svg className="wiki-matchup-side-mark" viewBox="0 0 24 24" aria-hidden="true">
      {side === "beatenBy" ? (
        <>
          <path d="M11.2 2.9 4 5.5v6c0 4.8 2.9 8.2 7 9.9l-1.1-5.7 2.7-4.1-3.2-3.3Z" />
          <path d="M13.3 3 20 5.5v6c0 4.8-2.9 8.2-6.9 9.9l-1-5.5 2.9-4.5-3.2-3.5Z" />
        </>
      ) : (
        <>
          <path d="m21.5 2.5-.6 5.2-10 9.7-4.3-4.3 9.7-10Z" />
          <path d="m4.3 12.7 7 7M7 17l-3.7 3.7" fill="none" strokeWidth="2.6" />
        </>
      )}
    </svg>
  )
}

/** Protection, bought or swapped in for a fight whatever the role: the mark the match pages of Stream give it. */
export const GuardMark = () => (
  <svg className="wiki-matchup-guard" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5 20 6v5.5c0 4.6-3.3 8.1-8 10-4.7-1.9-8-5.4-8-10V6l8-3.5Z" />
  </svg>
)

/** The name of a side after its mark. */
export function SideTitle({ side, code }: { side: MatchupSide; code: string }) {
  const { heroName } = useMatchupsData()
  const text = useWikiText()
  return (
    <>
      <SideMark side={side} />
      {sideTitle(side, heroName(code), text)}
    </>
  )
}

/** The lanes with their names in the reader's language. */
export function useLanes() {
  const { locale } = useWikiContext()
  const lanes = localizedHeroOptions(HERO_POSITIONS, locale)
  return {
    lanes,
    lane: (value: HeroPosition) => lanes.find((option) => option.value === value)!,
  }
}

/**
 * How the hero stands in each lane it can take: it has no one tier. `brief` leaves the lanes' names to screen readers,
 * and `marked` is the lane the page is narrowed to.
 */
export function LaneTiers({
  lanes,
  size,
  brief = false,
  marked,
}: {
  lanes: readonly LaneStanding[]
  size: number
  brief?: boolean
  marked?: HeroPosition | null
}) {
  const { lane } = useLanes()
  return (
    <ul className="wiki-matchup-lanes" data-brief={brief || undefined}>
      {lanes.map((standing) => {
        const option = lane(standing.lane)
        return (
          <li key={standing.lane} data-marked={standing.lane === marked || undefined}>
            <StepMark step={standing.step} size={size} />
            <span>
              <HeroGlyph name={option.glyph} />
              <span className={brief ? "sr-only" : undefined}>{heroOptionShort(option)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** What the patches since the players' list did to a hero, in one line; nothing where they did nothing. */
export function useChanges() {
  const text = useWikiText()
  return (hero: MatchupHero) =>
    (hero.changes ?? []).map(([day, kind]) => `${text(...CHANGE_WORDS[kind]!)} ${patchDayLabel(day, "UTC")}`).join(", ")
}
