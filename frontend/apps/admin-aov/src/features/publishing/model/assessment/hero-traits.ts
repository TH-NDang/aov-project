import { HERO_TRAITS, HERO_TRAIT_GROUPS } from "@aov/ui/lib/hero-traits"
import type { Skill, Trait, TraitCode } from "@/lib/hero-types"
import { skillLabel, skillSlot } from "../skills/hero-skills"

/**
 * The yes/no traits of a hero (ADR-029), as the Admin names them. The machine reads them from the Vietnamese skill text
 * and the game's own skill tags as suggestions; an editor confirms each one, and only confirmed traits are saved and
 * shown to readers. The list itself is shared with the Wiki.
 */
export const TRAIT_GROUPS = HERO_TRAIT_GROUPS.map((group) => group.vi)
export type TraitGroup = string

export interface TraitInfo {
  code: TraitCode
  group: TraitGroup
  label: string
  /** The skill text rarely says it, so the editor decides from play rather than from a suggestion. */
  manual?: boolean
}

export const TRAITS: readonly TraitInfo[] = HERO_TRAITS.map((trait) => ({
  code: trait.code,
  group: HERO_TRAIT_GROUPS.find((group) => group.key === trait.group)!.vi,
  label: trait.vi,
  manual: trait.manual,
}))

const order = new Map(TRAITS.map((trait, index) => [trait.code, index]))
export const traitInfo = (code: TraitCode) => TRAITS[order.get(code) ?? 0]!
export const TRAIT_DETAIL_MAX = 300

/** A trait the skill text supports, with the skills that give it and the sentence that says so. */
export interface TraitSuggestion {
  code: TraitCode
  skillKeys: string[]
  evidence: { skillKey: string; text: string } | null
  /** A one-line detail in Vietnamese where the text gives one, such as how long crowd control lasts; else empty. */
  detail: string
}

type CrowdControl = "STUN" | "KNOCK_UP" | "SUPPRESS" | "PETRIFY" | "FREEZE" | "SLEEP" | "TAUNT" | "ROOT" | "POLYMORPH"
/** A slow is no trait of its own, but it is crowd control the game's generic control tag may stand for. */
type Control = CrowdControl | "OTHER" | "KNOCK_BACK" | "PULL" | "SILENCE" | "SLOW"

