import type { GameplayIconName } from "@aov/ui/components/gameplay-icons"
import { formatGameNumber } from "@aov/ui/lib/game-number"

/**
 * The limits of the stats as the stat limits page tells them (ADR-112): how far each goes, what happens past it
 * and how it adds up. Every figure was read in the game's training mode on `TRIED_DAY`, in the version of
 * `TRIED_VERSION`; a line that was not carries its `proof`. ADR-112 keeps what was tried for each.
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

/**
 * How a line is known that was not tried in the game more than once: it was tried a single time, the game's own text says
 * it, another source does, or it follows from what was tried.
 */
export type Proof = "once" | "written" | "told" | "reasoned"

export interface LimitLine {
  words: Words
  proof?: Proof
}

export interface StatLimit {
  /** The anchor of its row, as links from the glossary and the Build page name it. */
  id: string
  name: Words
  icon: GameplayIconName
  /** The glossary terms that explain the stats of the row. */
  terms: readonly string[]
  /** The most a hero reaches, and the least. */
  most?: number
  least?: number
  percent: boolean
  lines: readonly LimitLine[]
}

export const STAT_LIMITS: readonly StatLimit[] = [
  {
    id: "cooldown-reduction",
    name: ["Giảm hồi chiêu", "Cooldown Reduction"],
    icon: "cooldown",
    terms: ["giam-hoi-chieu"],
    most: 40,
    percent: true,
    lines: [
      {
        words: [
          "Ở mức 40%, chiêu hồi 40 giây còn 24 giây. Ba đến bốn món có chỉ số này là đủ.",
          "At 40%, a 40 second cooldown becomes 24 seconds. Three to four items with the stat get there.",
        ],
      },
      {
        words: [
          "Phụ trợ và trang bị kích hoạt không hồi nhanh hơn.",
          "Battle spells and active items do not come back any faster.",
        ],
      },
      {
        words: [
          "Phù hiệu giảm hồi chiêu cuối cũng nằm trong mức 40%.",
          "The enchantment that shortens the ultimate counts within the same 40%.",
        ],
        proof: "written",
      },
    ],
  },
  {
    id: "attack-speed",
    name: ["Tốc đánh", "Attack Speed"],
    icon: "bolt",
    terms: ["toc-danh"],
    most: 200,
    percent: true,
    lines: [
      {
        words: [
          "Chiêu tăng tốc đánh cũng không vượt được. {hero:zanis} đánh trúng chiêu 2 là lên 200%, kể cả khi chưa mua món nào.",
          "Abilities cannot go past it either. {hero:zanis} reaches 200% by landing ability 2, even with no items.",
        ],
      },
      {
        words: [
          "Đòn đánh thường nhanh nhất khoảng 2.5 lần mỗi giây, đạt được từ trước 147%. {hero:tel-annas}, {hero:valhein}, {hero:violet} đều vậy, dù bảng vẫn ghi tới 200%.",
          "Normal attacks come at most about 2.5 times a second, reached before 147%. {hero:tel-annas}, {hero:valhein} and {hero:violet} all stop there, though the panel goes on to 200%.",
        ],
      },
      {
        words: [
          "Phần từ đó tới 200% chỉ còn lợi cho tướng đổi tốc đánh thành thứ khác, như {hero:capheny}.",
          "From there to 200%, it only helps heroes who turn attack speed into something else, such as {hero:capheny}.",
        ],
        proof: "reasoned",
      },
    ],
  },
  {
    id: "movement-speed",
    name: ["Tốc chạy", "Movement Speed"],
    icon: "boot",
    terms: ["toc-chay"],
    most: 800,
    percent: false,
    lines: [
      {
        words: [
          "Tốc chạy gốc cộng điểm của giày, rồi nhân tổng phần trăm. Tướng 350 đi giày 60, thêm 20% là 410 × 1.2 = 492.",
          "Base speed plus the boots, then times the sum of the percents. 350 with 60 from boots and 20% more is 410 × 1.2 = 492.",
        ],
      },
      {
        words: [
          "Càng nhanh cũng không bị cộng ít đi, tới 800 mới dừng.",
          "High speed gains no less than low speed, until it stops at 800.",
        ],
      },
      {
        words: [
          "Làm chậm trừ vào cùng tổng phần trăm đó, nên phần vượt 800 vẫn bù được: {hero:annette} tính ra 817, bị chậm 50% còn 602.",
          "Slows come off that same sum of percents, so what goes past 800 still makes up for them: {hero:annette} at a worked-out 817 keeps 602 when slowed by 50%.",
        ],
      },
      {
        words: [
          "Chậm nhất đã thử là 140, vẫn chưa bị chặn. Mức thấp nhất 120 là số của bản cũ.",
          "The slowest tried was 140, and nothing stopped it there. The least of 120 is a figure from an old version.",
        ],
        proof: "told",
      },
    ],
  },
  {
    id: "critical-chance",
    name: ["Tỷ lệ chí mạng", "Critical Chance"],
    icon: "crit",
    terms: ["ti-le-chi-mang"],
    most: 100,
    percent: true,
    lines: [
      {
        words: [
          "Bảng Thông số trong trận vẫn ghi quá 100%, nhưng đòn nào cũng chí mạng rồi nên phần dư bỏ phí.",
          "The stats panel in a match shows more than 100%, but every hit already crits, so the rest is wasted.",
        ],
      },
      {
        words: [
          "Trừ {hero:elsu} và {hero:quillen}: phần dư vẫn đổi thành sát thương.",
          "Except for {hero:elsu} and {hero:quillen}, who still turn the rest into damage.",
        ],
      },
    ],
  },
  {
    id: "critical-damage",
    name: ["Sát thương chí mạng", "Critical Damage"],
    icon: "critDamage",
    terms: ["sat-thuong-chi-mang"],
    percent: true,
    lines: [
      {
        words: [
          "Gốc là 200%, tức gấp đôi đòn thường. {item:thanh-kiem} cộng thêm 40%, mua hai thanh vẫn là 240%.",
          "It starts at 200%, twice a normal hit. {item:thanh-kiem} adds 40%, and two of them still make 240%.",
        ],
      },
      {
        words: [
          "Mười viên ngọc đỏ có chỉ số này cộng thêm 36%, nên cao nhất mua được là 276%.",
          "Ten red arcana with the stat add 36% more, so the most one can buy is 276%.",
        ],
        proof: "reasoned",
      },
      { words: ["Đòn lên trụ không chí mạng.", "Hits on towers never crit."] },
    ],
  },
  {
    id: "lifesteal",
    name: ["Hút máu", "Lifesteal"],
    icon: "vamp",
    terms: ["hut-mau"],
    most: 100,
    percent: true,
    lines: [
      {
        words: [
          "Trang bị và chiêu cộng thẳng vào nhau, tới 100% là dừng.",
          "Items and abilities add up plainly and stop at 100%.",
        ],
      },
      {
        words: [
          "Hồi theo sát thương sau giáp: ở 100%, đòn 454 hồi đúng 454.",
          "Healing counts the damage left after armor: at 100%, a hit of 454 heals 454.",
        ],
        proof: "once",
      },
    ],
  },
  {
    id: "magic-lifesteal",
    name: ["Hút máu phép", "Magic Lifesteal"],
    icon: "vamp",
    terms: ["hut-mau-phep"],
    most: 100,
    percent: true,
    lines: [
      {
        words: [
          "Nhiều nơi ghi 48%, số đó đã cũ: bốn {item:quyen-truong-rhea} lên đủ 100%.",
          "Many pages say 48%, which is out of date: four {item:quyen-truong-rhea} reach the full 100%.",
        ],
      },
      {
        words: [
          "Chiêu diện rộng chỉ hồi một nửa, dù chỉ trúng một mục tiêu. Lượng hồi tính trên sát thương sau giáp phép.",
          "Area abilities heal only half, even when they hit one target. Healing counts the damage left after magic defense.",
        ],
      },
    ],
  },
  {
    id: "resistance",
    name: ["Kháng hiệu ứng", "Resistance"],
    icon: "tenacity",
    terms: ["khang-hieu-ung"],
    most: 60,
    percent: true,
    lines: [
      {
        words: [
          "35% chỉ là phần của {item:giay-kien-cuong}. Chiêu cộng thẳng vào: {hero:lu-bu} có chiêu cuối là 55%, {hero:max} dừng ở 60%.",
          "35% is only what {item:giay-kien-cuong} gives. Abilities add to it: {hero:lu-bu} gets 55% with the ultimate, {hero:max} stops at 60%.",
        ],
        proof: "once",
      },
      {
        words: [
          "{item:giay-kien-cuong} và {item:song-dao-bao-tap} không cộng với nhau, vẫn là 35%.",
          "{item:giay-kien-cuong} and {item:song-dao-bao-tap} do not add to each other, it stays 35%.",
        ],
      },
      {
        words: [
          "Rút ngắn làm chậm, choáng, trói chân, câm lặng. Không rút ngắn hất tung, đẩy lùi và kéo.",
          "Shortens slows, stuns, roots and silences. Does not shorten knock-ups, knock-backs and pulls.",
        ],
        proof: "told",
      },
    ],
  },
  {
    id: "pierce",
    name: ["Xuyên giáp, xuyên giáp phép", "Armor Pierce, Magic Pierce"],
    icon: "pierce",
    terms: ["xuyen-giap", "xuyen-giap-phep"],
    most: 100,
    percent: true,
    lines: [
      {
        words: [
          "{item:kiem-muramasa} và {item:diet-than-cung} cùng nội tại Xuyên thấu, chỉ lấy món cao hơn.",
          "{item:kiem-muramasa} and {item:diet-than-cung} share one passive, only the higher one counts.",
        ],
      },
      {
        words: [
          "Phần của chiêu thì cộng thêm: {hero:elsu} đứng yên đủ 5 giây có 60%, thêm {item:diet-than-cung} là 100%.",
          "What an ability gives adds to it: {hero:elsu} has 60% after standing still for 5 seconds, 100% with {item:diet-than-cung}.",
        ],
      },
    ],
  },
  {
    id: "damage-reduction",
    name: ["Miễn thương", "Damage Reduction"],
    icon: "barrier",
    terms: [],
    most: 90,
    percent: true,
    lines: [
      {
        words: [
          "Các nguồn ghi “miễn thương” cộng thẳng vào nhau. {hero:omen} có 60% từ chiêu 2 và 40% từ {item:thuong-khung-kiem} vẫn nhận 10% sát thương.",
          "Sources that say damage reduction add up. {hero:omen} with 60% from ability 2 and 40% from {item:thuong-khung-kiem} still takes 10% of the damage.",
        ],
        proof: "once",
      },
      {
        words: [
          "Giáp và phần giảm 10% của {item:giay-ho-ve} tính riêng, nhân sau.",
          "Armor and the 10% of {item:giay-ho-ve} are counted apart and multiply after it.",
        ],
      },
    ],
  },
  {
    id: "armor",
    name: ["Giáp, giáp phép", "Armor, Magic Defense"],
    icon: "shield",
    terms: ["giap", "giap-phep"],
    least: 0,
    percent: false,
    lines: [
      {
        words: [
          "Trừ giáp hay xuyên giáp nhiều tới đâu cũng không xuống âm.",
          "However much is taken off or pierced, it never goes below nothing.",
        ],
      },
      {
        words: [
          "Không thấy mức tối đa. 600 giáp chặn một nửa sát thương, 1200 chặn hai phần ba.",
          "No upper limit was found. 600 armor blocks half the damage, 1200 blocks two thirds.",
        ],
      },
    ],
  },
  {
    id: "health-and-attack",
    name: ["Máu, công vật lý, công phép", "HP, Attack Damage, Ability Power"],
    icon: "heart",
    terms: ["mau-toi-da", "cong-vat-ly", "cong-phep"],
    percent: false,
    lines: [
      {
        words: [
          "Mua đủ 6 món vẫn cộng hết: 16254 máu, 1507 công vật lý, 2740 công phép.",
          "Six items still add up in full: 16254 HP, 1507 attack damage, 2740 ability power.",
        ],
      },
    ],
  },
]
