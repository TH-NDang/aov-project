import { useQuery } from "@tanstack/react-query"
import { useEffect, useEffectEvent, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { SkillIcon } from "../../../../components/hero-skill-icon"
import { SlideRow } from "../../../../components/slide-row"
import { WikiIcon, type WikiIconName } from "../../../../components/wiki-icon"
import { WikiTip } from "../../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../../context/wiki-context"
import type { HeroDetail, PublicSkill } from "../../../../lib/hero-api"
import { DemoBar, type DemoChapterFace } from "./skill-demo-bar"
import { readChapters, type DemoChapter } from "../../model/skill-demo"
import { DemoPicture } from "./skill-demo-picture"
import { skillDemosQuery } from "../../../../lib/skill-demos-api"
import { useDemoPlayer, type DemoPlayer } from "./use-demo-player"
import "./skill-demo.css"

type SkillDemosProps = {
  hero: HeroDetail
  skills: readonly PublicSkill[]
  /**
   * The ability being read above; choosing another one brings its clip up. Not the other way round: the text changes
   * height with the ability, which would move the player away under the reader's finger.
   */
  activeKey?: string
  labelOf: (skill: PublicSkill) => string
}

/** The abilities shown in the game, under their text. A hero nobody has filmed yet shows nothing. */
export function SkillDemos(props: SkillDemosProps) {
  const { locale } = useWikiContext()
  const { hero, skills } = props
  const { data } = useQuery(skillDemosQuery(hero.id))
  const kit = skills.map((skill) => skill.skillKey).join(" ")
  const chapters = useMemo(() => readChapters(data, kit.split(" "), locale), [data, kit, locale])
  return chapters.length ? <SkillDemoFilm {...props} chapters={chapters} /> : null
}

function SkillDemoFilm({ hero, skills, activeKey, labelOf, chapters }: SkillDemosProps & { chapters: DemoChapter[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const frame = useRef<HTMLElement>(null)
  const player = useDemoPlayer(chapters, frame)
  const faces: DemoChapterFace[] = chapters.map((chapter) => {
    const skill = skills.find((item) => item.skillKey === chapter.skillKey)
    return skill
      ? { label: labelOf(skill), icon: <SkillIcon hero={hero} skill={skill} locale={locale} /> }
      : { label: text("Combo", "Combo"), icon: <WikiIcon name="spark" size={18} /> }
  })

  const follow = useEffectEvent((skillKey: string | undefined) => {
    const at = chapters.findIndex((chapter) => chapter.skillKey === skillKey)
    if (at >= 0 && at !== player.chapter) player.go(at, 0, player.playing)
  })
  useEffect(() => follow(activeKey), [activeKey])

  const onKeyDown = (event: KeyboardEvent) => {
    // The bar has the arrows for itself, a second at a time; elsewhere they go from one situation to the next.
    if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === "ArrowRight") player.step(1)
    else if (event.key === "ArrowLeft") player.step(-1)
    else return
    event.preventDefault()
  }

  return (
    <section
      ref={frame}
      className="wiki-demo"
      aria-label={text("Xem chiêu", "Abilities in action")}
      onKeyDown={onKeyDown}
    >
      <DemoPicture chapters={chapters} player={player} />
      <div className="wiki-demo-panel">
        <DemoBar chapters={chapters} faces={faces} player={player} />
        <DemoCases chapters={chapters} player={player} />
        <DemoControls player={player} frame={frame} />
      </div>
    </section>
  )
}

/** The situations of the clip being watched; pressing one goes to it. The steps of a combo are numbered. */
function DemoCases({ chapters, player }: { chapters: readonly DemoChapter[]; player: DemoPlayer }) {
  const text = useWikiText()
  const chapter = chapters[player.chapter]
  if (!chapter) return null
  const steps = chapter.skillKey === null
  return (
    <SlideRow
      key={chapter.key}
      className="wiki-demo-cases"
      chosen={player.shown}
      row={{ className: "wiki-demo-cases-row", role: "group", "aria-label": text("Tình huống", "Situations") }}
    >
      {chapter.cases.map((shown, at) => (
        <button
          type="button"
          key={shown.at}
          aria-current={at === player.shown ? "true" : undefined}
          onClick={() => player.go(player.chapter, shown.at)}
        >
          {steps && <small>{at + 1}</small>}
          {shown.name}
        </button>
      ))}
    </SlideRow>
  )
}

function DemoControls({ player, frame }: { player: DemoPlayer; frame: { current: HTMLElement | null } }) {
  const text = useWikiText()
  const full = useFullScreen(frame)
  return (
    <div className="wiki-demo-controls">
      <DemoButton
        name={player.playing ? text("Tạm dừng", "Pause") : text("Phát", "Play")}
        icon={player.playing ? "pause" : "play"}
        onPress={player.toggle}
      />
      <div className="wiki-demo-more">
        <DemoButton name={text("Chậm một nửa", "Half speed")} pressed={player.slow} onPress={player.toggleSlow}>
          <span aria-hidden="true">0.5×</span>
        </DemoButton>
        <DemoButton
          name={text("Lặp tình huống này", "Repeat this situation")}
          icon="reset"
          pressed={player.loop}
          onPress={player.toggleLoop}
        />
        <DemoButton
          name={player.muted ? text("Bật tiếng", "Unmute") : text("Tắt tiếng", "Mute")}
          icon={player.muted ? "muted" : "sound"}
          onPress={player.toggleMuted}
        />
        {full.can && (
          <DemoButton
            name={full.on ? text("Thoát toàn màn hình", "Exit full screen") : text("Toàn màn hình", "Full screen")}
            icon={full.on ? "close" : "expand"}
            onPress={full.toggle}
          />
        )}
      </div>
    </div>
  )
}

function DemoButton({
  name,
  icon,
  pressed,
  onPress,
  children,
}: {
  name: string
  icon?: WikiIconName
  pressed?: boolean
  onPress: () => void
  children?: ReactNode
}) {
  return (
    <WikiTip title={name}>
      <button type="button" aria-label={name} aria-pressed={pressed} onClick={onPress}>
        {icon ? <WikiIcon name={icon} size={20} /> : children}
      </button>
    </WikiTip>
  )
}

/** The whole player over the screen, its bar and words included. A phone that cannot do that gets no button. */
function useFullScreen(frame: { current: HTMLElement | null }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const read = () => setOn(document.fullscreenElement !== null && document.fullscreenElement === frame.current)
    document.addEventListener("fullscreenchange", read)
    return () => document.removeEventListener("fullscreenchange", read)
  }, [frame])
  return {
    can: typeof document !== "undefined" && document.fullscreenEnabled === true,
    on,
    toggle: () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void frame.current?.requestFullscreen().catch(() => undefined)
    },
  }
}