// Every keyword ends at a word boundary, so the words for an empowered basic attack never read as petrify.
const HARD_CC: { type: CrowdControl; label: string; pattern: RegExp }[] = [
  { type: "STUN", label: "choáng", pattern: /(làm |gây |bị |hiệu ứng )?choáng(?!\p{L})/u },
  { type: "KNOCK_UP", label: "hất tung", pattern: /hất (tung|văng)(?!\p{L})/u },
  { type: "SUPPRESS", label: "áp chế", pattern: /áp chế(?!\p{L})/u },
  { type: "PETRIFY", label: "hóa đá", pattern: /(?<!\p{L})hóa đá(?!\p{L})/u },
  { type: "FREEZE", label: "đóng băng", pattern: /đóng băng(?!\p{L})/u },
  { type: "SLEEP", label: "ngủ", pattern: /(khiến|làm|bị|rơi vào) (\S+ ){0,4}ngủ(?!\p{L})|ru ngủ/u },
  { type: "TAUNT", label: "khiêu khích", pattern: /khiêu khích(?!\p{L})/u },
  { type: "ROOT", label: "trói", pattern: /trói (buộc|chân)(?!\p{L})|giam cầm(?!\p{L})|bị trói(?!\p{L})/u },
  { type: "POLYMORPH", label: "biến hình", pattern: /biến (kẻ địch|mục tiêu|chúng|nạn nhân) thành/u },
]
const DISPLACE: { type: "KNOCK_BACK" | "PULL"; label: string; pattern: RegExp }[] = [
  {
    type: "KNOCK_BACK",
    label: "đẩy lùi",
    pattern:
      /đẩy lùi|đẩy (kẻ địch|mục tiêu|chúng|địch|nạn nhân)|hất (kẻ địch|mục tiêu|chúng|địch|nạn nhân)? ?(ra sau|về sau|ngược)/u,
  },
  {
    type: "PULL",
    label: "kéo",
    pattern:
      /kéo (kẻ địch|mục tiêu|chúng|địch|nạn nhân|tướng địch|những kẻ địch)|hút (kẻ địch|mục tiêu|chúng|địch|nạn nhân|những kẻ địch)|kéo về|kéo lại/u,
  },
]
const SOFT: { type: "SLOW" | "SILENCE"; pattern: RegExp }[] = [
  { type: "SLOW", pattern: /làm chậm|giảm (\d+(?:\.\d+)?%? )?tốc chạy/u },
  { type: "SILENCE", pattern: /câm lặng/u },
]
// The game's own tags name the effect even when the text words it differently.
const TAG_CONTROL: Record<string, Control> = {
  Choáng: "STUN",
  "Hất tung": "KNOCK_UP",
  "Áp chế": "SUPPRESS",
  "Đóng băng": "FREEZE",
  "Kh.khích": "TAUNT",
  "Trói chân": "ROOT",
  "Đẩy lùi": "KNOCK_BACK",
  "Làm chậm": "SLOW",
  "Câm lặng": "SILENCE",
}
const CONTROL_LABEL: Record<Control, string> = {
  STUN: "choáng",
  KNOCK_UP: "hất tung",
  SUPPRESS: "áp chế",
  PETRIFY: "hóa đá",
  FREEZE: "đóng băng",
  SLEEP: "ngủ",
  TAUNT: "khiêu khích",
  ROOT: "trói",
  POLYMORPH: "biến hình",
  OTHER: "khống chế",
  KNOCK_BACK: "đẩy lùi",
  PULL: "kéo",
  SILENCE: "câm lặng",
  SLOW: "làm chậm",
}
// Crowd control counts as area only when the sentence names several victims, not when it merely states a range.
const AREA_CC =
  /(những|các|tất cả) (kẻ địch|nạn nhân|mục tiêu|tướng địch|kẻ|tướng)|(kẻ địch|tướng địch|địch|mục tiêu|nạn nhân) (trong phạm vi|xung quanh|lân cận|trúng chiêu|bên trong|trong vùng)|xung quanh|lân cận|(hất tung|đẩy lùi|làm chậm|làm choáng) chúng/u
const ALLY = /đồng minh|đồng đội/u
// Three kinds of movement: a leap lands on a chosen spot, a charge rushes onto a target or the point it hooked, a dash
// moves along the ground. A lunge that comes with a basic attack moves the hero as part of the hit, so it gives none.
type Movement = "DASH" | "LEAP" | "CHARGE"
const LEAP_WORD = /nhảy (tới|đến|về|lên|xổ|vào|ra|vồ|lùi)|bổ nhào|tung người|bật nhảy/u
const CHARGE_WORD =
  /lao (tới|đến|về|lên|vào|ra|thẳng)|xông (thẳng |tới|đến|vào)|húc (tới|đến|về)|biến lại gần|áp sát|đột kích (tới|đến)/u
const DASH_WORD = /lướt|dịch chuyển|tốc biến|lộn|vọt|độn thổ|phóng (tới|đến|về|lên|xuống)|bay (tới|đến|về)/u
// Whatever word moves the hero, landing on an enemy makes it a charge.
const ONTO_TARGET =
  /(lướt|phóng|bay|vọt|dịch chuyển|tốc biến|lộn) (\S+ )?(đến|tới|xuống|vào) (\S+ ){0,2}(kẻ địch|tướng địch|mục tiêu|nạn nhân|đối phương)/u
