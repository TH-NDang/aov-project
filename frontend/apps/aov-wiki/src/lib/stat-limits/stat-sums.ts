import type { LimitLine, Words } from "./stat-limits.ts"

/** One question on how the figures of a stat add up, with its answer. */
export interface StatSum {
  id: string
  title: Words
  lines: readonly LimitLine[]
}

export const STAT_SUMS: readonly StatSum[] = [
  {
    id: "same-item",
    title: ["Mua trùng một món", "Buying the same item twice"],
    lines: [
      {
        words: [
          "Chỉ số của từng món cộng đủ, cửa hàng cho mua cả 6 món giống nhau.",
          "The stats of each one count in full, and the shop sells six of the same item.",
        ],
      },
      {
        words: [
          "Nội tại ghi “duy nhất” chỉ tính một lần: hai {item:vuong-mien-hecate} vẫn chỉ tăng 35% công phép.",
          "A passive marked unique counts once: two {item:vuong-mien-hecate} still raise ability power by 35%.",
        ],
      },
      {
        words: [
          "Nội tại không ghi “duy nhất” thì cộng dồn: mỗi {item:quyen-truong-rhea} đều đổi hút máu phép thành giảm hồi chiêu.",
          "A passive without that mark stacks: every {item:quyen-truong-rhea} turns magic lifesteal into cooldown reduction.",
        ],
      },
    ],
  },
  {
    id: "pierce-order",
    title: ["Xuyên giáp theo điểm và theo phần trăm", "Flat and percent pierce"],
    lines: [
      {
        words: [
          "Trừ điểm trước, phần trăm tính trên giáp còn lại. Giáp phép cũng vậy.",
          "Points come off first, the percent counts on what is left. Magic defense works the same.",
        ],
      },
      {
        words: [
          "Mục tiêu 500 giáp, bạn có 60 điểm và 35%: (500 − 60) × 65% = 286 giáp.",
          "A target with 500 armor against 60 points and 35%: (500 − 60) × 65% = 286 armor.",
        ],
      },
      {
        words: [
          "Vì vậy điểm hợp để đánh tướng mỏng, phần trăm hợp để đánh tướng nhiều giáp.",
          "So points suit squishy targets, and the percent suits targets with much armor.",
        ],
        proof: "reasoned",
      },
    ],
  },
]
