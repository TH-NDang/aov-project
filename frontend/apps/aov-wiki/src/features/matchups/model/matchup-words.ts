import type { AbilityDigits, IdeaKind, ItemEffect, KitReason, Phase } from "./matchup-file"
import type { MatchupSide, MatchupSource } from "./matchup-model"

/** Words in Vietnamese and English, for `text(...words)`. */
export type Words = readonly [vietnamese: string, english: string]
/** The page's one way to say something: `useWikiText()`, or `localeText(locale)` outside components. */
export type Say = (vietnamese: string, english: string) => string

export const SOURCE_WORDS: Record<MatchupSource, Words> = {
  all: ["Tổng hợp", "Overall"],
  ranked: ["Đấu hạng", "Ranked"],
  events: ["Giải đấu", "Tournaments"],
  players: ["Tuyển thủ", "Pro players"],
}

/** How sure a pair is, by its marks: a guess first. */
export const LEVEL_WORDS: readonly Words[] = [
  ["Dự đoán", "Guess"],
  ["Có dấu hiệu", "Some signs"],
  ["Khá rõ", "Fairly clear"],
  ["Rất rõ", "Very clear"],
]

/** How hard a hero is to play, from 1. */
export const DIFFICULTY_WORDS: readonly Words[] = [
  ["Dễ", "Easy"],
  ["Trung bình", "Medium"],
  ["Khá khó", "Fairly hard"],
  ["Khó", "Hard"],
]

/** The title of a side, which names the hero. */
export const sideTitle = (side: MatchupSide, name: string, text: Say) =>
  side === "beatenBy" ? text(`Khắc chế ${name}`, `Counters ${name}`) : text(`${name} khắc chế`, `${name} counters`)

/** When a hero is strong, and which of a game's three parts that takes in. */
export const PHASES: Record<Phase, { words: Words; parts: readonly [boolean, boolean, boolean] }> = {
  early: { words: ["Đầu trận", "Early game"], parts: [true, false, false] },
  earlyMid: { words: ["Đầu đến giữa trận", "Early to mid game"], parts: [true, true, false] },
  mid: { words: ["Giữa trận", "Mid game"], parts: [false, true, false] },
  midLate: { words: ["Giữa trận trở đi", "Mid game on"], parts: [false, true, true] },
  late: { words: ["Cuối trận", "Late game"], parts: [false, false, true] },
  all: { words: ["Cả trận", "All game"], parts: [true, true, true] },
}

/** The three parts of a game and the minutes they end in. */
export const GAME_PARTS: readonly { words: Words; minutes: Words }[] = [
  { words: ["Đầu trận", "Early game"], minutes: ["dưới 14 phút", "under 14 min"] },
  { words: ["Giữa trận", "Mid game"], minutes: ["14 đến 18 phút", "14 to 18 min"] },
  { words: ["Cuối trận", "Late game"], minutes: ["trên 18 phút", "over 18 min"] },
]

const ABILITIES: readonly Words[] = [
  ["nội tại", "passive"],
  ["chiêu 1", "ability 1"],
  ["chiêu 2", "ability 2"],
  ["chiêu cuối", "ultimate"],
]

/** Abilities as readers say them: "13" is the first and the ultimate. */
export const abilityNames = (digits: AbilityDigits, text: Say) =>
  [...digits].map((digit) => text(...ABILITIES[Number(digit)]!)).join(", ")

/** What something does, and in brackets where in the kit. */
export function withAbilities(words: string, digits: AbilityDigits, text: Say) {
  const names = abilityNames(digits, text)
  return names ? `${words} (${names})` : words
}

