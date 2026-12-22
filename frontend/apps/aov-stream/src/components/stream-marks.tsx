import { LabelMarkTip, RESULT_FACES, type LabelMarkFace, type LabelMarkLook } from "@aov/ui/components/label-mark"
import { useStreamLocale } from "./stream-locale"

export type StreamMarkKind = "victory" | "defeat" | "mvp" | "potm" | "fmvp" | "captain"

const FACES: Record<StreamMarkKind, LabelMarkFace> = {
  ...RESULT_FACES,
  mvp: { word: "MVP", glyph: "star", tone: "gold" },
  potm: { word: "POTM", glyph: "medal", tone: "gold" },
  fmvp: { word: "FMVP", glyph: "crown", tone: "gold" },
  captain: { word: "C", glyph: "armband", tone: "silver" },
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
 * focused or tapped: its name alone, as a line that only says the name again in other words tells nothing. `long` and
 * `more` replace the label's own words where the place knows better (the MVP of which game). A tight place (on a hero's face, in a table cell) asks for the picture alone with `look="glyph"`; the panel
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
  const names: Record<StreamMarkKind, string> = {
    victory: text("Thắng ván", "Won the game"),
    defeat: text("Thua ván", "Lost the game"),
    mvp: text("MVP của ván", "MVP of the game"),
    potm: text("Tuyển thủ xuất sắc nhất trận", "Player of the Match"),
    fmvp: text("Tuyển thủ xuất sắc nhất chung kết", "Finals MVP"),
    captain: text("Đội trưởng", "Captain"),
  }
  return (
    <LabelMarkTip
      face={FACES[kind]}
      look={look ?? LOOKS[kind]}
      long={long ?? names[kind]}
      more={more}
      inside={inside}
      className={className}
    />
  )
}
