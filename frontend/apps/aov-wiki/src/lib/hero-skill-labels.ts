import { isVietnameseLocale, localeText, wordsIn, type WordPair } from "@aov/ui/lib/locale-text"

/**
 * Skill data keeps some labels exactly as the game shows them in Vietnamese, with no translation of their own: the rows
 * of the level table, the cooldown and cost lines, and the names of forms and states. English readers get them through
 * these tables. A label that is not listed stays as recorded, and so do names the project could not verify in English.
 */
const RANK_LABELS: Record<string, string> = {
  "% thêm": "Bonus %",
  "3 giai điệu đầu": "First 3 melodies",
  "Công VL": "Attack Damage",
  "Công vật lý": "Attack Damage",
  "Công vật lý bản thân": "Own Attack Damage",
  "Cộng dồn": "Stacks",
  "Cộng dồn tối đa": "Maximum stacks",
  "Cướp đoạt tốc chạy": "Movement Speed stolen",
  "Cường hóa ST gốc": "Enhanced base damage",
  "Cường hóa đánh thường": "Enhanced normal attack",
  "Dự bị": "Charges",
  "Dự trữ": "Charges",
  "Giáp cận chiến": "Melee Armor",
  "Giảm giáp": "Armor reduction",
  "Giảm giáp phép": "Magic Defense reduction",
  "Giảm giáp và giáp phép": "Armor and Magic Defense reduction",
  "Giảm hồi chiêu": "Cooldown reduction",
  "Giảm sát thương": "Damage reduction",
  "Giảm tốc chạy": "Movement Speed reduction",
  "Giới hạn dung lượng": "Capacity limit",
  "Hiệu ứng suy nhược": "Weaken effect",
  "Hút máu": "Life Steal",
  "Hồi chiêu": "Cooldown",
  "Hồi chiêu (giây)": "Cooldown (seconds)",
  "Hồi chiêu cơ bản": "Base cooldown",
  "Hồi máu": "Healing",
  "Hồi máu cơ bản": "Base healing",
  "Hồi máu gốc": "Base healing",
  "Hồi máu kéo dài": "Healing over time",
  "Hồi máu thêm": "Bonus healing",
  "Hồi máu đã mất": "Lost HP restored",
  "Hồi năng lượng": "Mana restored",
  "Hồi phục bản thân": "Self recovery",
  "Hồi phục cơ bản": "Base recovery",
  "Hồi phục cường hóa": "Enhanced recovery",
  "Kháng hiệu ứng": "Resistance",
  "Liên tục làm chậm": "Continuous slow",
  "Làm chậm": "Slow",
  "Làm chậm bản thân": "Self slow",
  "Lá chắn": "Shield",
  "Lá chắn chắn sát thương": "Damage-blocking shield",
  "Lá chắn chặn sát thương": "Damage-blocking shield",
  "Lá chắn giảm sát thương": "Damage-reducing shield",
  "Lá chắn gốc": "Base shield",
  "Lá chắn miễn thương": "Damage-immunity shield",
  "Lá chắn mỗi lần": "Shield per cast",
  "Lá chắn va chạm": "Collision shield",
  "Miễn ST": "Damage reduction",
  "Miễn thương": "Damage reduction",
  "Máu hiện tại": "Current HP",
  "Máu hồi": "HP restored",
  "Máu hồi sinh": "Revive HP",
  "Máu tối đa": "Max HP",
  "Máu đã mất": "Lost HP",
  "Ngân vang": "Resonance",
  "Nội tại tốc chạy": "Passive Movement Speed",
  "Rút công phép": "Ability Power drained",
  "Rút công vật lý": "Attack Damage drained",
  "ST biến hình": "Transformation damage",
  "ST bùng nổ": "Burst damage",
  "ST bộc phá": "Burst damage",
  "ST chuẩn": "True damage",
  "ST chém": "Slash damage",
  "ST chạm": "Contact damage",
  "ST chấn động": "Shockwave damage",
  "ST chặt": "Chop damage",
  "ST cực đại": "Maximum damage",
  "ST duy trì": "Sustained damage",
  "ST dạng người": "Human form damage",
  "ST dấu ấn": "Mark damage",
  "ST gốc": "Base damage",
  "ST gốc 2 đợt đầu": "Base damage of the first 2 waves",
  "ST gốc chiêu": "Ability base damage",
  "ST gốc lần 3": "Third hit base damage",
  "ST gốc Đại bác": "Cannon base damage",
  "ST gốc Đại liên": "Machine gun base damage",
  "ST huyễn ảnh": "Phantom damage",
  "ST kéo dài": "Damage over time",
  "ST kích hoạt": "Activation damage",
  "ST kích nổ": "Detonation damage",
  "ST kết liễu": "Finishing damage",
  "ST liên tục": "Continuous damage",
  "ST lướt đi": "Dash damage",
  "ST lần 1": "First hit damage",
  "ST lần 2": "Second hit damage",
  "ST lần đầu": "First hit damage",
  "ST nhiều lần": "Multi-hit damage",
  "ST nảy": "Bounce damage",
  "ST nổ": "Explosion damage",
  "ST nổ dấu ấn": "Mark explosion damage",
  "ST phân tách": "Split damage",
  "ST phép": "Magic damage",
  "ST phép lưới sét": "Lightning net magic damage",
  "ST phản": "Reflected damage",
  "ST sấm sét": "Lightning damage",
  "ST thêm": "Bonus damage",
  "ST thập tự": "Cross damage",
  "ST tia laze": "Laser damage",
  "ST trảm diệt": "Slaying damage",
  "ST va chạm": "Collision damage",
  "ST va đập": "Impact damage",
  "ST vòng ngoài": "Outer ring damage",
  "ST vòng trong": "Inner ring damage",
  "ST vùng": "Area damage",
  "ST vẫy đuôi": "Tail swipe damage",
  "ST vật lý": "Physical damage",
  "ST xung quanh": "Surrounding damage",
  "ST đi qua": "Pass-through damage",
  "ST đoạn 2": "Second stage damage",
  "ST đánh thường": "Normal attack damage",
  "ST đáp đất": "Landing damage",
  "ST đâm": "Thrust damage",
  "ST đòn cường hóa": "Enhanced attack damage",
  "ST đạn": "Bullet damage",
  "ST đẩy lùi": "Knock back damage",
  "Sát thương chuẩn": "True damage",
  "Sát thương cường hóa": "Enhanced damage",
  "Sát thương cận chiến": "Melee damage",
  "Sát thương gốc": "Base damage",
  "Sát thương hất tung": "Knock up damage",
  "Sát thương khởi đầu": "Initial damage",
  "Sát thương liên tục": "Continuous damage",
  "Sát thương lần 1": "First hit damage",
  "Sát thương lần 2": "Second hit damage",
  "Sát thương mỗi giây": "Damage per second",
  "Sát thương tam giác": "Triangle damage",
  "Sát thương thêm": "Bonus damage",
  "Sát thương tối đa": "Maximum damage",
  "Sát thương vật lý": "Physical damage",
  "Sát thương đánh thường cường hóa": "Enhanced normal attack damage",
  "Sát thương đánh xa": "Ranged damage",
  "Sát thương đẩy lùi": "Knock back damage",
  "Sát thương đột kích": "Assault damage",
  "Số nỏ tiễn": "Number of bolts",
  "Thuộc tính chủ đạo": "Main attribute",
  "Thời gian bay": "Flight time",
  "Thời gian biến hóa": "Transformation duration",
  "Thời gian chờ": "Wait time",
  "Thời gian dự bị": "Charge time",
  "Thời gian dự trữ": "Charge time",
  "Thời gian hiệu lực": "Effect duration",
  "Thời gian khiêu khích": "Taunt duration",
  "Thời gian làm chậm": "Slow duration",
  "Thời gian nạp đạn": "Reload time",
  "Thời gian tăng tốc": "Speed boost duration",
  "Tăng ST": "Damage bonus",
  "Tăng ST địch chịu": "Bonus damage taken by enemies",
  "Tăng công phép": "Ability Power bonus",
  "Tăng công phép bản thân": "Own Ability Power bonus",
  "Tăng công vật lý": "Attack Damage bonus",
  "Tăng giáp": "Armor bonus",
  "Tăng giáp & giáp phép": "Armor & Magic Defense bonus",
  "Tăng giáp và giáp phép": "Armor and Magic Defense bonus",
  "Tăng giáp, giáp phép": "Armor, Magic Defense bonus",
  "Tăng máu tối đa": "Max HP bonus",
  "Tăng song giáp": "Armor and Magic Defense bonus",
  "Tăng sát thương": "Damage bonus",
  "Tăng tốc": "Speed boost",
  "Tăng tốc chạy": "Movement Speed bonus",
  "Tăng tốc phạm vi xa": "Speed boost at range",
  "Tăng tốc đánh": "Attack Speed bonus",
  "Tăng tỷ lệ chí mạng": "Critical Chance bonus",
  "Tăng đánh thường": "Normal attack bonus",
  "Tốc chạy": "Movement Speed",
  "Tốc chạy bản thân": "Own Movement Speed",
  "Tốc chạy thêm": "Bonus Movement Speed",
  "Tốc đánh": "Attack Speed",
  "Tốc độ hồi chiêu": "Cooldown Speed",
  "Tỉ lệ miễn thương": "Damage reduction rate",
  "Tỷ lệ chí mạng": "Critical Chance",
  "Tỷ lệ làm chậm": "Slow rate",
  "Tỷ lệ miễn thương": "Damage reduction rate",
  "Tỷ lệ sát thương": "Damage rate",
  "Tỷ lệ trả lại": "Refund rate",
  "Tỷ lệ tăng tốc": "Speed boost rate",
  "Xuyên giáp": "Armor Pierce",
  "Đánh thường cường hóa": "Enhanced normal attack",
  "Đợt thứ 4": "Fourth wave",
}

