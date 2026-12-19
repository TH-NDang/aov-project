import { honourWords } from "@aov/community-contracts/match-honours"
import { LabelMarkTip, type LabelMarkFace, type LabelMarkLook } from "@aov/ui/components/label-mark"
import { useStreamLocale } from "./stream-locale"

export type StreamMarkKind = "victory" | "defeat" | "mvp" | "potm" | "fmvp" | "captain"

const FACES: Record<StreamMarkKind, LabelMarkFace> = {
  victory: { word: "VICTORY", glyph: "victory", tone: "gold" },
  defeat: { word: "DEFEAT", glyph: "defeat", tone: "steel", plain: true },
  mvp: { word: "MVP", glyph: "star", tone: "gold" },
  potm: { word: "POTM", glyph: "medal", tone: "gold" },
  fmvp: { word: "FMVP", glyph: "crown", tone: "gold" },
  captain: { word: "C", glyph: "armband", tone: "lavender" },
}

/**
 * How each label is drawn where nothing else is asked: lettered where the word carries the meaning (POTM says more
 * than a medal), the picture alone where the picture already holds the word (the captain's armband has its "C").
 */
const LOOKS: Record<StreamMarkKind, LabelMarkLook> = {
  victory: "word",
  defeat: "word",
  mvp: "word",
  potm: "word",
  fmvp: "word",
  captain: "glyph",
}

/**
 * One of Stream's short labels drawn as a mark of the game, which says what it stands for when it is pointed at,
 * focused or tapped. `long` and `more` replace the label's own words where the place knows better (the MVP of which
 * game). A tight place (on a hero's face, in a table cell) asks for the picture alone with `look="glyph"`; the panel
 * then shows the picture and the word together. Inside a link (`inside`) a press goes on to the link.
 */
export function StreamMark({
  kind,
  long,
  more,
  look,
  inside = false,
  className,
}: {
  kind: StreamMarkKind
  long?: string
  more?: string
  look?: LabelMarkLook
  inside?: boolean
  className?: string
}) {
  const { text } = useStreamLocale()
  const honour = kind === "potm" ? honourWords("POTM", text) : kind === "fmvp" ? honourWords("FMVP", text) : null
  const words: Record<"victory" | "defeat" | "mvp" | "captain", [string, string]> = {
    victory: [text("Thắng ván", "Won the game"), text("Đội thắng ván này.", "The team that won this game.")],
    defeat: [text("Thua ván", "Lost the game"), text("Đội thua ván này.", "The team that lost this game.")],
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
      look={look ?? LOOKS[kind]}
      long={long ?? ownLong}
      more={more ?? ownMore}
      inside={inside}
      className={className}
    />
  )
}
