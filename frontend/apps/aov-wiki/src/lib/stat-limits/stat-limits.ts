import type { GameplayIconName } from "@aov/ui/components/gameplay-icons"
import { formatGameNumber } from "@aov/ui/lib/game-number"

/**
 * The limits of the stats as the page "Giới hạn chỉ số" tells them (ADR-112): how far each goes, what happens past it
 * and how it adds up. Every figure was read in the game's training mode on `TRIED_DAY`, in the version of
 * `TRIED_VERSION`; a line that was not carries its `proof`.
 *
 * A line names items and heroes by their code in braces, `{item:quy-kiem}` or `{hero:thorne}`, so each language shows
 * its own name for them and the name opens its card (`limit-words.tsx`).
 */

/** The day the figures were read in the game, and the version that was on then. */
export const TRIED_DAY = "2027-01-02"
export const TRIED_VERSION = "2026-12-10"

/** The page, at the row of a stat or a question where one is named. */
export const statLimitPath = (row?: string) => `/stat-limits${row ? `#${row}` : ""}`

/** A figure as the page writes it, such as "200%" or "800". */
export const limitFigure = (value: number, percent: boolean) => `${formatGameNumber(value)}${percent ? "%" : ""}`

/** The Vietnamese and the English of a line. */
export type Words = readonly [vietnamese: string, english: string]

/** Why a line that was not tried in the game can be said: a source tells it, or it follows from what was tried. */
export type Proof = "told" | "reasoned"

export interface LimitLine {
  words: Words
  proof?: Proof
}

export interface StatLimit {
  /** The anchor of its row, as links from the glossary and the Build page name it. */
  id: string
  name: Words
  icon: GameplayIconName
  /** The glossary term that explains the stat. */
  term: string
  /** The most a hero reaches, and the least. */
  most?: number
  least?: number
  percent: boolean
  /** How the figure itself is known, where it was not tried. */
  proof?: Proof
  lines: readonly LimitLine[]
}

export const STAT_LIMITS: readonly StatLimit[] = [
  {
    id: "cooldown-reduction",
    name: ["Giảm hồi chiêu", "Cooldown Reduction"],
    icon: "cooldown",
    term: "giam-hoi-chieu",
    most: 40,
    percent: true,
    lines: [
      {
        words: [
          "Trang bị, ngọc và phù hiệu cộng thẳng vào nhau, phần quá 40% mất.",
          "Items, arcana and enchantments add up plainly, what goes past 40% is lost.",
        ],
      },
      {
        words: [
          "Ba món là chạm mốc: {item:khien-huyen-thoai} 20%, {item:giay-thuat-si} 15%, rồi bất kỳ món 10% nào.",
          "Three items reach it: {item:khien-huyen-thoai} 20%, {item:giay-thuat-si} 15%, then any item with 10%.",
        ],
        proof: "reasoned",
      },
    ],
  },
  {
    id: "attack-speed",
    name: ["Tốc đánh", "Attack Speed"],
    icon: "bolt",
    term: "toc-danh",
    most: 200,
    percent: true,
    lines: [],
  },
]
