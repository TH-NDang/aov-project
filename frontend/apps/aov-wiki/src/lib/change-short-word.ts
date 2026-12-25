import { localeText } from "@aov/ui/lib/locale-text"

/**
 * The short tag a change carries on a card, in the reader's language, so one page never mixes two: the glossary's
 * Vietnamese words (THUAT-NGU-VIET-ANH.md), the words players use in English (Buff, Nerf, Tweak…). A tag is the kind's
 * own name where that is short enough, so a list headed by a kind holds cards tagged with the same word; only a buff
 * and a nerf, whose Vietnamese names run to three words, and an adjustment in English take a shorter word. A kind the
 * Wiki does not know reads as an update, as its full name does (`changeKindLabel`).
 */
const TAGS: Record<string, readonly [vietnamese: string, english: string]> = {
  release: ["Ra mắt", "New hero"],
  "new-form": ["Dạng mới", "New form"],
  new: ["Mới", "New"],
  rework: ["Làm lại", "Rework"],
  up: ["Tăng", "Buff"],
  down: ["Giảm", "Nerf"],
  adjust: ["Điều chỉnh", "Tweak"],
  balance: ["Cân bằng", "Balance"],
  fix: ["Sửa lỗi", "Fix"],
  removed: ["Đã gỡ", "Removed"],
  updated: ["Cập nhật", "Updated"],
}
const TAG_OF: Record<string, string> = {
  RELEASE: "release",
  NEW_FORM: "new-form",
  ADDED: "new",
  REWORK: "rework",
  BUFF: "up",
  NERF: "down",
  ADJUSTMENT: "adjust",
  BALANCE: "balance",
  FIX: "fix",
  BUG_FIX: "fix",
  REMOVED: "removed",
}

/** Which tag a change carries, the same in every language, so changes are counted by it whatever the reader reads. */
export function changeTagOf(kind: string) {
  return TAG_OF[kind] ?? "updated"
}

export function changeShortWord(kind: string, locale: string) {
  return localeText(locale)(...TAGS[changeTagOf(kind)]!)
}

/**
 * What a kind of change means, in one line a reader new to the game understands: shown with the kind's full name when
 * a tag is pointed at or pressed.
 */
const MEANINGS: Record<string, readonly [vietnamese: string, english: string]> = {
  RELEASE: ["Tướng ra mắt ở bản này.", "A hero released in this version."],
  NEW_FORM: ["Dạng mới của tướng, ra mắt ở bản này.", "A hero's new form, released in this version."],
  ADDED: ["Lần đầu có trong game ở bản này.", "In the game for the first time in this version."],
  REWORK: ["Kỹ năng hoặc cách chơi được làm lại phần lớn.", "Its skills or the way it plays were largely remade."],
  BUFF: ["Mạnh hơn bản trước.", "Stronger than in the version before."],
  NERF: ["Yếu hơn bản trước.", "Weaker than in the version before."],
  ADJUSTMENT: ["Có thay đổi, không hẳn mạnh hơn hay yếu hơn.", "Changed, neither clearly stronger nor weaker."],
  BALANCE: ["Chỗ mạnh lên, chỗ yếu đi.", "Stronger in some ways, weaker in others."],
  FIX: ["Sửa chỗ chạy sai so với mô tả.", "Works as described again."],
  BUG_FIX: ["Sửa chỗ chạy sai so với mô tả.", "Works as described again."],
  REMOVED: ["Không còn trong game từ bản này.", "No longer in the game from this version."],
  UPDATED: ["Có thay đổi ở bản này.", "Changed in this version."],
}

export function changeKindMeaning(kind: string, locale: string) {
  return localeText(locale)(...(MEANINGS[kind] ?? MEANINGS.UPDATED!))
}

/**
 * Counts of change kinds by the tag they carry, so kinds that share a tag (a fix and a bug fix) are counted once. Each
 * tag keeps the first kind that has it and names every kind it holds; the list follows `rank`.
 */
export function countTags(kinds: ReadonlyMap<string, number>, rank: (kind: string) => number) {
  const tags = new Map<string, { kind: string; count: number; kinds: string[] }>()
  for (const [kind, count] of [...kinds].sort(([a], [b]) => rank(a) - rank(b))) {
    const tag = changeTagOf(kind)
    const counted = tags.get(tag) ?? { kind, count: 0, kinds: [] }
    tags.set(tag, { ...counted, count: counted.count + count, kinds: [...counted.kinds, kind] })
  }
  return [...tags.values()]
}
