import { useMemo } from "react"
import { Link } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { DRAFT_TIER_WORDS, type HeroTier } from "@aov/ui/lib/hero-tier"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText, periodName } from "../../../lib/feed-words"
import {
  tierHelp,
  tierPeriods,
  tierReason,
  tierRows,
  tierRule,
  type TieredHero,
  type TierRow,
} from "../../../lib/hero-tiers"
import { playsLane, wonShare } from "../../../lib/heroes-view"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { LANES } from "../../../lib/tournament-model"
import { useEntryState } from "../../../lib/use-entry-state"
import { FewGames } from "./fact-few"
import { wonTone } from "./figure-table"
import { HeroGlanced, HeroGlances } from "./hero-glances"
import { HeroPortrait } from "./hero-portrait"
import { TierChoices } from "./hero-tier-choices"
import { Section } from "./section"
import { statsOf, type StatsData } from "./stats-data"
import "./hero-tier-board.css"

/** What the faces of the board need to know of the games they count. */
type Board = { data: StatsData; shown: number; scope: string | null; before: string; now: string }

/** A triangle in a round plate: up on solid ink, down on a quiet one. */
function MoveMark({ up = false }: { up?: boolean }) {
  return (
    <span className="tn-tier-move" data-up={up || undefined} aria-hidden="true">
      <svg viewBox="0 0 10 10" width={10} height={10}>
        <path d={up ? "M5 1.5 9 8H1z" : "M5 8.5 1 2h8z"} fill="currentColor" />
      </svg>
    </span>
  )
}

/** The sign of a hero whose tier changed since the part before: up or down, the two tiers said when pointed at. */
function MoveSign({ board, hero }: { board: Board; hero: TieredHero }) {
  const { move, line } = hero
  if (!move) return null
  return (
    <Tip label={line.hero.name} line={`${board.before}: T${move.from}, ${board.now}: T${move.to}`}>
      <span
        className="tn-tier-moved"
        role="img"
        tabIndex={0}
        aria-label={`${board.before}: T${move.from}, ${board.now}: T${move.to}`}
      >
        <MoveMark up={move.to < move.from} />
      </span>
    </Tip>
  )
}

/** A hero's face and name, leading to its page. */
function TierFace({ board, hero }: { board: Board; hero: TieredHero }) {
  const { hero: who } = hero.line
  return (
    <HeroGlanced hero={who}>
      <Link className="tn-tier-face" to={statsHref(board.data.view.id, { hero: who, scope: board.scope })}>
        <HeroPortrait hero={who} />
        <span>{who.name}</span>
      </Link>
    </HeroGlanced>
  )
}

/** The two numbers a tier is made of, in words: the share of games the hero was seen in and the share it won. */
function TierFigures({ board, hero }: { board: Board; hero: TieredHero }) {
  const { text, languageTag } = useStreamLocale()
  const { line, reading } = hero
  const presence = shareText(line.seen, board.shown)
  const share = wonShare(line)
  // Too few games for a share are told as they are.
  const won = share ?? (line.picks ? `${line.wins}/${line.wins + line.losses}` : "–")
  const said = [
    text(
      `Có mặt ${line.seen} trong ${gamesText(board.shown, text, languageTag)}`,
      `Seen in ${line.seen} of ${gamesText(board.shown, text, languageTag)}`,
    ),
    line.picks ? text(`thắng ${line.wins}, thua ${line.losses}`, `won ${line.wins}, lost ${line.losses}`) : null,
  ]
  const reason = tierReason(reading, text)
  return (
    <Tip label={reason ?? line.hero.name} line={said.filter(Boolean).join(", ")}>
      <span className="tn-tier-figures" tabIndex={0}>
        <span>{text(`Có mặt ${presence}`, `Seen ${presence}`)}</span>
        <span data-tone={share ? wonTone(line.wins, line.losses) : undefined}>
          {text(`Thắng ${won}`, `Won ${won}`)}
        </span>
      </span>
    </Tip>
  )
}

/** The head of a tier: its plate, what it says of its heroes and how many they are. */
function TierHead({ tier, count }: { tier: HeroTier; count: number }) {
  const { text } = useStreamLocale()
  const heroes = text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
  return (
    <div className="tn-tier-head">
      <Tip label={text(...DRAFT_TIER_WORDS[tier])} line={tierRule(tier, text)}>
        <HeroTierMark tier={tier} size={tier < 2 ? 34 : 26} tabIndex={0} />
      </Tip>
      <span>
        <b>{text(...DRAFT_TIER_WORDS[tier])}</b>
        <small>{heroes}</small>
      </span>
    </div>
  )
}

