import { useWikiText } from "../../../../context/wiki-context"
import { WikiIcon } from "../../../../components/wiki-icon"
import { shownAt, type DemoChapter, type DemoMoment } from "../../model/skill-demo"
import type { DemoPlayer } from "./use-demo-player"
import "./skill-demo-picture.css"

/** Which way a note's words run from its point, so they stay inside the picture near an edge. */
function noteSide(point: { x: number; y: number }) {
  const across = point.x < 30 ? "right" : point.x > 70 ? "left" : "middle"
  return { across, along: point.y > 45 ? "above" : "below" }
}

/** What to notice: a ring on the spot with its words beside it, or one line at the bottom of the picture. */
function DemoNote({ moment }: { moment: DemoMoment }) {
  const { point } = moment
  if (!point) return <p className="wiki-demo-line">{moment.text}</p>
  const side = noteSide(point)
  return (
    <p
      className="wiki-demo-note"
      data-across={side.across}
      data-along={side.along}
      style={{ left: `${point.x}%`, top: `${point.y}%` }}
    >
      <i aria-hidden="true" />
      <span>{moment.text}</span>
    </p>
  )
}

/**
 * The picture. Before the first press it is a still and nothing is downloaded; from then on the clip being watched and
 * the next one are on the page, so going on to the next ability does not stop to load. The words are the page's own, in
 * the reader's language: the files hold none.
 */
export function DemoPicture({ chapters, player }: { chapters: readonly DemoChapter[]; player: DemoPlayer }) {
  const text = useWikiText()
  const current = chapters[player.chapter]
  if (!current) return null
  const { moments, slow } = shownAt(current, player.time)
  return (
    <div className="wiki-demo-picture">
      {player.started ? (
        chapters.map(
          (chapter, at) =>
            (at === player.chapter || at === player.chapter + 1) && (
              <video
                key={chapter.key}
                ref={(video) => {
                  player.setVideo(chapter.key, video)
                  return () => player.setVideo(chapter.key, null)
                }}
                src={chapter.video}
                poster={chapter.still}
                hidden={at !== player.chapter}
                muted={player.muted}
                preload="auto"
                playsInline
                disablePictureInPicture
                onPlay={() => player.onPlaying(chapter.key, true)}
                onPause={() => player.onPlaying(chapter.key, false)}
                onEnded={() => player.onEnded(chapter.key)}
              />
            ),
        )
      ) : (
        <img key={current.key} src={current.still} alt="" loading="lazy" />
      )}
      <button
        type="button"
        className="wiki-demo-press"
        aria-label={player.playing ? text("Tạm dừng", "Pause") : text("Phát", "Play")}
        onClick={player.toggle}
      >
        {!player.started && (
          <span className="wiki-demo-play" aria-hidden="true">
            <WikiIcon name="play" size={28} />
          </span>
        )}
      </button>
      {player.started && (
        <div className="wiki-demo-notes">
          {slow && <small className="wiki-demo-slow">{text("Quay chậm", "Slow motion")}</small>}
          {moments.map((moment) => (
            <DemoNote key={moment.at} moment={moment} />
          ))}
        </div>
      )}
    </div>
  )
}