const BASIC_ATTACK = /đòn đánh (thường )?(kế|tiếp|sau|cường hóa)/u
/** The kind of movement a sentence moves the hero with, if any. */
function movement(text: string): Movement | null {
  if (BASIC_ATTACK.test(text)) return null
  if (LEAP_WORD.test(text)) return "LEAP"
  if (CHARGE_WORD.test(text)) return "CHARGE"
  if (DASH_WORD.test(text)) return ONTO_TARGET.test(text) ? "CHARGE" : "DASH"
  return null
}
const CC_IMMUNE = /miễn khống|miễn nhiễm (?:\S+ ){0,6}khống chế|không thể bị khống chế/u
// Text saying the control holds through Purify and the like, which is what the suppression trait is for.
const UNCLEANSABLE = /không thể (bị )?(thanh tẩy|hóa giải|giải trừ|giải khống)/u
const CLEANSE = /giải (?:trừ )?(?:mọi |các |tất cả )?(?:trạng thái |hiệu ứng )?(?:khống|tiêu cực|bất lợi|xấu)/u
const UNTARGETABLE = /không (thể )?bị (chọn|khóa) (làm )?mục tiêu/u
const STEALTH = /tàng hình|ngụy trang|ẩn thân/u
// The bare word for recovery is often the enemy's healing being cut, so it only helps find the sentence of a heal.
const HEAL = /hồi (\S+ ){0,8}máu/u
const HEAL_SENTENCE = /hồi (\S+ ){0,8}máu|hồi phục/u
// Health won back by hitting is lifesteal, not a self heal: the word for it, or a heal the sentence ties to a hit. A
// cut to healing names the words without giving any.
const LIFESTEAL = /hút máu/u
const ON_HIT = /trúng|gây (\S+ ){0,3}sát thương|sát thương (gây ra|đã gây)|công kích|đòn đánh/u
const HEAL_CUT = /giảm (\S+ ){0,4}(hiệu quả )?(hồi|hút) (\S+ ){0,2}máu/u
const STACKS = /cộng dồn|tầng/u
/** Whether a sentence heals by hitting; a heal at full stacks does when the skill's stacks come from hits. */
const stealsHealth = (text: string, stacksOnHit = false) =>
  !ALLY.test(text) &&
  !HEAL_CUT.test(text) &&
  (LIFESTEAL.test(text) || (HEAL.test(text) && (ON_HIT.test(text) || (stacksOnHit && STACKS.test(text)))))
// The hero raising its own damage for a while, such as an ultimate that empowers the other skills.
const SELF_BUFF =
  /cường hóa bản thân|(bản thân|được) (được )?tăng (\S+ ){0,3}(công vật lý|công phép|sát thương)(?! (lên|với|cho) (đơn vị|lính|quái|công trình|trụ))|tăng (\d+(?:\.\d+)?%? )?(\(\S+\) )?(công vật lý|công phép)/u
const RATIO =
  /(\d+(?:\.\d+)?)\s*%\s*(công vật lý cộng thêm|công vật lý thêm|công vật lý|công vl|công phép thêm|công phép cộng thêm|công phép|máu tối đa(?: của)?(?: bản thân| mục tiêu)?|máu thêm|máu đã mất|máu hiện tại|giáp)/gu
