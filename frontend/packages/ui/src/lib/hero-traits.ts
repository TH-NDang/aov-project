/**
 * The yes/no traits of a hero (ADR-029), shared by the Admin editor and the Wiki. The codes match the backend's
 * `TraitCode`; the order here is the order every list shows them in.
 */
export type HeroTraitCode =
  | "TRUE_DAMAGE"
  | "PERCENT_HP_DAMAGE"
  | "MISSING_HP_DAMAGE"
  | "ARMOR_SHRED"
  | "DASH"
  | "WALL_CROSS"
  | "UNTARGETABLE"
  | "STEALTH"
  | "GLOBAL"
  | "CC_IMMUNE"
  | "CLEANSE"
  | "SELF_HEAL"
  | "SHIELD"
  | "DAMAGE_REDUCTION"
  | "REVIVE"
  | "HARD_CC"
  | "SUPPRESS"
  | "DISPLACE"
  | "SILENCE"
  | "ALLY_HEAL"
  | "ALLY_SHIELD"
  | "ALLY_BUFF"
  | "VISION"

export type HeroTraitGroup = "DAMAGE" | "MOBILITY" | "SURVIVAL" | "CONTROL" | "TEAM"

export const HERO_TRAIT_GROUPS: readonly { key: HeroTraitGroup; vi: string; en: string }[] = [
  { key: "DAMAGE", vi: "Sát thương", en: "Damage" },
  { key: "MOBILITY", vi: "Di chuyển", en: "Mobility" },
  { key: "SURVIVAL", vi: "Sống sót", en: "Survival" },
  { key: "CONTROL", vi: "Khống chế", en: "Crowd control" },
  { key: "TEAM", vi: "Đồng đội", en: "Team" },
]

export interface HeroTraitInfo {
  code: HeroTraitCode
  group: HeroTraitGroup
  vi: string
  en: string
  /** The name on a tag, where the full one would not fit. */
  shortVi: string
  shortEn: string
  /** The skill text rarely says it, so an editor decides from play rather than from a suggestion. */
  manual?: boolean
}