/** The cooldown and cost lines under a skill's name: the wording before the colon, then how the amount reads. */
const COST_LABELS: [pattern: RegExp, words: (amount: string) => WordPair][] = [
  [/^H\.chiêu:\s*(.+)$/, (amount) => [`H.chiêu: ${amount}`, `Cooldown: ${amount}`]],
  [/^N\.lượng:\s*(.+)$/, (amount) => [`N.lượng: ${amount}`, `Mana: ${amount}`]],
  [/^Nội năng cần:\s*(.+)$/, (amount) => [`Nội năng cần: ${amount}`, `Energy needed: ${amount}`]],
  [
    /^Hao máu:\s*(.+?)% máu hiện tại$/,
    (amount) => [`Hao máu: ${amount}% máu hiện tại`, `HP cost: ${amount}% of current HP`],
  ],
  [/^Tiêu hao đoản thương:\s*(.+)$/, (amount) => [`Tiêu hao đoản thương: ${amount}`, `Short spears used: ${amount}`]],
  [/^Máu dùng:\s*(.+)$/, (amount) => [`Máu dùng: ${amount}`, `HP used: ${amount}`]],
]

/** Form names are descriptions of how the skill is cast; names the project could not verify are left out. */
const FORM_NAMES: Record<string, string> = {
  Thường: "Normal",
  "Cường hóa": "Enhanced",
  "Quang minh": "Light",
  "Hắc ám": "Dark",
  "Phi hành": "Flying",
  "Lần 1": "First cast",
  "Lần 2": "Second cast",
  "Khởi đầu": "Initial",
  "Giai đoạn 1": "Stage 1",
  "Giai đoạn 2": "Stage 2",
  "Dạng người": "Human form",
  "Dạng hồ ly": "Fox form",
  // The two forms of Oswin.
  Người: "Human form",
  "Báo tuyết": "Snow leopard form",
  "Sóc nhỏ": "Little squirrel",
  "Cầm Đại liên": "Machine gun",
  "Cầm Đại bác": "Cannon",
  "Cận chiến": "Melee",
  "Đánh xa": "Ranged",
  "Lôi cầu trong người": "Lightning orb held",
  "Lôi cầu bên ngoài": "Lightning orb released",
  "Phong ấn": "Sealed",
  "Mở phong ấn": "Unsealed",
}

