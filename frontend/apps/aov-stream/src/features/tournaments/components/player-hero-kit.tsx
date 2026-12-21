import { useMemo, type ReactNode } from "react"
import { useQueries, useQuery } from "@tanstack/react-query"
import type { Catalog, PublishedGame } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { FeedHero } from "../../../lib/game-feed"
import { buildCounts, type PartCounts } from "../../../lib/hero-page-model"
import { KIT_GAMES, kitGames, partSelection, partsCatalog, playerKit } from "../../../lib/player-kit"
import { gameQuery, heroBuildsQuery, itemShopQuery } from "../../../lib/tournament-api"
import { usualBuild } from "../../../lib/usual-build"
import { ArcanaPeek } from "./arcana-peek"
import { EmblemCluster } from "./emblem-set"
import { ReferenceArt, ReferencePeek } from "./reference-art"
import { UsualItems } from "./usual-items"
import "./player-hero-kit.css"

/** Emblem sets and arcana pages shown side by side before the rest are only counted. */
const CHOICES = 3
/** Below this share of the games, from four games on, a part is drawn faint: it is not what the player usually takes. */
const RARE = 0.2

/** Parts counted with the catalogue that draws them. */
type Counted = PartCounts & { catalog: Catalog }

/** The game records read, and whether any is still on its way. */
const gathered = (answers: { data?: PublishedGame; isPending: boolean }[]) => ({
  games: answers.flatMap(({ data }) => (data ? [data] : [])),
  pending: answers.some(({ isPending }) => isPending),
})

/** In how many of the games that record it a part was used, said in full in its tip; nothing for a single game. */
function Count({ games, of, latest }: { games: number; of: number; latest: boolean }) {
  const { text, languageTag } = useStreamLocale()
  if (of < 2) return null
  const used = games.toLocaleString(languageTag)
  const all = of.toLocaleString(languageTag)
  return (
    <Tip
      label={text(`Dùng ở ${used}/${all} ván`, `Used in ${used} of ${all} games`)}
      line={latest ? text(`Tính ${all} ván gần nhất`, `Latest ${all} games`) : undefined}
    >
      <span className="tn-kit-count" tabIndex={0}>
        <b>{used}</b>/{all}
      </span>
    </Tip>
  )
}

/** One part of the set-up: its name above, then each way it was set, most used first. */
function Setup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="tn-kit-setup">
      <p>{title}</p>
      <ul>{children}</ul>
    </div>
  )
}

/** Choices past the ones shown, counted. */
function Others({ count, say }: { count: number; say: (count: string) => string }) {
  const { languageTag } = useStreamLocale()
  if (count <= 0) return null
  const told = count.toLocaleString(languageTag)
  return (
    <li>
      <Tip label={say(told)}>
        <span className="tn-kit-more" tabIndex={0}>
          +{told}
        </span>
      </Tip>
    </li>
  )
}

/** Places for the emblems and the stones while the games that record them are read. */
function Waiting() {
  const { text } = useStreamLocale()
  return (
    <li role="status" aria-label={text("Đang tải…", "Loading…")}>
      <span className="tn-kit-wait-art hub-skeleton" />
    </li>
  )
}

/**
 * Spells or main enchantments of the builds counted, each with its picture and in how many games it was used; pointed
 * at, either shows the part's card from the Wiki, which says those games too.
 */
function Parts({ counts, row }: { counts: Counted; row: "spells" | "enchantments" }) {
  const { text, languageTag } = useStreamLocale()
  const all = counts.of.toLocaleString(languageTag)
  return counts.parts.map(({ part, games }) => {
    const used = games.toLocaleString(languageTag)
    const selection = partSelection(part)
    return (
      <ReferencePeek
        key={part.id ?? part.name}
        catalog={counts.catalog}
        kind={row}
        selection={selection}
        extra={counts.of < 2 ? undefined : text(`Dùng ở ${used}/${all} ván`, `Used in ${used} of ${all} games`)}
      >
        <li
          className="tn-kit-part"
          data-row={row}
          data-rare={(counts.of >= 4 && games / counts.of < RARE) || undefined}
          tabIndex={0}
        >
          <ReferenceArt catalog={counts.catalog} kind={row} selection={selection} told />
          {counts.of >= 2 && (
            <span className="tn-kit-count">
              <b>{used}</b>/{all}
            </span>
          )}
        </li>
      </ReferencePeek>
    )
  })
}