export const HERO_TRAITS: readonly HeroTraitInfo[] = [
  {
    code: "TRUE_DAMAGE",
    group: "DAMAGE",
    vi: "Sát thương chuẩn",
    en: "True damage",
    shortVi: "Sát thương chuẩn",
    shortEn: "True damage",
  },
  {
    code: "PERCENT_HP_DAMAGE",
    group: "DAMAGE",
    vi: "Sát thương theo % máu mục tiêu",
    en: "Damage from the target's health",
    shortVi: "Theo % máu",
    shortEn: "% health damage",
  },
  {
    code: "MISSING_HP_DAMAGE",
    group: "DAMAGE",
    vi: "Mạnh hơn khi mục tiêu đã mất máu",
    en: "Stronger against wounded targets",
    shortVi: "Theo máu đã mất",
    shortEn: "Missing health damage",
  },
  {
    code: "ARMOR_SHRED",
    group: "DAMAGE",
    vi: "Giảm giáp mục tiêu",
    en: "Lowers the target's armor",
    shortVi: "Giảm giáp",
    shortEn: "Armor shred",
  },
  { code: "DASH", group: "MOBILITY", vi: "Có kỹ năng lướt", en: "Has a dash", shortVi: "Lướt", shortEn: "Dash" },
  {
    code: "WALL_CROSS",
    group: "MOBILITY",
    vi: "Lướt qua tường",
    en: "Dashes over walls",
    manual: true,
    shortVi: "Qua tường",
    shortEn: "Over walls",
  },
  {
    code: "UNTARGETABLE",
    group: "MOBILITY",
    vi: "Có lúc không thể bị chọn",
    en: "Can become untargetable",
    shortVi: "Không thể bị chọn",
    shortEn: "Untargetable",
  },
  { code: "STEALTH", group: "MOBILITY", vi: "Tàng hình", en: "Stealth", shortVi: "Tàng hình", shortEn: "Stealth" },
  {
    code: "GLOBAL",
    group: "MOBILITY",
    vi: "Hiện diện tầm bản đồ",
    en: "Map-wide presence",
    shortVi: "Toàn bản đồ",
    shortEn: "Map-wide",
  },
  {
    code: "CC_IMMUNE",
    group: "SURVIVAL",
    vi: "Miễn khống",
    en: "Control immunity",
    shortVi: "Miễn khống",
    shortEn: "Control immunity",
  },
  {
    code: "CLEANSE",
    group: "SURVIVAL",
    vi: "Tự giải khống chế",
    en: "Cleanse",
    shortVi: "Giải khống",
    shortEn: "Cleanse",
  },
  {
    code: "SELF_HEAL",
    group: "SURVIVAL",
    vi: "Tự hồi máu",
    en: "Heals itself",
    shortVi: "Tự hồi máu",
    shortEn: "Self-heal",
  },
  { code: "SHIELD", group: "SURVIVAL", vi: "Lá chắn", en: "Shields", shortVi: "Lá chắn", shortEn: "Shield" },
  {
    code: "DAMAGE_REDUCTION",
    group: "SURVIVAL",
    vi: "Giảm sát thương nhận vào",
    en: "Reduces damage taken",
    shortVi: "Giảm sát thương",
    shortEn: "Damage reduction",
  },
  {
    code: "REVIVE",
    group: "SURVIVAL",
    vi: "Hồi sinh hoặc miễn tử",
    en: "Revives or defies death",
    shortVi: "Hồi sinh",
    shortEn: "Revive",
  },
  {
    code: "HARD_CC",
    group: "CONTROL",
    vi: "Khống chế cứng",
    en: "Hard crowd control",
    shortVi: "Khống chế cứng",
    shortEn: "Hard control",
  },
  {
    // Purify and the release of the support items say they lift every control, yet some skills hold regardless, so
    // an editor marks them skill by skill (ADR-029); such a skill keeps its hard control too.
    code: "SUPPRESS",
    group: "CONTROL",
    vi: "Áp chế, không giải được",
    en: "Suppression, cannot be cleansed",
    shortVi: "Áp chế",
    shortEn: "Suppression",
  },
  {
    code: "DISPLACE",
    group: "CONTROL",
    vi: "Đẩy lùi hoặc kéo",
    en: "Knocks back or pulls",
    shortVi: "Đẩy, kéo",
    shortEn: "Knock back, pull",
  },
  { code: "SILENCE", group: "CONTROL", vi: "Câm lặng", en: "Silence", shortVi: "Câm lặng", shortEn: "Silence" },
  {
    code: "ALLY_HEAL",
    group: "TEAM",
    vi: "Hồi máu cho đồng đội",
    en: "Heals allies",
    shortVi: "Hồi máu đồng đội",
    shortEn: "Ally heal",
  },
  {
    code: "ALLY_SHIELD",
    group: "TEAM",
    vi: "Lá chắn cho đồng đội",
    en: "Shields allies",
    shortVi: "Che chắn đồng đội",
    shortEn: "Ally shield",
  },
  {
    code: "ALLY_BUFF",
    group: "TEAM",
    vi: "Tăng tốc hoặc tăng lực cho đồng đội",
    en: "Speeds up or empowers allies",
    shortVi: "Tăng lực đồng đội",
    shortEn: "Ally boost",
  },
  {
    code: "VISION",
    group: "TEAM",
    vi: "Soi tầm nhìn",
    en: "Reveals vision",
    shortVi: "Soi tầm nhìn",
    shortEn: "Vision",
  },
]

const order = new Map(HERO_TRAITS.map((trait, index) => [trait.code, index]))

/** The trait's place in the shared order; an unknown code goes last. */
export const heroTraitOrder = (code: string) => order.get(code as HeroTraitCode) ?? HERO_TRAITS.length

export const heroTraitInfo = (code: string): HeroTraitInfo | undefined =>
  HERO_TRAITS[order.get(code as HeroTraitCode) ?? -1]
