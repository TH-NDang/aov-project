import { Link } from "react-router"
import { marketName } from "@aov/ui/lib/locale-text"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { PassPrize, PassSeason } from "../../lib/battle-pass"
import { PASS_SEASONS_SOURCE, retiredPassSkin } from "../../lib/battle-pass-seasons"
import type { SkinEntry } from "../../lib/skin-api"
import { HeroPeek, MissingPeek, SkinPeek, type PeekHero } from "./prize-peek"
import "./pass-prizes.css"

type OpenSkin = (skin: SkinEntry, row: readonly SkinEntry[]) => void

/** A small dark tag with cut corners, a word over a number: the level that gives a prize, or the pass that gave it. */
function NumberTag({ word, number, className }: { word: string; number: number; className?: string }) {
  return (
    <span className={className ? `wiki-pass-level ${className}` : "wiki-pass-level"}>
      <small>{word}</small> <strong>{number}</strong>
    </span>
  )
}

/** The level of the pass that gives a prize. */
export function LevelTag({ level, className }: { level: number; className?: string }) {
  return <NumberTag word={useWikiText()("Cấp", "Lv")} number={level} className={className} />
}

/** The earlier pass that gave a skin first. */
export function PassNumberTag({ pass, className }: { pass: number; className?: string }) {
  return <NumberTag word={useWikiText()("SSM", "Pass")} number={pass} className={className} />
}

/** The Wiki skins among some prizes, for the skin viewer to step through. */
export const prizeSkins = (prizes: readonly PassPrize<SkinEntry>[]) =>
  prizes.flatMap((prize) => (prize.kind === "skin" ? [prize.skin] : []))

/**
 * One prize as a small row: a square picture and its name. A skin opens the skin viewer, a hero its page; a skin the
 * Wiki does not have yet shows its hero's face in a dashed frame, and one of a hero that left the game its own face.
 * Each shows a short look at it on hover.
 */