/** Unfolds the last tier, whose many heroes hardly anybody picks. */
function TierRest({ count, open }: { count: number; open: () => void }) {
  const { text } = useStreamLocale()
  return (
    <button type="button" className="tn-tier-rest" onClick={open}>
      {text(`Xem thêm ${count} tướng`, `See ${count} more heroes`)}
      <StreamIcon name="chevronDown" size={14} />
    </button>
  )
}

/** One tier: its head, then its heroes; the higher the tier, the larger the faces and the more they say. */
function TierLine({ board, row: { tier, heroes } }: { board: Board; row: TierRow }) {
  const [all, showAll] = useEntryState<boolean>("tier-rest", false)
  // The last tier is long and seldom asked for: folded, it still shows the heroes that fell into it.
  const faces = tier < 4 || all ? heroes : heroes.filter(({ move }) => move)
  const rest = heroes.length - faces.length
  return (
    <li className="tn-tier" data-tier={tier}>
      <TierHead tier={tier} count={heroes.length} />
      {faces.length > 0 && (
        <ol>
          {faces.map((hero) => (
            <li key={hero.line.hero.key}>
              <TierFace board={board} hero={hero} />
              <MoveSign board={board} hero={hero} />
              {tier < 2 && <TierFigures board={board} hero={hero} />}
            </li>
          ))}
        </ol>
      )}
      {rest > 0 && <TierRest count={rest} open={() => showAll(true)} />}
    </li>
  )
}

/**
 * The heroes of a competition in tiers, T0 to T4, worked out from how often the teams fought over them in the draft and
 * a little from what they won. One part of the competition can be looked at alone, and marks then tell the heroes whose
 * tier changed since the part before it by more than chance.
 */
export function HeroTierBoard({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { whole } = data
  const periods = useMemo(() => tierPeriods(whole), [whole])
  const [part, choosePart] = useEntryState<string | null>("tier-part", null)
  const [picked, chooseLane] = useEntryState<Lane | null>("tier-lane", null)
  const at = periods.findIndex(({ key }) => key === part)
  const [period, before] = [periods[at] ?? null, periods[at - 1] ?? null]
  const own = useMemo(() => (period ? statsOf(whole, period.key) : data), [data, whole, period])
  const rows = useMemo(() => tierRows(own, before && statsOf(whole, before.key)), [own, whole, before])
  const lanes = useMemo(
    () => LANES.filter((lane) => rows.some(({ heroes }) => heroes.some(({ line }) => playsLane(line, lane)))),
    [rows],
  )
  if (!rows.some(({ heroes }) => heroes.length > 0)) return null
  const lane = lanes.find((item) => item === picked) ?? null
  const shown = lane
    ? rows.map(({ tier, heroes }) => ({ tier, heroes: heroes.filter(({ line }) => playsLane(line, lane)) }))
    : rows
  const board: Board = {
    data: own,
    shown: own.counted.shown,
    scope: own.period?.key ?? null,
    before: before ? periodName(before, text, languageTag) : "",
    now: period ? periodName(period, text, languageTag) : "",
  }
  const moved = shown.some(({ heroes }) => heroes.some(({ move }) => move))
  const Key = compact ? "p" : "span"
  const key = moved && (
    <Key className="tn-tier-key">
      <MoveMark up />
      <MoveMark />
      {text(`so với ${board.before}`, `since ${board.before}`)}
    </Key>
  )
  const tiers = (
    <ol className="tn-tiers">
      {shown
        .filter(({ heroes }) => heroes.length > 0)
        .map((row) => (
          <TierLine key={row.tier} board={board} row={row} />
        ))}
    </ol>
  )
  return (
    <Section
      rank="part"
      title={text("Bảng tier", "Tier list")}
      help={tierHelp(text)}
      note={!compact && key}
      control={
        <TierChoices
          lanes={lanes}
          lane={lane}
          chooseLane={chooseLane}
          periods={periods}
          period={period?.key ?? null}
          choosePeriod={choosePart}
        />
      }
    >
      {compact && key}
      {/* The cards of the faces count what the board counts. */}
      {period ? <HeroGlances data={own}>{tiers}</HeroGlances> : tiers}
      {/* Few games in all are told under the lanes. */}
      {period && <FewGames games={own.counted.shown} />}
    </Section>
  )
}
