import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { SlideRow } from "../../components/slide-row"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passDays, passMonth, passVideoKindName, type BattlePass, type PassPrize } from "../../lib/battle-pass"
import { PASS_NAMES, PASS_NOTES, retiredPassSkin } from "../../lib/battle-pass-seasons"
import type { SkinEntry } from "../../lib/skin-api"
import { useDragScroll } from "../../lib/use-drag-scroll"
import { LevelTag, PassPrizes } from "./pass-prizes"
import { HeroPeek, MissingPeek, PassPeek, SkinPeek, usePeekHeroes, type PeekHero } from "./prize-peek"
import "./pass-stage.css"

/** The name a pass goes by: its theme when its titles name one, a name the season lists give, else its number. */
export function passTitle(pass: BattlePass<SkinEntry>, text: ReturnType<typeof useWikiText>) {
  const named = PASS_NAMES[pass.number]
  return (
    pass.name ?? (named ? text(named[0], named[1]) : text(`Sổ sứ mệnh ${pass.number}`, `Battle Pass ${pass.number}`))
  )
}

/** A reward of the pass on the stage: what it is and the level that gives it, when the season lists say. */
interface Reward {
  level: number | null
  prize: PassPrize<SkinEntry>
}

/** The pass's rewards: its season's rewards by level, then any labelled skin the lists leave out. */
function rewardsOf(pass: BattlePass<SkinEntry>): Reward[] {
  const season = pass.season?.rewards ?? []
  const listed = new Set(season.flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin] : [])))
  const others = pass.skins.filter((skin) => !listed.has(skin))
  return [...season, ...others.map((skin) => ({ level: null, prize: { kind: "skin" as const, skin } }))]
}

/** The artwork the pass opens on: its highest reward's, the one the pass is bought for, else that of any of its skins. */
function sceneOf(rewards: Reward[], skins: readonly SkinEntry[]) {
  const art = (skin: SkinEntry) => skin.art?.currentVersion?.url
  const byLevel = [...rewards].sort((a, b) => (b.level ?? 0) - (a.level ?? 0))
  const rewarded = byLevel.flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin] : []))
  return [...rewarded, ...skins].map(art).find(Boolean)
}

/**
 * One reward of a pass as a tall card: a skin's portrait with its name over its foot and the hero under it, opening the
 * skin viewer. A hero given as a reward links to its page; a skin the Wiki does not have yet shows its hero's face in a
 * dashed frame, and one of a hero that left the game its own artwork. The level that gives it sits on the card's corner, and a short look at the prize shows on hover.
 */