/** Why abilities answer abilities: the reason's short name, what the one does, what the other lives on. */
export const REASON_WORDS: Record<KitReason, { name: Words; over: Words; under: Words }> = {
  trueArmor: {
    name: ["Sát thương chuẩn", "True damage"],
    over: ["Gây sát thương chuẩn, xuyên giáp", "Deals true damage, which ignores armor"],
    under: ["Sống nhờ giáp và máu", "Lives on armor and health"],
  },
  trueShield: {
    name: ["Sát thương chuẩn", "True damage"],
    over: ["Gây sát thương chuẩn, xuyên lá chắn", "Deals true damage, which ignores shields"],
    under: ["Có lá chắn", "Has a shield"],
  },
  maxHealth: {
    name: ["Theo máu tối đa", "By maximum health"],
    over: ["Gây sát thương theo máu tối đa", "Deals damage by maximum health"],
    under: ["Nhiều máu", "Has a lot of health"],
  },
  healing: {
    name: ["Giảm hồi máu", "Cuts healing"],
    over: ["Giảm hồi máu", "Cuts healing"],
    under: ["Hồi máu", "Healing"],
  },
  reveal: {
    name: ["Soi tàng hình", "Reveals stealth"],
    over: ["Làm lộ diện", "Reveals"],
    under: ["Tàng hình", "Stealth"],
  },
  projectiles: {
    name: ["Chặn đạn", "Blocks shots"],
    over: ["Chặn đạn", "Blocks shots"],
    under: ["Đánh bằng đạn", "Attacks with shots"],
  },
  physicalImmune: {
    name: ["Miễn vật lý", "Physical immunity"],
    over: ["Miễn sát thương vật lý", "Immune to physical damage"],
    under: ["Sống nhờ đòn đánh thường", "Lives on normal attacks"],
  },
  reflect: {
    name: ["Phản đòn", "Sends attacks back"],
    over: ["Bắn ngược đòn đánh thường", "Sends normal attacks back"],
    under: ["Sống nhờ đòn đánh thường", "Lives on normal attacks"],
  },
  suppress: {
    name: ["Áp chế", "Suppression"],
    over: ["Áp chế, miễn khống không đỡ được", "Suppresses, even through control immunity"],
    under: ["Dựa vào miễn khống", "Relies on control immunity"],
  },
  root: {
    name: ["Giữ chân", "Holds in place"],
    over: ["Giữ chân", "Holds in place"],
    under: ["Cần lướt", "Needs to dash"],
  },
  silence: {
    name: ["Câm lặng", "Silence"],
    over: ["Gây câm lặng", "Silences"],
    under: ["Cần tung liền nhiều chiêu", "Needs to chain abilities"],
  },
  untargetable: {
    name: ["Né chiêu", "Untargetable"],
    over: ["Không bị chọn làm mục tiêu", "Cannot be targeted"],
    under: ["Phải nhắm trúng một tướng", "Has to aim at one hero"],
  },
  guard: {
    name: ["Che đồng đội", "Guards allies"],
    over: ["Che chở đồng đội", "Guards an ally"],
    under: ["Cần hạ nhanh một mục tiêu", "Needs to take one target down fast"],
  },
}

/** Where a way to hide is more than one ability, how it comes about. */
const HIDING: Record<string, Words> = {
  sinestrea: ["khi lướt tới hoặc đứng yên 2,5 giây", "after the dash or 2.5 seconds of standing still"],
}

/** What the one who is beaten lives on, with its abilities and how it hides. */
export function weaknessOf(reason: KitReason, digits: AbilityDigits, hero: string, text: Say) {
  const words = withAbilities(text(...REASON_WORDS[reason].under), digits, text)
  const hiding = reason === "reveal" && HIDING[hero]
  return hiding ? `${words}, ${text(...hiding)}` : words
}

/** What more there is to say where a hero cuts healing. */
export const HEALING_NOTES: Record<string, Words> = {
  mganga: ["Lên thêm trang bị giảm hồi máu thì càng rõ.", "Stronger still with an item that cuts healing."],
  max: ["Không cộng dồn với trang bị giảm hồi máu.", "Does not add to items that cut healing."],
}

