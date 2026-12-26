/**
 * The yes/no traits of a hero (ADR-029), shared by the Admin editor and the Wiki. The codes match the backend's
 * `TraitCode`; the order here is the order every list shows them in.
 */
export type HeroTraitCode =
  | "TRUE_DAMAGE"
  | "PERCENT_HP_DAMAGE"
  | "MISSING_HP_DAMAGE"
  | "ARMOR_SHRED"
  | "BURST"
  | "SUSTAINED_DAMAGE"
  | "AREA_DAMAGE"
  | "SELF_BUFF"
  | "DASH"
  | "LEAP"
  | "CHARGE"
  | "WALL_CROSS"
  | "UNTARGETABLE"
  | "STEALTH"
  | "GLOBAL"
  | "CC_IMMUNE"
  | "CLEANSE"
  | "SELF_HEAL"
  | "LIFESTEAL"
  | "SHIELD"
  | "DAMAGE_REDUCTION"
  | "INVULNERABLE"
  | "REVIVE"
  | "HARD_CC"
  | "SUPPRESS"
  | "DISPLACE"
  | "PULL"
  | "SILENCE"
  | "ALLY_HEAL"
  | "ALLY_SHIELD"
  | "ALLY_BUFF"
  | "VISION"
  | "NO_MANA"
  | "FAST_ULTIMATE"
  | "COOLDOWN_RESET"
  | "POKE"
  | "HIT_AND_RUN"
  | "ENGAGE"
  | "KITE"
  | "SUMMON"
  | "FORM_SHIFT"

export type HeroTraitGroup = "DAMAGE" | "MOBILITY" | "SURVIVAL" | "CONTROL" | "TEAM" | "TEMPO" | "PLAYSTYLE"

export const HERO_TRAIT_GROUPS: readonly { key: HeroTraitGroup; vi: string; en: string }[] = [
  { key: "DAMAGE", vi: "Sát thương", en: "Damage" },
  { key: "MOBILITY", vi: "Di chuyển", en: "Mobility" },
  { key: "SURVIVAL", vi: "Sống sót", en: "Survival" },
  { key: "CONTROL", vi: "Khống chế", en: "Crowd control" },
  { key: "TEAM", vi: "Đồng đội", en: "Team" },
  { key: "TEMPO", vi: "Nhịp chiêu", en: "Tempo" },
  { key: "PLAYSTYLE", vi: "Lối chơi", en: "Playstyle" },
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
  {
    code: "BURST",
    group: "DAMAGE",
    vi: "Dồn sát thương trong chớp mắt",
    en: "Burst damage",
    manual: true,
    shortVi: "Dồn sát thương",
    shortEn: "Burst",
  },
  {
    code: "SUSTAINED_DAMAGE",
    group: "DAMAGE",
    vi: "Sát thương duy trì trong giao tranh dài",
    en: "Sustained damage in long fights",
    manual: true,
    shortVi: "Sát thương duy trì",
    shortEn: "Sustained damage",
  },
  {
    // Hits every enemy in a zone or around the hero, not only the first one it reaches.
    code: "AREA_DAMAGE",
    group: "DAMAGE",
    vi: "Sát thương diện rộng",
    en: "Area damage",
    shortVi: "Sát thương vùng",
    shortEn: "Area damage",
  },
  {
    // A skill that raises the hero's own damage for a while, such as an ultimate that empowers its other skills.
    code: "SELF_BUFF",
    group: "DAMAGE",
    vi: "Tăng sát thương bản thân",
    en: "Boosts its own damage",
    shortVi: "Tăng sát thương bản thân",
    shortEn: "Self damage boost",
  },
  // Dash, leap and charge are three kinds of movement the owner tells apart; crossing walls is a trait of its own.
  {
    // Moves fast along the ground in a chosen direction.
    code: "DASH",
    group: "MOBILITY",
    vi: "Có kỹ năng lướt",
    en: "Has a dash",
    shortVi: "Lướt",
    shortEn: "Dash",
  },
  {
    // Jumps and lands on a chosen spot.
    code: "LEAP",
    group: "MOBILITY",
    vi: "Có kỹ năng nhảy",
    en: "Has a leap",
    shortVi: "Nhảy",
    shortEn: "Leap",
  },
  {
    // Rushes onto a target or to the point it hooked, such as an enemy it locked on.
    code: "CHARGE",
    group: "MOBILITY",
    vi: "Có kỹ năng lao tới",
    en: "Has a charge",
    shortVi: "Lao",
    shortEn: "Charge",
  },
  {
    code: "WALL_CROSS",
    group: "MOBILITY",
    vi: "Đi qua được tường",
    en: "Goes over walls",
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
    // Health back from regeneration, a cast, or an empowered attack or state; health won by a hit landing is lifesteal.
    code: "SELF_HEAL",
    group: "SURVIVAL",
    vi: "Hồi máu",
    en: "Heals itself",
    shortVi: "Hồi máu",
    shortEn: "Self-heal",
  },
  {
    // Health won back by hitting enemies with basic attacks or skills.
    code: "LIFESTEAL",
    group: "SURVIVAL",
    vi: "Hút máu khi gây sát thương",
    en: "Lifesteal",
    shortVi: "Hút máu",
    shortEn: "Lifesteal",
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
    // Takes no damage for a moment, the game's own word for it; a revive is coming back from death.
    code: "INVULNERABLE",
    group: "SURVIVAL",
    vi: "Vô địch, không nhận sát thương",
    en: "Invulnerable, takes no damage",
    shortVi: "Vô địch",
    shortEn: "Invulnerable",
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
    // an editor marks them skill by skill (ADR-029); such a skill is listed under suppression only, not hard control.
    code: "SUPPRESS",
    group: "CONTROL",
    vi: "Áp chế, không giải được",
    en: "Suppression, cannot be cleansed",
    shortVi: "Áp chế",
    shortEn: "Suppression",
  },
  {
    // The code is older than the pull trait; it now means a knock back only.
    code: "DISPLACE",
    group: "CONTROL",
    vi: "Đẩy lùi kẻ địch",
    en: "Knocks enemies back",
    shortVi: "Đẩy lùi",
    shortEn: "Knock back",
  },
  { code: "PULL", group: "CONTROL", vi: "Kéo kẻ địch", en: "Pulls enemies", shortVi: "Kéo", shortEn: "Pull" },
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
    // Both kinds of sight: an enemy that is hit or near stays revealed, or an area is lit up.
    code: "VISION",
    group: "TEAM",
    vi: "Lộ diện, soi tầm nhìn",
    en: "Reveals enemies or an area",
    shortVi: "Lộ diện, soi tầm nhìn",
    shortEn: "Reveal, vision",
  },
  {
    // A trait of the whole kit: no ability costs mana, whatever else it spends.
    code: "NO_MANA",
    group: "TEMPO",
    vi: "Không tốn năng lượng",
    en: "Costs no mana",
    shortVi: "Không tốn năng lượng",
    shortEn: "No mana",
  },
  {
    code: "FAST_ULTIMATE",
    group: "TEMPO",
    vi: "Chiêu cuối hồi nhanh",
    en: "Short ultimate cooldown",
    shortVi: "Chiêu cuối hồi nhanh",
    shortEn: "Fast ultimate",
  },
  {
    code: "COOLDOWN_RESET",
    group: "TEMPO",
    vi: "Làm mới chiêu",
    en: "Resets cooldowns",
    shortVi: "Làm mới chiêu",
    shortEn: "Cooldown reset",
  },
  {
    code: "POKE",
    group: "PLAYSTYLE",
    vi: "Cấu rỉa từ xa",
    en: "Pokes from range",
    manual: true,
    shortVi: "Cấu rỉa",
    shortEn: "Poke",
  },
  {
    code: "HIT_AND_RUN",
    group: "PLAYSTYLE",
    vi: "Đánh rồi chạy",
    en: "Hit and run",
    manual: true,
    shortVi: "Đánh rồi chạy",
    shortEn: "Hit and run",
  },
  {
    code: "ENGAGE",
    group: "PLAYSTYLE",
    vi: "Mở giao tranh",
    en: "Starts fights",
    shortVi: "Mở giao tranh",
    shortEn: "Engage",
  },
  {
    code: "KITE",
    group: "PLAYSTYLE",
    vi: "Thả diều, vừa đánh vừa lùi",
    en: "Kites, attacking while backing off",
    manual: true,
    shortVi: "Thả diều",
    shortEn: "Kite",
  },
  {
    code: "SUMMON",
    group: "PLAYSTYLE",
    vi: "Triệu hồi đồng minh hoặc bản sao",
    en: "Summons minions or clones",
    shortVi: "Triệu hồi",
    shortEn: "Summon",
  },
  {
    code: "FORM_SHIFT",
    group: "PLAYSTYLE",
    vi: "Đổi dạng",
    en: "Changes form",
    shortVi: "Đổi dạng",
    shortEn: "Form change",
  },
]