function RewardCard({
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
  const { level, prize } = reward
  const tag = level !== null && <LevelTag className="wiki-pass-reward-level" level={level} />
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
              {face && (
                <WikiImage className="wiki-pass-reward-face" frameWidth={24} src={face} alt="" placeholder={false} />
              )}
              {skin.heroName}
            </small>
          </span>
        </button>
      </SkinPeek>
    )
  }
  const hero = heroes.get(prize.heroCode)
  const retired = prize.kind === "missing" ? retiredPassSkin(prize.heroCode, prize.name) : undefined
  const body = (
    <>
      {retired ? (
        <span className="wiki-pass-reward-art">
          <WikiImage frameWidth={180} src={retired.art} alt="" loading="lazy" decoding="async" />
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

/** A row that scrolls sideways: drags with the mouse, snaps to its cards. */
function Rail({ className, count, children }: { className: string; count?: number; children: ReactNode }) {
  const drag = useDragScroll<HTMLElement>("horizontal")
  return (
    <SlideRow
      as="ul"
      trackRef={drag.ref}
      row={{ className, "data-count": count === undefined ? undefined : String(count), ...drag.handlers }}
    >
      {children}
    </SlideRow>
  )
}

/**
 * The pass being read, as a stage over its own artwork: its number on a plate with its theme, its days (or the month
 * of its first video) and a word on what set it apart, the steps to the passes before and after, its rewards by level,
 * its film or trailer large beside them, the picks and wheel of its levels, then its other videos and its Shorts as
 * rows.
 */
export function PassStage({
  pass,
  older,
  newer,
  faces,
  onOpenSkin,
  onOpenVideo,
  onOpenShort,
}: {
  pass: BattlePass<SkinEntry>
  older?: BattlePass<SkinEntry>
  newer?: BattlePass<SkinEntry>
  faces: Map<string, HeroFace>
  onOpenSkin: (skin: SkinEntry, row: readonly SkinEntry[]) => void
  onOpenVideo: (video: LibraryVideo) => void
  onOpenShort: (video: LibraryVideo) => void
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const heroes = useMemo(() => new Map([...faces.values()].map((face) => [face.code, face])), [faces])
  const peeks = usePeekHeroes()
  const rewards = rewardsOf(pass)
  const note = PASS_NOTES[pass.number]
  const [lead, ...rest] = pass.videos
  const scene = sceneOf(rewards, pass.skins)
  const step = (to: BattlePass<SkinEntry> | undefined, label: string, icon: "chevronLeft" | "chevronRight") =>
    to === undefined ? (
      <span className="wiki-pass-step" aria-hidden="true">
        <WikiIcon name={icon} size={18} />
      </span>
    ) : (
      <PassPeek pass={to} title={passTitle(to, text)}>
        <Link
          className="wiki-pass-step"
          to={href(`/battle-pass/${to.number}`)}
          preventScrollReset
          aria-label={`${label} ${to.number}`}
        >
          <WikiIcon name={icon} size={18} />
          <span>{to.number}</span>
        </Link>
      </PassPeek>
    )

  return (
    <section className="wiki-pass-stage" aria-labelledby="wiki-pass-stage-title" data-pass={pass.number}>
      <header className="wiki-pass-stage-head" data-scene={scene ? "" : undefined}>
        {scene && (
          <div className="wiki-pass-scene" aria-hidden="true">
            <WikiImage key={scene} frameWidth={768} src={scene} alt="" placeholder={false} />
          </div>
        )}
        {/* Which pass is read comes before the pass itself: over it on a phone, at the end of its line on a wide page. */}
        <nav className="wiki-pass-steps" aria-label={text("Mùa trước và sau", "Previous and next pass")}>
          {step(older, text("Sổ sứ mệnh", "Battle Pass"), "chevronLeft")}
          {step(newer, text("Sổ sứ mệnh", "Battle Pass"), "chevronRight")}
        </nav>
        <span className="wiki-pass-plate" aria-hidden="true">
          <small>{text("Sổ sứ mệnh", "Battle Pass")}</small>
          <strong>{pass.number}</strong>
        </span>
        <div className="wiki-pass-stage-title">
          <h2 id="wiki-pass-stage-title">
            <span className="sr-only">{text(`Sổ sứ mệnh ${pass.number}: `, `Battle Pass ${pass.number}: `)}</span>
            {passTitle(pass, text)}
          </h2>
          <MetaFacts
            className="wiki-pass-facts"
            look="pairs"
            facts={[
              pass.season && {
                key: "days",
                label: text("Thời gian", "Dates"),
                value: passDays(pass.season.from, pass.season.to, locale),
              },
              !pass.season &&
                pass.firstAt && {
                  key: "month",
                  label: text("Tháng", "Month"),
                  value: (
                    <WikiTip
                      title={passMonth(pass.firstAt, locale)}
                      line={text("Tháng có video đầu tiên trên kênh chính thức", "Month of the first official video")}
                    >
                      <span className="wiki-pass-month" tabIndex={0}>
                        {passMonth(pass.firstAt, locale)}
                      </span>
                    </WikiTip>
                  ),
                },
            ]}
          />
          {note && <p className="wiki-pass-note">{text(note[0], note[1])}</p>}
          {!rewards.length && (
            <p className="wiki-pass-none">
              {text("Trang phục của mùa này chưa có trên Wiki.", "This pass's skins are not on the Wiki yet.")}
            </p>
          )}
        </div>
      </header>

      <div className="wiki-pass-stage-body" data-lead={lead && rewards.length ? "video" : undefined}>
        {rewards.length > 0 && (
          <div className="wiki-pass-rewards">
            <Rail className="wiki-pass-reward-row" count={rewards.length}>
              {rewards.map((reward, index) => (
                <li key={index}>
                  <RewardCard
                    reward={reward}
                    heroes={heroes}
                    peeks={peeks}
                    onOpen={(skin) => onOpenSkin(skin, pass.skins)}
                  />
                </li>
              ))}
            </Rail>
          </div>
        )}
        {lead && (
          <div className="wiki-pass-lead">
            <OfficialVideoCard
              video={lead.video}
              faces={facesOf(faces, lead.video.heroIds)}
              label={lead.kind === "other" ? undefined : passVideoKindName(lead.kind, locale)}
              large
              onOpen={onOpenVideo}
            />
          </div>
        )}
      </div>

      {pass.season && <PassPrizes season={pass.season} heroes={heroes} peeks={peeks} onOpenSkin={onOpenSkin} />}

      {rest.length > 0 && (
        <div className="wiki-pass-shelf">
          <h3>
            {text("Video", "Videos")} <small>{rest.length}</small>
          </h3>
          <Rail className="wiki-pass-video-row">
            {rest.map(({ video, kind }) => (
              <li key={video.id}>
                <OfficialVideoCard
                  video={video}
                  faces={facesOf(faces, video.heroIds)}
                  label={kind === "other" ? undefined : passVideoKindName(kind, locale)}
                  onOpen={onOpenVideo}
                />
              </li>
            ))}
          </Rail>
        </div>
      )}
      {pass.shorts.length > 0 && (
        <div className="wiki-pass-shelf">
          <h3>
            Shorts <small>{pass.shorts.length}</small>
          </h3>
          <Rail className="wiki-pass-short-row">
            {pass.shorts.map((video) => (
              <li key={video.id}>
                <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpenShort} />
              </li>
            ))}
          </Rail>
        </div>
      )}
    </section>
  )
}