/** A group of items to think of: what they answer it with, and what the hero does. */
export const IDEA_WORDS: Record<IdeaKind, { answer: Words; does: Words }> = {
  healing: { answer: ["Giảm hồi máu", "Cuts healing"], does: ["Hồi máu", "Healing"] },
  magic: {
    answer: ["Chống sát thương phép", "Against magic damage"],
    does: ["Gây sát thương phép", "Deals magic damage"],
  },
  control: { answer: ["Chống khống chế", "Against crowd control"], does: ["Khống chế", "Crowd control"] },
  attacks: {
    answer: ["Giảm tốc đánh", "Slows attacks"],
    does: ["Đánh thường là chính", "Relies on normal attacks"],
  },
  health: {
    answer: ["Thêm lá chắn", "More shield"],
    does: ["Đánh theo phần trăm máu", "Damage by percent of health"],
  },
  burst: {
    answer: ["Né chiêu, chịu đòn", "Dodge or endure"],
    does: ["Dồn sát thương nhanh", "Fast burst damage"],
  },
  tank: {
    answer: ["Đánh theo máu, xuyên giáp", "Health damage, armor pierce"],
    does: ["Nhiều máu và giáp", "A lot of health and armor"],
  },
  trueDamage: {
    answer: ["Né, giảm sát thương, hồi máu", "Dodge, take less, heal"],
    does: ["Sát thương chuẩn, xuyên giáp và lá chắn", "True damage, through armor and shields"],
  },
  physical: {
    answer: ["Thêm giáp", "More armor"],
    does: ["Gây sát thương vật lý", "Deals physical damage"],
  },
  poke: { answer: ["Hồi máu, hút máu", "Healing, life steal"], does: ["Cấu rỉa từ xa", "Pokes from afar"] },
  stealth: { answer: ["Soi tàng hình", "Reveals stealth"], does: ["Tàng hình", "Stealth"] },
}
export const STEALS_WORDS: Words = ["Đánh thường kèm hút máu", "Normal attacks with life steal"]

export const EFFECT_WORDS: Record<ItemEffect, Words> = {
  cutHealing: ["Giảm hồi máu", "Cuts healing"],
  magicBlock: ["Giáp phép, chặn phép", "Magic defense, spell block"],
  magicHeal: ["Giáp phép, hồi máu", "Magic defense, healing"],
  teamCleanse: ["Giải khống chế cho đội", "Frees the team from control"],
  lowCleanse: ["Giải khống chế khi ít máu", "Frees from control at low health"],
  resistance: ["Kháng hiệu ứng", "Resistance"],
  attackSpeed: ["Giảm tốc đánh", "Slows attacks"],
  attackSpeedSlow: ["Giảm tốc đánh, làm chậm", "Slows attacks and movement"],
  teamShield: ["Lá chắn cho đội", "Shields the team"],
  damageShield: ["Lá chắn khi gây sát thương", "Shield on dealing damage"],
  bigShield: ["Lá chắn lớn", "Large shield"],
  invulnerable: ["Bất khả xâm phạm", "Invulnerable"],
  surviveDeath: ["Miễn đòn chí tử", "Survives a fatal hit"],
  revive: ["Hồi sinh", "Revives"],
  sight: ["Soi tầm nhìn", "Gives sight"],
  abilityHealth: ["Chiêu đánh theo máu", "Abilities hit by health"],
  attackHealth: ["Đánh thường theo máu", "Attacks hit by health"],
  cutArmor: ["Giảm giáp", "Cuts armor"],
  armorPierce: ["Xuyên giáp", "Armor pierce"],
  magicPierce: ["Xuyên giáp phép", "Magic pierce"],
  cutMagic: ["Giảm công phép, giáp phép", "Cuts magic attack and defense"],
  healTwo: ["Hồi máu cho 2 tướng", "Heals two heroes"],
  steadyHeal: ["Hồi máu liên tục", "Steady healing"],
  damageCut: ["Miễn thương", "Takes less damage"],
}

/** What a patch did to a hero, before its day. */
export const CHANGE_WORDS: Record<string, Words> = {
  BUFF: ["Tăng sức mạnh", "Buffed"],
  NERF: ["Giảm sức mạnh", "Nerfed"],
  REWORK: ["Làm lại", "Reworked"],
}
