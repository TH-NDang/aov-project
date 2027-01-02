import type { LimitLine } from "./stat-limits.ts"

/** What a hero's kit does to a stat that no other hero's does. */
export interface HeroRule {
  /** The hero's code, as its page's address names it. */
  hero: string
  line: LimitLine
}

/** In the order of the board: cooldown, attack speed, critical chance, pierce, lifesteal. */
export const HERO_RULES: readonly HeroRule[] = [
  {
    hero: "thorne",
    line: {
      words: [
        "Giảm hồi chiêu không rút ngắn chiêu nào. Mỗi 1% đổi thành 4 công vật lý, nhiều nhất là 160 ở mức 40%.",
        "Cooldown reduction shortens none of its abilities. Each 1% turns into 4 attack damage, at most 160 at 40%.",
      ],
    },
  },
  {
    hero: "capheny",
    line: {
      words: [
        "Mỗi 1% tốc đánh từ trang bị đổi thành 2 công vật lý, nhiều nhất là 400 ở mức 200%.",
        "Each 1% of attack speed from items turns into 2 attack damage, at most 400 at 200%.",
      ],
    },
  },
  {
    hero: "allain",
    line: {
      words: [
        "Đòn đánh thường không nhanh hơn theo tốc đánh. Mỗi 1% đổi thành 2 công vật lý.",
        "Attack speed does not quicken its normal attacks. Each 1% turns into 2 attack damage.",
      ],
      proof: "written",
    },
  },
  {
    hero: "hayate",
    line: {
      words: [
        "Chiêu 1 và chiêu cuối ném thêm phi tiêu ở mốc 75% và 150% tốc đánh.",
        "Ability 1 and the ultimate throw more darts at 75% and 150% attack speed.",
      ],
      proof: "written",
    },
  },
  {
    hero: "elsu",
    line: {
      words: [
        "Đòn đánh thường không chí mạng. Mỗi 1% tỷ lệ chí mạng đổi thành 3 công vật lý, quá 100% vẫn đổi: 150% là 450.",
        "Its normal attacks never crit. Each 1% of critical chance turns into 3 attack damage, past 100% too: 150% gives 450.",
      ],
    },
  },
  {
    hero: "quillen",
    line: {
      words: [
        "Chỉ chí mạng khi đánh từ sau lưng, và lần nào cũng vậy. Tỷ lệ chí mạng tăng sức đòn đó: 0% là 125%, 100% là 175%, 150% là 200%.",
        "Crits only from behind, and always. Critical chance makes that hit stronger: 125% at 0%, 175% at 100%, 200% at 150%.",
      ],
    },
  },
  {
    hero: "wukong",
    line: {
      words: [
        "Có sẵn 22% tỷ lệ chí mạng, nhưng sát thương chí mạng gốc chỉ 175%.",
        "Starts with 22% critical chance, but its critical damage starts at only 175%.",
      ],
      proof: "written",
    },
  },
  {
    hero: "erin",
    line: {
      words: [
        "Xuyên giáp và hút máu dùng chung cho cả hai loại sát thương, lấy bên cao hơn.",
        "Pierce and lifesteal serve both kinds of damage, whichever of the two is higher.",
      ],
      proof: "written",
    },
  },
  {
    hero: "keera",
    line: {
      words: ["Có sẵn 20% hút máu phép.", "Starts with 20% magic lifesteal."],
      proof: "written",
    },
  },
]