/**
 * What a player brought to a hero and built on it in the games of an open row: the emblem sets, the arcana pages and
 * the spells, each most used first with the games it was used in, then the items by kind in the order they usually
 * come (usual-items.tsx). The builds of the hero tell the items and the spell; the emblem sets and the arcana pages come from the newest games that record them. Nothing shows
 * where the games record none of it.
 */
export function PlayerHeroKit({
  competitionId,
  hero,
  playerId,
  games,
}: {
  competitionId: string
  hero: FeedHero
  playerId: string
  /** The games of the row, newest first. */
  games: string[]
}) {
  const { text } = useStreamLocale()
  const builds = useQuery({ ...heroBuildsQuery(competitionId, hero.id ?? ""), enabled: !!hero.id })
  const shops = useQuery(itemShopQuery)
  const asked = games.join(" ")
  const read = useMemo(() => (builds.data ? kitGames(builds.data, asked.split(" ")) : []), [builds.data, asked])
  const records = useQueries({ queries: read.map((id) => gameQuery(id)), combine: gathered })
  const counts = useMemo(() => {
    if (!builds.data) return null
    const catalog = partsCatalog(builds.data)
    const { games: shown, enchantments, spells } = buildCounts(builds.data, asked.split(" "))
    const own = (part: PartCounts): Counted => ({ ...part, catalog })
    return { shown, catalog, enchantments: own(enchantments), spells: own(spells) }
  }, [builds.data, asked])
  const kit = useMemo(() => playerKit(records.games, playerId), [records.games, playerId])
  const usual = useMemo(
    () => (builds.data && !shops.isPending ? usualBuild(builds.data, asked.split(" "), shops.data ?? new Map()) : null),
    [builds.data, shops.data, shops.isPending, asked],
  )
  if (!hero.id || builds.isError) return null
  if (!counts || !usual)
    return (
      <div className="tn-kit-wait" role="status" aria-label={text("Đang tải trang bị…", "Loading builds…")}>
        <span className="hub-skeleton" />
      </div>
    )
  if (!counts.shown) return null
  const latest = read.length === KIT_GAMES
  const sets = kit.sets.slice(0, CHOICES)
  const pages = kit.pages.slice(0, CHOICES)
  const waiting = records.pending && !kit.setGames
  return (
    <div className="tn-kit">
      <p>{text("Thường lên", "Usual build")}</p>
      <div className="tn-kit-board">
        <div className="tn-kit-setups">
          {(waiting || kit.setGames > 0 || counts.enchantments.parts.length > 0) && (
            <Setup title={text("Phù hiệu", "Enchantments")}>
              {waiting ? (
                <Waiting />
              ) : kit.setGames > 0 ? (
                <>
                  {sets.map((choice, index) => (
                    <li key={index} className="tn-kit-choice" data-row="emblems">
                      <EmblemCluster catalog={choice.catalog} set={choice.value} />
                      <Count games={choice.games} of={kit.setGames} latest={latest} />
                    </li>
                  ))}
                  <Others
                    count={kit.sets.length - sets.length}
                    say={(count) => text(`${count} bộ khác`, `${count} other sets`)}
                  />
                </>
              ) : (
                <Parts counts={counts.enchantments} row="enchantments" />
              )}
            </Setup>
          )}
          {(waiting || kit.pageGames > 0) && (
            <Setup title={text("Ngọc", "Arcana")}>
              {waiting ? (
                <Waiting />
              ) : (
                <>
                  {pages.map((choice, index) => (
                    <li key={index} className="tn-kit-choice" data-row="arcana">
                      <ArcanaPeek catalog={choice.catalog} stones={choice.value} />
                      <Count games={choice.games} of={kit.pageGames} latest={latest} />
                    </li>
                  ))}
                  <Others
                    count={kit.pages.length - pages.length}
                    say={(count) => text(`${count} bảng khác`, `${count} other pages`)}
                  />
                </>
              )}
            </Setup>
          )}
          {counts.spells.parts.length > 0 && (
            <Setup title={text("Phụ trợ", "Spell")}>
              <Parts counts={counts.spells} row="spells" />
            </Setup>
          )}
        </div>
        {(usual.steps.length > 0 || usual.protective.length > 0) && (
          <div className="tn-kit-setup">
            <p>{text("Trang bị", "Items")}</p>
            <UsualItems build={usual} catalog={counts.catalog} name={`kit-items:${playerId}:${hero.id}`} />
          </div>
        )}
      </div>
    </div>
  )
}