const STATE_NAMES: Record<string, string> = {
  "Cường hóa": "Enhanced",
  "Hải quái": "Sea monster",
  "Nhập hồn": "Possessing",
  "Thiên lôi": "Thunder",
  "Tung lần 2": "Second cast",
  "Tái kích hoạt": "Recast",
  "Đang lái sa thú": "Riding the sand beast",
  "Pháo giàn": "Rocket battery",
  "Đủ 5 cộng dồn": "At 5 stacks",
  "Nỏ tiễn cấp 3": "Level 3 bolts",
  "Thi triển lần 3": "Third cast",
  "Cận chiến": "Melee",
  "Gọi lôi cầu về": "Recalling the orb",
  "Lần 3": "Third cast",
  "Đang xuất hồn": "Spirit form",
  "25 tầng dịch bệnh": "25 plague stacks",
  "75 tầng dịch bệnh": "75 plague stacks",
  "145 tầng dịch bệnh": "145 plague stacks",
  "Bụi cỏ": "In brush",
  "Dưới sông": "In the river",
  "Đang hút": "Draining",
  "Trên đường": "On the lane",
  "Đánh xa": "Ranged",
  "Chiến vương bất tử": "Ultima",
}

/** Applies `translate` to the words of a label and keeps the formatting tags around them. */
function withinTags(value: string, translate: (text: string) => string | undefined) {
  const match = /^(\s*(?:<[^<>]+>\s*)*)([^<>]*?)(\s*(?:<\/[^<>]+>\s*)*)$/.exec(value)
  if (!match) return value
  const translated = translate(match[2].trim())
  return translated === undefined ? value : `${match[1]}${translated}${match[3]}`
}

