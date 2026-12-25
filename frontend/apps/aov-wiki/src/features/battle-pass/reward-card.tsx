import { Link } from "react-router"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { PassPrize } from "../../lib/battle-pass"
import { retiredPassSkin } from "../../lib/battle-pass-seasons"
import type { SkinEntry } from "../../lib/skin-api"
import { LevelTag, PassNumberTag } from "./pass-prizes"
import { HeroPeek, MissingPeek, SkinPeek, type PeekHero } from "./prize-peek"
import "./reward-card.css"

/** A reward of the pass on the stage: what it is and the level that gives it, when the season lists say. */
export interface Reward {
  level: number | null
  /** The earlier pass that gave it first, for a skin offered again: it takes the level's place on the card. */
  from?: number
  prize: PassPrize<SkinEntry>
}

/** The round face of the hero a reward belongs to, before the hero's name. */
const RewardFace = ({ url }: { url?: string | null }) =>
  url ? <WikiImage className="wiki-pass-reward-face" frameWidth={24} src={url} alt="" placeholder={false} /> : null

/**
 * One reward of a pass as a tall card: a skin's portrait with its name over its foot and the hero under it, opening the
 * skin viewer. A hero given as a reward shows its own portrait and links to its page; a skin the Wiki does not have yet
 * shows its hero's face in a dashed frame, and one of a hero that left the game its own artwork. The level that gives it
 * sits on the card's corner, and a short look at the prize shows on hover.
 */
export function RewardCard({
  reward,
  heroes,
  peeks,
  onOpen,
}: {
  reward: Reward
  heroes: Map<string, HeroFace>
  peeks: Map<string, PeekHero>
  onOpen: (skin: SkinEntry) => void
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const { level, from, prize } = reward
  const tag =
    from !== undefined ? (
      <PassNumberTag className="wiki-pass-reward-level" pass={from} />
    ) : (
      level !== null && <LevelTag className="wiki-pass-reward-level" level={level} />
    )
  if (prize.kind === "skin") {
    const { skin } = prize
    const picture = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
    const face = skin.heroHead?.currentVersion?.url
    return (
      <SkinPeek skin={skin} onOpen={() => onOpen(skin)}>
        <button
          type="button"
          className="wiki-pass-reward"
          aria-label={`${text("Xem", "View")} ${skin.name} — ${skin.heroName}`}
          onClick={() => onOpen(skin)}
        >
          <span className="wiki-pass-reward-art">
            {picture && <WikiImage frameWidth={180} src={picture} alt="" loading="lazy" decoding="async" />}
          </span>
          {tag}
          <span className="wiki-pass-reward-caption">
            <strong>{skin.name}</strong>
            <small>
              <RewardFace url={face} />
              {skin.heroName}
            </small>
          </span>
        </button>
      </SkinPeek>
    )
  }
  const hero = heroes.get(prize.heroCode)
  const retired = prize.kind === "missing" ? retiredPassSkin(prize.heroCode, prize.name) : undefined
  const portrait = prize.kind === "hero" ? peeks.get(prize.heroCode)?.hero.portrait?.currentVersion?.url : retired?.art
  const face = retired?.head ?? hero?.head
  const body = (
    <>
      {portrait ? (
        <span className="wiki-pass-reward-art">
          <WikiImage frameWidth={180} src={portrait} alt="" loading="lazy" decoding="async" />
        </span>
      ) : (
        <span className="wiki-pass-reward-art" data-face>
          {hero?.head && <img src={hero.head} alt="" loading="lazy" decoding="async" />}
          {prize.kind === "missing" && (
            <small className="wiki-pass-reward-gap">{text("Chưa có trên Wiki", "Not on the Wiki yet")}</small>
          )}
        </span>
      )}
      {tag}
      <span className="wiki-pass-reward-caption">
        <strong>{prize.kind === "hero" ? (hero?.name ?? prize.heroCode) : prize.name}</strong>
        <small>
          {portrait && <RewardFace url={face} />}
          {prize.kind === "hero" ? text("Tướng", "Hero") : (retired?.heroName ?? hero?.name ?? prize.heroCode)}
        </small>
      </span>
    </>
  )
  return prize.kind === "hero" ? (
    <HeroPeek peek={peeks.get(prize.heroCode)}>
      <Link className="wiki-pass-reward" data-kind="hero" to={href(`/hero/${prize.heroCode}`)}>
        {body}
      </Link>
    </HeroPeek>
  ) : (
    <MissingPeek
      name={prize.name}
      heroCode={prize.heroCode}
      hero={hero}
      retired={retired}
      successor={retired && heroes.get(retired.successor)}
    >
      <div className="wiki-pass-reward" data-kind={retired ? "retired" : "missing"}>
        {body}
      </div>
    </MissingPeek>
  )
}
