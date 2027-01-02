import { useMemo } from "react"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passVideoKindName, type BattlePass } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { PassAgainRewards } from "./pass-again"
import { PassPrizes } from "./pass-prizes"
import { PassRail } from "./pass-rail"
import { PassStageHead } from "./pass-stage-head"
import type { PeekHero } from "./prize-peek"
import { RewardCard, type Reward } from "./reward-card"
import type { LeadHero } from "./use-lead-hero"
import "./pass-stage.css"

/** The pass's rewards: its season's rewards by level, then any labelled skin the lists leave out. */
function rewardsOf(pass: BattlePass<SkinEntry>): Reward[] {
  const season = pass.season?.rewards ?? []
  const listed = new Set(season.flatMap(({ prize }) => (prize.kind === "skin" ? [prize.skin] : [])))
  const others = pass.skins.filter((skin) => !listed.has(skin))
  return [...season, ...others.map((skin) => ({ level: null, prize: { kind: "skin" as const, skin } }))]
}

/**
 * The pass being read: its head over its own artwork (`PassStageHead`), its rewards by level with its film or trailer
 * large beside them, or the earlier passes' skins it offered again, the picks and wheel of its levels, then its other
 * videos and its Shorts as rows.
 */
export function PassStage({
  pass,
  older,
  newer,
  faces,
  peeks,
  lead: leadHero,
  onOpenSkin,
  onOpenVideo,
  onOpenShort,
}: {
  pass: BattlePass<SkinEntry>
  older?: BattlePass<SkinEntry>
  newer?: BattlePass<SkinEntry>
  faces: Map<string, HeroFace>
  peeks: Map<string, PeekHero>
  lead: LeadHero
  onOpenSkin: (skin: SkinEntry, row: readonly SkinEntry[]) => void
  onOpenVideo: (video: LibraryVideo) => void
  onOpenShort: (video: LibraryVideo) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const heroes = useMemo(() => new Map([...faces.values()].map((face) => [face.code, face])), [faces])
  const rewards = rewardsOf(pass)
  const [lead, ...rest] = pass.videos

  return (
    <section className="wiki-pass-stage" aria-labelledby="wiki-pass-stage-title" data-pass={pass.number}>
      <PassStageHead pass={pass} older={older} newer={newer} peeks={peeks} lead={leadHero} onOpenSkin={onOpenSkin} />

      {(rewards.length > 0 || lead) && (
        <div className="wiki-pass-stage-body" data-lead={lead && rewards.length ? "video" : undefined}>
          {rewards.length > 0 && (
            <div className="wiki-pass-rewards">
              <PassRail className="wiki-pass-reward-row" count={rewards.length}>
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
              </PassRail>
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
      )}

      {pass.season?.again && (
        <PassAgainRewards again={pass.season.again} heroes={heroes} peeks={peeks} onOpenSkin={onOpenSkin} />
      )}
      {pass.season && <PassPrizes season={pass.season} heroes={heroes} peeks={peeks} onOpenSkin={onOpenSkin} />}

      {rest.length > 0 && (
        <div className="wiki-pass-shelf">
          <h3>
            {text("Video", "Videos")} <small>{rest.length}</small>
          </h3>
          <PassRail className="wiki-pass-video-row">
            {rest.map(({ video, kind }) => (
              <li key={video.id} className="wiki-ov-cell">
                <OfficialVideoCard
                  video={video}
                  faces={facesOf(faces, video.heroIds)}
                  label={kind === "other" ? undefined : passVideoKindName(kind, locale)}
                  onOpen={onOpenVideo}
                />
              </li>
            ))}
          </PassRail>
        </div>
      )}
      {pass.shorts.length > 0 && (
        <div className="wiki-pass-shelf">
          <h3>
            Shorts <small>{pass.shorts.length}</small>
          </h3>
          <PassRail className="wiki-pass-short-row">
            {pass.shorts.map((video) => (
              <li key={video.id}>
                <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpenShort} />
              </li>
            ))}
          </PassRail>
        </div>
      )}
    </section>
  )
}
