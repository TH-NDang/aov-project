import { honourWords } from "@aov/community-contracts/match-honours"
import { LabelMarkTip, type LabelMarkFace, type LabelMarkLook } from "@aov/ui/components/label-mark"
import { useStreamLocale } from "./stream-locale"

/** How Stream draws its short labels; one place, so the look can change everywhere at once. */
export const STREAM_MARK_LOOK: LabelMarkLook = "word"

export type StreamMarkKind = "victory" | "mvp" | "potm" | "fmvp" | "captain"

const FACES: Record<StreamMarkKind, LabelMarkFace> = {
  victory: { word: "VICTORY", glyph: "victory", tone: "gold" },
  mvp: { word: "MVP", glyph: "star", tone: "gold" },
  potm: { word: "POTM", glyph: "medal", tone: "gold" },
  fmvp: { word: "FMVP", glyph: "crown", tone: "gold" },
  captain: { word: "C", glyph: "armband", tone: "lavender" },
}

/**
 * One of Stream's short labels drawn as a mark of the game, which says what it stands for when it is pointed at,
 * focused or tapped. `long` and `more` replace the label's own words where the place knows better (the MVP of which
 * game). Inside a link (`inside`) a press goes on to the link.
 */
export function StreamMark({
  kind,
  long,
  more,
  inside = false,
  className,
}: {
  kind: StreamMarkKind
  long?: string
  more?: string
  inside?: boolean
  className?: string
}) {
  const { text } = useStreamLocale()
  const honour = kind === "potm" ? honourWords("POTM", text) : kind === "fmvp" ? honourWords("FMVP", text) : null
  const words: Record<"victory" | "mvp" | "captain", [string, string]> = {
    victory: [text("Thắng ván", "Won the game"), text("Đội thắng ván này.", "The team that won this game.")],
    mvp: [
      text("MVP của ván", "MVP of the game"),
      text("Tuyển thủ xuất sắc nhất ván này.", "The best player of this game."),
    ],
    captain: [
      text("Đội trưởng", "Captain"),
      text("Người cầm trịch của đội ở giải này.", "The team's leader in this competition."),
    ],
  }
  const [ownLong, ownMore] = honour ? [honour.long, honour.more] : words[kind as keyof typeof words]
  return (
    <LabelMarkTip
      face={FACES[kind]}
      look={STREAM_MARK_LOOK}
      long={long ?? ownLong}
      more={more ?? ownMore}
      inside={inside}
      className={className}
    />
  )
}
