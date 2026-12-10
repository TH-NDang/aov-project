import type { ReactNode } from "react"
import { Link } from "react-router"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passMonth, passVideoKindName, type BattlePass } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { useDragScroll } from "../../lib/use-drag-scroll"
import "./pass-stage.css"

/** The name a pass goes by: its theme when its titles name one, else its number. */
export function passTitle(pass: BattlePass<SkinEntry>, text: ReturnType<typeof useWikiText>) {
  return pass.name ?? text(`Sổ sứ mệnh ${pass.number}`, `Battle Pass ${pass.number}`)
}

/** One reward skin of a pass: its tall portrait, the skin's name over its foot and the hero's face and name under it. */
function RewardCard({ skin, onOpen }: { skin: SkinEntry; onOpen: (skin: SkinEntry) => void }) {
  const text = useWikiText()
  const picture = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
  const face = skin.heroHead?.currentVersion?.url
  return (
    <button
      type="button"
      className="wiki-pass-reward"
      aria-label={`${text("Xem", "View")} ${skin.name} — ${skin.heroName}`}
      onClick={() => onOpen(skin)}
    >
      <span className="wiki-pass-reward-art">
        {picture && <WikiImage frameWidth={180} src={picture} alt="" loading="lazy" decoding="async" />}
      </span>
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
  )
}

/** A row that scrolls sideways: drags with the mouse, snaps to its cards. */
function Rail({ className, children }: { className: string; children: ReactNode }) {
  const drag = useDragScroll<HTMLUListElement>("horizontal")
  return (
    <ul className={className} ref={drag.ref} {...drag.handlers}>
      {children}
    </ul>
  )
}

/**
 * The pass being read, as a stage over its own artwork: its number on a plate with its theme and month, the steps to
 * the passes before and after, its reward skins, its film or trailer large beside them, then its other videos and its
 * Shorts as rows.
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
  older?: number
  newer?: number
  faces: Map<string, HeroFace>
  onOpenSkin: (skin: SkinEntry) => void
  onOpenVideo: (video: LibraryVideo) => void
  onOpenShort: (video: LibraryVideo) => void
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const [lead, ...rest] = pass.videos
  const backdrop = pass.skins.find((skin) => skin.art?.currentVersion?.url)?.art?.currentVersion?.url
  const count = pass.videos.length + pass.shorts.length
  const step = (number: number | undefined, label: string, icon: "chevronLeft" | "chevronRight") =>
    number === undefined ? (
      <span className="wiki-pass-step" aria-hidden="true">
        <WikiIcon name={icon} size={18} />
      </span>
    ) : (
      <Link
        className="wiki-pass-step"
        to={href(`/battle-pass/${number}`)}
        preventScrollReset
        aria-label={`${label} ${number}`}
      >
        <WikiIcon name={icon} size={18} />
        <span>{number}</span>
      </Link>
    )

  return (
    <section className="wiki-pass-stage" aria-labelledby="wiki-pass-stage-title" data-pass={pass.number}>
      <div className="wiki-pass-stage-backdrop" aria-hidden="true">
        {backdrop && <WikiImage key={backdrop} frameWidth={1100} src={backdrop} alt="" placeholder={false} />}
      </div>
      <header className="wiki-pass-stage-head">
        <span className="wiki-pass-plate" aria-hidden="true">
          <small>{text("Sổ sứ mệnh", "Battle Pass")}</small>
          <strong>{pass.number}</strong>
        </span>
        <div className="wiki-pass-stage-title">
          <h2 id="wiki-pass-stage-title">
            <span className="sr-only">{text(`Sổ sứ mệnh ${pass.number}: `, `Battle Pass ${pass.number}: `)}</span>
            {passTitle(pass, text)}
          </h2>
          <dl className="wiki-pass-facts">
            {pass.firstAt && (
              <div>
                <dt>{text("Tháng", "Month")}</dt>
                <dd>
                  <WikiTip
                    title={passMonth(pass.firstAt, locale)}
                    line={text("Tháng có video đầu tiên trên kênh chính thức", "Month of the first official video")}
                  >
                    <span className="wiki-pass-month" tabIndex={0}>
                      {passMonth(pass.firstAt, locale)}
                    </span>
                  </WikiTip>
                </dd>
              </div>
            )}
            {count > 0 && (
              <div>
                <dt>{text("Video", "Videos")}</dt>
                <dd>{count}</dd>
              </div>
            )}
            {pass.skins.length > 0 && (
              <div>
                <dt>{text("Trang phục", "Skins")}</dt>
                <dd>{pass.skins.length}</dd>
              </div>
            )}
          </dl>
          {!pass.skins.length && (
            <p className="wiki-pass-none">
              {text("Trang phục của mùa này chưa có trên Wiki.", "This pass's skins are not on the Wiki yet.")}
            </p>
          )}
        </div>
        <nav className="wiki-pass-steps" aria-label={text("Mùa trước và sau", "Previous and next pass")}>
          {step(older, text("Sổ sứ mệnh", "Battle Pass"), "chevronLeft")}
          {step(newer, text("Sổ sứ mệnh", "Battle Pass"), "chevronRight")}
        </nav>
      </header>

      <div className="wiki-pass-stage-body" data-lead={lead && pass.skins.length ? "video" : undefined}>
        {pass.skins.length > 0 && (
          <div className="wiki-pass-rewards">
            <Rail className="wiki-pass-reward-row">
              {pass.skins.map((skin) => (
                <li key={skin.skinKey}>
                  <RewardCard skin={skin} onOpen={onOpenSkin} />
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