const order = new Map(HERO_TRAITS.map((trait, index) => [trait.code, index]))

/** The trait's place in the shared order; an unknown code goes last. */
export const heroTraitOrder = (code: string) => order.get(code as HeroTraitCode) ?? HERO_TRAITS.length

export const heroTraitInfo = (code: string): HeroTraitInfo | undefined =>
  HERO_TRAITS[order.get(code as HeroTraitCode) ?? -1]

/** A skill a trait comes from, with the part of the editor's note about that skill. */
export interface TraitSkillNote {
  skillKey: string
  note: string | null
}

const fold = (value: string) => value.normalize("NFC").toLocaleLowerCase("vi").trim()

/**
 * Splits an editor's trait note into the skills it names. Editors write one part per skill, parted by semicolons, each
 * starting with the skill's name, such as "Dash (6 s cooldown); Storm (50 s cooldown)". Each named part goes
 * to its skill without the name and the brackets around the rest; parts that name no skill stay as the note's rest.
 */
export function traitSkillNotes(
  detail: string | null | undefined,
  skills: readonly { skillKey: string; name?: string | null }[],
): { skills: TraitSkillNote[]; rest: string | null } {
  const notes = new Map(skills.map((skill) => [skill.skillKey, null as string | null]))
  const rest: string[] = []

  for (const part of (detail ?? "").split(";").map((value) => value.trim())) {
    if (!part) continue
    const skill = skills.find((entry) => entry.name && fold(part).startsWith(fold(entry.name)))
    if (!skill?.name || notes.get(skill.skillKey)) {
      rest.push(part)
      continue
    }
    const note = part
      .slice(skill.name.length)
      .trim()
      .replace(/^[:\-–]\s*/u, "")
      .replace(/^\((.*)\)$/u, "$1")
      .trim()
    notes.set(skill.skillKey, note || null)
  }

  return {
    skills: skills.map((skill) => ({ skillKey: skill.skillKey, note: notes.get(skill.skillKey) ?? null })),
    rest: rest.length ? rest.join("; ") : null,
  }
}