const BASE = /(?:^|[\s(])(\d+(?:\.\d+)?)(?=\s*(?:\(|\+|sát thương|$))(?!\s*%)/gu
const REDUCTION = /miễn thương|giảm (\d+(?:\.\d+)?%? )?sát thương (phải |gánh )?chịu/u
// Invulnerable is taking no damage for a moment; a revive is coming back from death or refusing to die.
const INVULNERABLE = /vô địch|miễn nhiễm (với )?(mọi |toàn bộ )?sát thương|không (nhận|chịu) (bất kỳ |mọi )?sát thương/u
const REVIVE = /bất tử|hồi sinh|miễn tử|không thể bị hạ/u
const GLOBAL = /truyền tống|trên (toàn )?bản đồ|toàn bản đồ/u
const TERRAIN = /xuyên (qua )?(địa hình|tường)|vượt (qua )?địa hình|băng qua (địa hình|tường)/u
const TRUE_DAMAGE_WORDS = /thành sát thương chuẩn|đều là sát thương chuẩn|gây sát thương chuẩn/u
const EXECUTE = /(dưới|thấp hơn|ít hơn) \d+% máu|kết liễu|trảm|hành quyết/u
const ARMOR_SHRED = /giảm (\d+(?:\.\d+)?%? ?)?(\(\S+\) )?(giáp|kháng phép|giáp phép)(?! ?(của )?bản thân)/u
const VISION = /lộ diện|tầm nhìn/u
const DURATION = /(?:(\d+(?:\.\d+)?)\s*(?:-|–|đến|~)\s*)?(\d+(?:\.\d+)?)\s*giây/u
// An ultimate counts as fast at this level 1 cooldown or below; most ultimates take 31 to 50 seconds.
export const FAST_ULTIMATE_SECONDS = 20
// The game labels a mana cost with its short word for mana; any other label is another resource, such as inner
// energy.
const MANA_COST = /^n\.\s?lượng$/u
const TAKEDOWN = /hạ gục|tiêu diệt|kết liễu|bị hạ|bị diệt|phụ hạ|hỗ trợ hạ|địch chết/u
// An ability that is ready again at once: refreshed, or its cooldown finished on the spot. The game uses the same verb
// for an effect that starts over, so the words around it must name a cooldown or an ability.
const REFRESH =
  /(làm mới|đặt lại) (?!vào)(thời gian hồi|(\S+ ){0,3}(hồi chiêu|chiêu))|(hồi chiêu|chiêu \d) (\S+ ){0,4}(làm mới|đặt lại)(?! vào)|(lập tức|ngay) (được )?hồi chiêu|hoàn tất (thời gian )?hồi chiêu/u
// A cooldown cut short by a share, which stands on either side of the word for cooldown.
const REFUND = /(?:giảm|hoàn lại|hoàn trả) (?:(\d+)% (?:\S+ ){0,2}hồi chiêu|(?:\S+ ){0,2}hồi chiêu (?:\S+ )?(\d+)%)/u
// A takedown that gives back less than this share of a cooldown does not count as a reset.
const RESET_SHARE = 50
const SUMMON =
  /triệu hồi (\S+ ){0,3}(lính|quái|thú|sói|chim|rồng|bản sao|phân thân|ảo ảnh|tay sai|linh hồn|binh|vệ binh|hộ vệ|đệ tử)|tạo (ra )?(\S+ ){0,2}(bản sao|phân thân|ảo ảnh)/u
const FORM_SHIFT =
  /(biến hình|hóa thân)(?! (kẻ địch|mục tiêu|chúng|nạn nhân))|chuyển (sang |đổi )?(dạng|hình thái)|đổi (dạng|hình thái)|(hai|2) (dạng|hình thái|tư thế)/u

const strip = (text: string) => text.replace(/<[^>]+>/g, "")
const squash = (text: string) => text.replace(/\s+/g, " ").trim()
const lower = (text: string) => text.toLocaleLowerCase("vi")
const num = (value: unknown) => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN
  return Number.isFinite(parsed) ? parsed : null
}
// Seconds are a game number, written as the game writes them: a decimal point, no grouping (QUY-UOC-VIET §3).
const seconds = (value: number) => String(value)
const record = (value: unknown) =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null

/** Sentences of a description, split on line breaks and on full stops that end a clause. */
function sentences(description: string) {
  return strip(description)
    .split(/\n+|(?<=[^\d.])\.\s+|(?<=\d)\.\s+(?=[A-ZÀ-Ỹ])|;\s+/u)
    .map(squash)
    .filter((part) => part.length > 2)
}

/** Whether a sentence makes an ability ready again at once, or gives back most of a cooldown for a takedown. */
function resetsCooldown(text: string) {
  if (REFRESH.test(text)) return true
  const share = REFUND.exec(text)
  return !!share && TAKEDOWN.test(text) && Number(share[1] ?? share[2]) >= RESET_SHARE
}

function snapshot(skill: Skill) {
  return record(skill.effects.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata)
}

/**
 * Whether a sentence deals true damage, rather than naming it as damage the hero takes. Each damage word reads only
 * the words since the previous one, so "takes physical / true damage" stays damage taken.
 */
function dealsTrueDamage(text: string) {
  let from = 0
  for (const match of text.matchAll(/sát thương (vật lý|phép|chuẩn)/gu)) {
    const before = text.slice(Math.max(from, match.index - 170), match.index)
    from = match.index + match[0].length
    const numbers = [...before.matchAll(RATIO)].length > 0 || [...before.matchAll(BASE)].length > 0
    const dealt = /gây|chịu|kèm|cộng thêm|thành|thêm/u.test(before) || numbers
    const received = /(bản thân|khi) (phải )?chịu (\S+ ){0,3}$/u.test(before) && !numbers
    if (match[1] === "chuẩn" && dealt && !received) return true
  }
  return TRUE_DAMAGE_WORDS.test(text)
}

/** The kinds of the target's health a sentence turns into damage. */
function percentHealth(text: string) {
  const kinds = new Set<"MAX" | "CURRENT" | "MISSING">()
  const patterns: [RegExp, number][] = [
    [/(\d+(?:\.\d+)?)\s*%\s*máu (tối đa|hiện tại|đã mất)(?: của)? (mục tiêu|kẻ địch|nạn nhân|đối phương|địch)/gu, 2],
    [/máu (tối đa|hiện tại|đã mất) (?:của )?(?:mục tiêu|kẻ địch|nạn nhân) ?(\d+(?:\.\d+)?)\s*%/gu, 1],
    [/máu mục tiêu (tối đa|hiện tại|đã mất) (\d+(?:\.\d+)?)\s*%/gu, 1],
    [/(\d+(?:\.\d+)?)\s*%\s*máu (đã mất|hiện tại)(?= (?:chuyển )?thành sát thương| \(mỗi)/gu, 2],
    [/(?:thêm|kèm) máu (tối đa) mục tiêu/gu, 1],
  ]
  for (const [pattern, index] of patterns)
    for (const match of text.matchAll(pattern))
      kinds.add(match[index] === "tối đa" ? "MAX" : match[index] === "hiện tại" ? "CURRENT" : "MISSING")
  // A heal that reads the hero's own missing health is not damage.
  if (kinds.size && /hồi (\S+ ){0,6}máu đã mất/u.test(text) && !/sát thương/u.test(text)) return new Set()
  return kinds
}

interface ControlRead {
  type: Control
  /** How long the control lasts as the text writes it: one number, or the range it grows over with the skill's rank. */
  seconds: string | null
  area: boolean
}

function crowdControl(text: string, skillArea: boolean): ControlRead[] {
  const found: ControlRead[] = []
  const scan = (list: { type: Control; pattern: RegExp }[], kind: "HARD" | "DISPLACE" | "SOFT") => {
    for (const entry of list) {
      const match = entry.pattern.exec(text)
      if (!match) continue
      // Immunity or cleansing sentences mention the effect without applying it.
      const around = text.slice(Math.max(0, match.index - 40), match.index)
      if (/miễn( nhiễm| dịch)?( hiệu ứng)? ?$|giải (trừ|khống)|không thể bị (\S+ ){0,2}$|kháng /u.test(around)) continue
      const after = text.slice(match.index, match.index + 90)
      // A pull or push that only moves minions and monsters is not crowd control on heroes.
      if (kind === "DISPLACE" && /^.{0,40}không phải tướng/u.test(after)) continue
      // A slow the hero puts on itself is a cost, not crowd control.
      if (kind === "SOFT" && /^\S+( \S+)? bản thân/u.test(after)) continue
      // Some text writes the duration before the effect word.
      const before = /(\d+(?:\.\d+)?)\s*giây\s*$/u.exec(text.slice(Math.max(0, match.index - 14), match.index))
      const range = DURATION.exec(after)
      const duration = range
        ? range[1]
          ? `${seconds(num(range[1])!)}–${seconds(num(range[2])!)}`
          : seconds(num(range[2])!)
        : before
          ? seconds(num(before[1])!)
          : null
      found.push({ type: entry.type, seconds: duration, area: skillArea || AREA_CC.test(text) })
    }
  }
  scan(HARD_CC, "HARD")
  scan(DISPLACE, "DISPLACE")
  scan(SOFT, "SOFT")
  return found
}

/** The trait a kind of control gives; a slow gives none. */
const controlTrait = (type: Control): TraitCode | null =>
  type === "SLOW"
    ? null
    : type === "SILENCE"
      ? "SILENCE"
      : type === "KNOCK_BACK"
        ? "DISPLACE"
        : type === "PULL"
          ? "PULL"
          : "HARD_CC"

/** The Vietnamese text and name a skill is read from; other languages have no reading rules. */
function vietnamese(skill: Skill) {
  const text = skill.translations.find((translation) => translation.locale === "vi-VN")
  return text ? { name: text.name || skillLabel(skill), description: text.description ?? "" } : null
}

/**
 * Suggests traits from the skills' Vietnamese text and tags, in the fixed trait order. A tag the game puts on a skill
 * counts even when the text words it otherwise; then the evidence names the tag instead of a sentence.
 */
export function suggestTraits(skills: Skill[]): TraitSuggestion[] {
  const found = new Map<TraitCode, { skillKeys: string[]; evidence: TraitSuggestion["evidence"]; parts: string[] }>()
  const add = (code: TraitCode, skill: Skill, evidence: string | null, part?: string) => {
    const entry = found.get(code) ?? { skillKeys: [], evidence: null, parts: [] }
    found.set(code, entry)
    if (!entry.skillKeys.includes(skill.skillKey)) entry.skillKeys.push(skill.skillKey)
    if (part && !entry.parts.includes(part)) entry.parts.push(part)
    if (!entry.evidence && evidence)
      entry.evidence = {
        skillKey: skill.skillKey,
        text: evidence.length > 220 ? `${evidence.slice(0, 217)}…` : evidence,
      }
  }

  // What the active skills cost: whether any spends mana, and the names of the other resources they spend.
  let priced = false
  let mana = false
  const resources = new Set<string>()

  for (const skill of skills) {
    const read = vietnamese(skill)
    if (!read) continue
    const meta = snapshot(skill)
    const cost = record(meta?.energyCost)
    const spent = num(cost?.value)
    if (skill.kind === "ACTIVE" && spent !== null) {
      priced = true
      const resource = squash(strip(String(cost?.display ?? "")).split(":")[0] ?? "")
      if (spent > 0 && (!resource || MANA_COST.test(lower(resource)))) mana = true
      else if (spent > 0)
        resources.add(
          lower(resource)
            .replace(/^(tiêu hao|hao) /u, "")
            .replace(/ (cần|dùng)$/u, ""),
        )
    }
    const tags = (Array.isArray(meta?.tags) ? meta.tags : [])
      .filter((tag): tag is string => typeof tag === "string")
      .map((tag) => squash(strip(tag)))
    const cooldown = num(record(meta?.cooldown)?.value) ?? num(record(meta?.cooldown)?.seconds)
    const parts = sentences(read.description)
    const all = lower(squash(strip(read.description)))
    const sentence = (pattern: RegExp) => parts.find((part) => pattern.test(lower(part))) ?? null
    const tagged = (tag: string) => (tags.includes(tag) ? `Nhãn “${tag}” của game trên ${read.name}` : null)
    const skillArea = tags.includes("ST vùng")
    const controls: ControlRead[] = []
    const stacksOnHit = parts.some((part) => STACKS.test(lower(part)) && ON_HIT.test(lower(part)))

    for (const part of parts) {
      const text = lower(part)
      if (dealsTrueDamage(text)) add("TRUE_DAMAGE", skill, part)
      for (const kind of percentHealth(text))
        add(kind === "MISSING" ? "MISSING_HP_DAMAGE" : "PERCENT_HP_DAMAGE", skill, part)
      if (EXECUTE.test(text) && /sát thương|hạ gục|tiêu diệt/u.test(text)) add("MISSING_HP_DAMAGE", skill, part)
      if (ARMOR_SHRED.test(text) && !/giảm sát thương/u.test(text.slice(0, 12))) add("ARMOR_SHRED", skill, part)
      for (const control of crowdControl(text, skillArea)) {
        controls.push(control)
        const trait = controlTrait(control.type)
        if (trait) add(trait, skill, part)
      }
      if (stealsHealth(text, stacksOnHit)) add("LIFESTEAL", skill, part)
      if (SELF_BUFF.test(text) && !ALLY.test(text)) add("SELF_BUFF", skill, part)
      if (ALLY.test(text)) {
        if (HEAL_SENTENCE.test(text)) add("ALLY_HEAL", skill, part)
        if (/lá chắn/u.test(text)) add("ALLY_SHIELD", skill, part)
        if (/tăng (\S+ ){0,6}(tốc chạy|tốc đánh|công|giáp|sát thương)|miễn (khống|thương)|giải (trừ|khống)/u.test(text))
          add("ALLY_BUFF", skill, part)
      }
      if (resetsCooldown(text)) add("COOLDOWN_RESET", skill, part, read.name)
      if (SUMMON.test(text)) add("SUMMON", skill, part)
      if (FORM_SHIFT.test(text)) add("FORM_SHIFT", skill, part)
      if (VISION.test(text)) add("VISION", skill, part)
      if (GLOBAL.test(text)) add("GLOBAL", skill, part)
      if (TERRAIN.test(text) && !/không xuyên/u.test(text)) add("WALL_CROSS", skill, part)
    }

    if (tags.includes("Chuẩn")) add("TRUE_DAMAGE", skill, tagged("Chuẩn"))
    if (skillArea) add("AREA_DAMAGE", skill, tagged("ST vùng"))
    for (const [tag, type] of Object.entries(TAG_CONTROL))
      if (tags.includes(tag) && !controls.some((control) => control.type === type)) {
        controls.push({ type, seconds: null, area: skillArea })
        const trait = controlTrait(type)
        if (trait) add(trait, skill, tagged(tag))
      }
    if (tags.includes("Khống chế") && !controls.length) {
      controls.push({ type: "OTHER", seconds: null, area: skillArea })
      add("HARD_CC", skill, tagged("Khống chế"))
    }
    // Suppression is hard control that holds through Purify: a skill with it keeps its hard control and gets both.
    const held = controls.filter(
      (control) => control.type === "SUPPRESS" || (controlTrait(control.type) === "HARD_CC" && UNCLEANSABLE.test(all)),
    )
    if (held.length)
      add(
        "SUPPRESS",
        skill,
        held.some((control) => control.type === "SUPPRESS")
          ? (sentence(/áp chế/u) ?? tagged("Áp chế"))
          : sentence(UNCLEANSABLE),
      )
    // A skill with suppression is listed under it alone, not under hard control as well.
    const hard = found.get("HARD_CC")
    if (held.length && hard) {
      hard.skillKeys = hard.skillKeys.filter((key) => key !== skill.skillKey)
      if (hard.evidence?.skillKey === skill.skillKey) hard.evidence = null
      if (!hard.skillKeys.length) found.delete("HARD_CC")
    }
    // One detail part per kind of control on this skill: the skill name, then the effect, its seconds and its area.
    for (const control of controls) {
      const trait = controlTrait(control.type)
      if (!trait) continue
      const what = [
        `${CONTROL_LABEL[control.type]}${control.seconds ? ` ${control.seconds} giây` : ""}`,
        control.area ? "diện rộng" : "",
      ]
        .filter(Boolean)
        .join(", ")
      if (held.includes(control)) found.get("SUPPRESS")!.parts.push(`${read.name} (${what})`)
      if (!(held.length && trait === "HARD_CC")) found.get(trait)!.parts.push(`${read.name} (${what})`)
    }

    // Each kind of movement the sentences name; the game's movement tag alone does not say which, so it reads as a dash.
    const moves = new Map<Movement, string>()
    if (skill.kind === "ACTIVE")
      for (const part of parts) {
        const kind = movement(lower(part))
        if (kind && !moves.has(kind)) moves.set(kind, part)
      }
    if (!moves.size && tags.includes("Dịch chuyển")) moves.set("DASH", tagged("Dịch chuyển")!)
    for (const [kind, evidence] of moves)
      add(kind, skill, evidence, `${read.name}${cooldown ? ` (hồi chiêu ${seconds(cooldown)} giây)` : ""}`)
    // Moving in and landing hard control or a knock back on several enemies opens a fight.
    const opener = controls.find((control) => control.area && controlTrait(control.type) !== "SILENCE")
    if (moves.size && skill.kind === "ACTIVE" && opener && controlTrait(opener.type))
      add("ENGAGE", skill, [...moves.values()][0]!, read.name)
    // A zero cooldown is a toggle or a recast, not a fast ultimate.
    if (skill.kind === "ACTIVE" && skillSlot(skill) === 3 && cooldown && cooldown <= FAST_ULTIMATE_SECONDS)
      add("FAST_ULTIMATE", skill, null, `${read.name} (hồi chiêu ${seconds(cooldown)} giây)`)
    if (tags.includes("Không bị khóa m.tiêu") || UNTARGETABLE.test(all))
      add("UNTARGETABLE", skill, sentence(UNTARGETABLE) ?? tagged("Không bị khóa m.tiêu"))
    if (tags.includes("Ẩn thân") || STEALTH.test(all)) add("STEALTH", skill, sentence(STEALTH) ?? tagged("Ẩn thân"))
    if (tags.includes("Lá chắn") || /lá chắn/u.test(all))
      add("SHIELD", skill, sentence(/lá chắn/u) ?? tagged("Lá chắn"))
    // A heal that only comes from hitting is lifesteal, which the sentences above already gave.
    const selfHeal = parts.find((part) => HEAL.test(lower(part)) && !stealsHealth(lower(part), stacksOnHit))
    const stole = found.get("LIFESTEAL")?.skillKeys.includes(skill.skillKey) ?? false
    if (selfHeal || (tags.includes("Hồi phục") && !stole))
      add("SELF_HEAL", skill, selfHeal ?? sentence(HEAL_SENTENCE) ?? tagged("Hồi phục"))
    if (tags.includes("Miễn thương") || REDUCTION.test(all))
      add("DAMAGE_REDUCTION", skill, sentence(REDUCTION) ?? tagged("Miễn thương"))
    if (tags.includes("Miễn khống") || CC_IMMUNE.test(all))
      add("CC_IMMUNE", skill, sentence(CC_IMMUNE) ?? tagged("Miễn khống"))
    if (tags.includes("Giải khống") || CLEANSE.test(all))
      add("CLEANSE", skill, sentence(CLEANSE) ?? tagged("Giải khống"))
    if (tags.includes("Vô địch") || INVULNERABLE.test(all))
      add("INVULNERABLE", skill, sentence(INVULNERABLE) ?? tagged("Vô địch"))
    const revive = ["Miễn tử", "Hồi sinh"].find((tag) => tags.includes(tag))
    if (revive || REVIVE.test(all)) add("REVIVE", skill, sentence(REVIVE) ?? (revive ? tagged(revive) : null))
  }

  // A trait of the whole kit, so it names no skill.
  if (priced && !mana)
    found.set("NO_MANA", {
      skillKeys: [],
      evidence: null,
      parts: resources.size ? [`Dùng ${[...resources].join(", ")} thay năng lượng`] : [],
    })

  return TRAITS.filter((trait) => found.has(trait.code)).map((trait) => {
    const entry = found.get(trait.code)!
    // Crowd control, movement and the tempo traits add numbers to the skill names, which are shown anyway; the other
    // details are left for the editor to write, such as how long an immunity lasts.
    const detail = [...new Set(entry.parts)].join("; ").slice(0, TRAIT_DETAIL_MAX)
    return { code: trait.code, skillKeys: entry.skillKeys, evidence: entry.evidence, detail }
  })
}

/** The traits in their fixed order, with skill keys that still exist and blank details left out. */
export function cleanTraits(traits: Trait[], skills: Skill[]): Trait[] {
  const keys = skills.map((skill) => skill.skillKey)
  return [...traits]
    .sort((left, right) => (order.get(left.code) ?? 0) - (order.get(right.code) ?? 0))
    .map((trait) => ({
      code: trait.code,
      skillKeys: keys.filter((key) => trait.skillKeys.includes(key)),
      translations: trait.translations
        .map((text) => ({ locale: text.locale, detail: text.detail.trim() }))
        .filter((text) => text.detail),
    }))
}

/** The detail of a trait in a language, or nothing when it has not been written there. */
export const traitDetail = (trait: Trait, locale: string) =>
  trait.translations.find((text) => text.locale === locale)?.detail ?? ""

/** A trait with its detail in one language replaced, the other languages kept. */
export function withTraitDetail(trait: Trait, locale: string, detail: string): Trait {
  const others = trait.translations.filter((text) => text.locale !== locale)
  return { ...trait, translations: detail ? [...others, { locale, detail }] : others }
}