function PrizeChip({
  prize,
  row,
  heroes,
  peeks,
  onOpenSkin,
}: {
  prize: PassPrize<SkinEntry>
  row: readonly SkinEntry[]
  heroes: Map<string, HeroFace>
  peeks: Map<string, PeekHero>
  onOpenSkin: OpenSkin
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  if (prize.kind === "skin") {
    const { skin } = prize
    const picture = skin.head?.currentVersion?.url ?? skin.portrait?.currentVersion?.url
    return (
      <SkinPeek skin={skin} onOpen={() => onOpenSkin(skin, row)}>
        <button
          type="button"
          className="wiki-pass-prize"
          aria-label={`${text("Xem", "View")} ${skin.name} — ${skin.heroName}`}
          onClick={() => onOpenSkin(skin, row)}
        >
          <span className="wiki-pass-prize-picture">
            {picture && <WikiImage frameWidth={48} src={picture} alt="" loading="lazy" decoding="async" />}
          </span>
          <span className="wiki-pass-prize-words">
            <strong>{skin.name}</strong>
            <small>{skin.heroName}</small>
          </span>
        </button>
      </SkinPeek>
    )
  }
  const hero = heroes.get(prize.heroCode)
  const face = (
    <span className="wiki-pass-prize-picture" data-face>
      {hero?.head && <img src={hero.head} alt="" loading="lazy" decoding="async" />}
    </span>
  )
  if (prize.kind === "hero")
    return (
      <HeroPeek peek={peeks.get(prize.heroCode)}>
        <Link className="wiki-pass-prize" data-kind="hero" to={href(`/hero/${prize.heroCode}`)}>
          {face}
          <span className="wiki-pass-prize-words">
            <strong>{hero?.name ?? prize.heroCode}</strong>
          </span>
        </Link>
      </HeroPeek>
    )
  const retired = retiredPassSkin(prize.heroCode, prize.name)
  return (
    <MissingPeek
      name={prize.name}
      heroCode={prize.heroCode}
      hero={hero}
      retired={retired}
      successor={retired && heroes.get(retired.successor)}
    >
      <span className="wiki-pass-prize" data-kind={retired ? "retired" : "missing"}>
        {retired ? (
          <span className="wiki-pass-prize-picture">
            <WikiImage frameWidth={48} src={retired.head} alt="" loading="lazy" decoding="async" />
          </span>
        ) : (
          face
        )}
        <span className="wiki-pass-prize-words">
          <strong>{prize.name}</strong>
          <small>{retired?.heroName ?? hero?.name ?? prize.heroCode}</small>
        </span>
      </span>
    </MissingPeek>
  )
}

/** What a pick offers: heroes, skins, or both. */
function pickLabel(prizes: readonly PassPrize<SkinEntry>[], text: ReturnType<typeof useWikiText>) {
  if (prizes.every((prize) => prize.kind === "hero")) return text("Chọn 1 tướng", "Pick 1 hero")
  if (prizes.every((prize) => prize.kind !== "hero")) return text("Chọn 1 trang phục", "Pick 1 skin")
  return text("Chọn 1 phần quà", "Pick 1 prize")
}

/**
 * The rest of what a pass held, from the season lists: the picks its levels offered, in level order, and the skins on
 * its wheel, then a line that credits the lists, or the market's announcement for a pass that market opens first.
 */
export function PassPrizes({
  season,
  heroes,
  peeks,
  onOpenSkin,
}: {
  season: PassSeason<SkinEntry>
  heroes: Map<string, HeroFace>
  peeks: Map<string, PeekHero>
  onOpenSkin: OpenSkin
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const garena = season.market && `Garena ${marketName(season.market.code, locale)}`
  const picks = season.picks.filter((pick) => pick.prizes.length > 0)
  const wheelSkins = prizeSkins(season.wheel)
  return (
    <div className="wiki-pass-prizes">
      {picks.length > 0 && (
        <section className="wiki-pass-picks" aria-labelledby="wiki-pass-picks-title">
          <h3 id="wiki-pass-picks-title">{text("Chọn quà theo cấp", "Picks by level")}</h3>
          <ol data-levels={picks.some((pick) => pick.level !== null) || undefined}>
            {picks.map((pick, index) => (
              <li key={index}>
                {pick.level !== null && <LevelTag level={pick.level} />}
                <div className="wiki-pass-pick">
                  <span className="wiki-pass-pick-label">{pickLabel(pick.prizes, text)}</span>
                  <ul className="wiki-pass-prize-list">
                    {pick.prizes.map((prize, at) => (
                      <li key={at}>
                        <PrizeChip
                          prize={prize}
                          row={prizeSkins(pick.prizes)}
                          heroes={heroes}
                          peeks={peeks}
                          onOpenSkin={onOpenSkin}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {season.wheel.length > 0 && (
        <section className="wiki-pass-wheel" aria-labelledby="wiki-pass-wheel-title">
          <h3 id="wiki-pass-wheel-title">
            {text("Vòng quay sứ mệnh", "Pass wheel")} <small>{season.wheel.length}</small>
          </h3>
          <ul className="wiki-pass-prize-grid">
            {season.wheel.map((prize, at) => (
              <li key={at}>
                <PrizeChip prize={prize} row={wheelSkins} heroes={heroes} peeks={peeks} onOpenSkin={onOpenSkin} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="wiki-pass-source">
        <WikiIcon name="external" size={12} />
        <span>
          {text("Phần thưởng theo", "Rewards from")}{" "}
          <a href={season.market?.source ?? PASS_SEASONS_SOURCE} target="_blank" rel="noreferrer">
            {garena
              ? text(`thông báo của ${garena}`, `${garena}'s announcement`)
              : text("Wiki Liên Quân Mobile trên Fandom", "the Lien Quan Mobile wiki on Fandom")}
          </a>
        </span>
      </p>
    </div>
  )
}