/** The words of a label for a reader of another language, or nothing for a label the tables do not list. */
function translated(label: string, table: Record<string, string>, locale: string) {
  const english = isVietnameseLocale(locale) ? undefined : table[label]
  return english && localeText(locale)(label, english)
}

/** A row label of the level table, such as the base damage row. */
export function localizedRankLabel(label: string, locale: string) {
  return withinTags(label, (text) => translated(text, RANK_LABELS, locale))
}

/** The cooldown or cost line of a skill, such as an 8-second cooldown or a 50 Mana cost. */
export function localizedSkillCost(display: string, locale: string) {
  if (isVietnameseLocale(locale)) return display
  return withinTags(display, (text) => {
    for (const [pattern, words] of COST_LABELS) {
      const amount = pattern.exec(text)?.[1]
      if (amount) return wordsIn(locale, words(amount))
    }
    return undefined
  })
}

/**
 * A fact as the game lists it, a short label and a value after a colon, as its label written out and its value; null for
 * a fact without a label, which is shown as it is.
 */
export function labelledFact(display: string, locale: string) {
  const [, label, value] = /^([^:：]+)[:：]\s*(.+)$/s.exec(display.replace(/<[^>]*>/g, "").trim()) ?? []
  if (!label || !value) return null
  return {
    label: isVietnameseLocale(locale)
      ? label.replace(/^N\.\s?lượng$/i, "Năng lượng").replace(/^H\.\s?chiêu$/i, "Hồi chiêu")
      : label,
    value,
  }
}

/** The name of a skill's form, such as its enhanced form. */
export function localizedFormName(name: string, locale: string) {
  return translated(name.trim(), FORM_NAMES, locale) || name
}

/** The label of a state that only changes the skill's picture, such as its recast state. */
export function localizedStateName(name: string, locale: string) {
  return translated(name.trim(), STATE_NAMES, locale) || name
}
