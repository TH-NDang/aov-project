import { isVietnameseLocale, localeText, wordsIn, type WordPair } from "./locale-text.ts"
import {
  ALIKE,
  isMore,
  pickOf,
  roleIn,
  SLIGHT,
  type ItemNote,
  type ItemNotes,
  type ItemSuits,
  type MachineKit,
  type MachineNames,
  type MachinePick,
  type MachineSwap,
  type MachineTrial,
  type MadeBuild,
  type PickRole,
} from "./machine-build.ts"

/**
 * The words for why each item is in a machine build (ADR-103), as a player would say them to another: what the item does,
 * why this hero wants it, who buys it, what else would do. Percentages stay out of them; they are in the table of numbers.
 */

const listed = (words: readonly string[], locale: string | undefined) =>
  new Intl.ListFormat(locale ?? "vi-VN", { type: "conjunction" }).format(words)

/** What an item does, in the reader's language or else in English. */
export function whatItDoes(note: ItemNote | undefined, locale?: string) {
  if (!note) return null
  const { use } = note
  return (isVietnameseLocale(locale) ? null : (use[locale!] ?? use["en-US"])) ?? use["vi-VN"] ?? null
}

const ROLES: Record<PickRole, WordPair> = {
  BOOTS: ["Giày", "Boots"],
  JUNGLE: ["Món đi rừng", "Jungle item"],
  SUPPORT: ["Món trợ thủ", "Support item"],
  DAMAGE: ["Gây đau", "Damage"],
  TOUGHNESS: ["Sống lâu", "Staying alive"],
  BOTH: ["Đau và trâu", "Some of both"],
}
export const roleWords = (role: PickRole, locale?: string) => wordsIn(locale, ROLES[role])

/** Percent of damage from basic attacks that makes a hero one who attacks, and under which one who casts. */
const ATTACKER = 60
const CASTER = 30

/** How the hero fights and what the build goes for, before its items are told one by one. */
export function planText(hero: string, items: readonly string[], made: MadeBuild, notes: ItemNotes, locale?: string) {
  const text = localeText(locale)
  const { kit } = made
  const roles = items.map((id) => roleIn(made, id, notes))
  const count = (role: PickRole) => roles.filter((entry) => entry === role).length
  const [damage, both, toughness] = [count("DAMAGE"), count("BOTH"), count("TOUGHNESS")]
  const chosen = roles.filter((role) => role === "DAMAGE" || role === "BOTH" || role === "TOUGHNESS")

  const shape = () => {
    if (!both && !toughness)
      return kit.ranged
        ? text(
            "Build này dồn hết vào sát thương, nên hãy giữ khoảng cách với địch.",
            "All of the build goes into damage, so keep your distance.",
          )
        : text(
            "Build này dồn hết vào sát thương, nên vào nhanh rồi rút nhanh.",
            "All of the build goes into damage, so get in and out fast.",
          )
    if (!both && !damage)
      return text(
        "Build này dồn hết vào đỡ đòn, để đi trước che cho đồng đội.",
        "All of the build goes into toughness, to walk in front of the team.",
      )
    if (toughness > 1 && chosen[0] !== "TOUGHNESS" && chosen.at(-1) === "TOUGHNESS")
      return text(
        `Mua món gây đau trước để có sức đánh, rồi thêm ${toughness} món giúp sống lâu khi giao tranh.`,
        `Buy damage first, then ${toughness} tough items to last in a fight.`,
      )
    const parts = [
      damage && text(`${damage} món gây đau`, `${damage} for damage`),
      both && text(`${both} món vừa đau vừa trâu`, `${both} for some of both`),
      toughness && text(`${toughness} món giúp sống lâu`, `${toughness} to stay alive`),
    ].filter((part) => part !== 0)
    return text(`Build này gồm ${listed(parts, locale)}.`, `The items: ${listed(parts, locale)}.`)
  }

  return [
    kit.ranged
      ? text(`${hero} đánh xa.`, `${hero} fights from range.`)
      : text(`${hero} đánh gần.`, `${hero} fights up close.`),
    kit.basicShare >= ATTACKER
      ? text("Sát thương chủ yếu từ đòn thường.", "Most of the damage comes from basic attacks.")
      : kit.basicShare < CASTER
        ? text("Sát thương chủ yếu từ chiêu.", "Most of the damage comes from abilities.")
        : text("Sát thương đến từ cả chiêu lẫn đòn thường.", "Damage comes from abilities and basic attacks alike."),
    shape(),
  ].join(" ")
}

/** Percent of damage from basic attacks under which an item that helps abilities is told to suit the hero. */
const CASTS = 45
/** And from which the one attack after each ability is worth telling. */
const WEAVES = 12

/** Why an item that asks something of a kit suits this one, with a name for the reason so that none is told twice. */
function suitOf(
  suits: ItemSuits,
  hero: string,
  { basicShare, ranged, healthScales }: MachineKit,
): [string, WordPair] | null {
  switch (suits) {
    case "BASIC_ATTACKS":
      if (basicShare < CASTER) return null
      return [
        "attacks",
        basicShare >= ATTACKER
          ? [
              `${hero} gây đau chủ yếu bằng đòn thường nên hưởng trọn món này.`,
              `${hero} deals most damage with basic attacks, so all of this item counts.`,
            ]
          : [
              `${hero} đánh đòn thường xen giữa các chiêu nên món này luôn có ích.`,
              `${hero} attacks between abilities, so this item keeps working.`,
            ],
      ]
    case "ATTACK_AFTER_ABILITY":
      if (basicShare < WEAVES) return null
      return [
        "weaves",
        [
          `${hero} hay đánh một đòn thường sau mỗi chiêu, đúng lúc món này phát huy.`,
          `${hero} often attacks right after an ability, which is when this item works.`,
        ],
      ]
    case "ABILITIES":
      if (basicShare >= CASTS) return null
      return [
        "abilities",
        [
          `${hero} gây đau bằng chiêu là chính nên món này giúp đúng chỗ.`,
          `${hero} deals most damage with abilities, which is what this item helps.`,
        ],
      ]
    case "COOLDOWN":
      if (basicShare >= CASTS) return null
      return [
        "cooldown",
        [
          `${hero} sống nhờ chiêu, nên chiêu càng nhiều lượt càng tốt.`,
          `${hero} lives by abilities, so having them back sooner is worth a lot.`,
        ],
      ]
    case "CONTROL":
      return [
        "control",
        ranged
          ? [
              "Đứng sau mà dính một lần khống chế là dễ mất mạng.",
              "One stun can be the end for a hero who stands at the back.",
            ]
          : [`${hero} phải lao vào gần, rất dễ bị khống chế.`, `${hero} has to get close and is easy to lock down.`],
      ]
    case "PENETRATION":
      return [
        "armor",
        [
          "Cuối trận địch nào cũng nhiều giáp, không xuyên thì đánh không đau.",
          "Late in a match everyone has armor, and without penetration hits do little.",
        ],
      ]
    default:
      if (suits === "TOUGHNESS" && healthScales)
        return [
          "health",
          [
            `Chiêu của ${hero} đau thêm theo máu, nên thêm máu cũng là thêm sát thương.`,
            `${hero}'s abilities grow with health, so more health is more damage too.`,
          ],
        ]
      if (ranged)
        return suits === "DAMAGE_AND_TOUGHNESS"
          ? null
          : [
              "target",
              [
                `${hero} đứng sau nhưng hay bị nhắm tới, cần một món giữ mạng.`,
                `${hero} stands at the back but is a target, so one item to stay alive helps.`,
              ],
            ]
      return suits === "SURVIVAL"
        ? null
        : [
            "close",
            [
              `${hero} phải áp sát mới đánh được, nên cần sống lâu.`,
              `${hero} has to be close to hit, so staying alive matters.`,
            ],
          ]
  }
}

/** Why each item suits the hero, by identifier; a reason that holds for several is told at the first. */
export function suitTexts(hero: string, items: readonly string[], made: MadeBuild, notes: ItemNotes, locale?: string) {
  const told = new Set<string>()
  const texts = new Map<string, string>()
  for (const itemId of items) {
    const suits = pickOf(made, itemId) && notes.get(itemId)?.suits
    const reason = suits && suitOf(suits, hero, made.kit)
    if (!reason || told.has(reason[0])) continue
    told.add(reason[0])
    texts.set(itemId, wordsIn(locale, reason[1]))
  }
  return texts
}

/** Shares of a hero's own builds from which nearly all, many and some players take an item. */
const TAKEN = { nearlyAll: 0.75, many: 0.5, some: 0.25 }
/** Under this share the reader is told why the machine still took it. */
const QUESTIONED = 0.4
/** Ranks by the numbers that are worth naming. */
const NAMED_RANK = { podium: 3, last: 10 }

/**
 * Who buys the item, and for one few do, why it is in the build all the same. `order` is its place in the buying order,
 * from 1.
 */
export function habitText(pick: MachinePick, order: number, hero: string, names: MachineNames, locale?: string) {
  const text = localeText(locale)
  if (pick.fresh) {
    const rank = pick.rankAfter ?? Infinity
    return [
      text("Món mới nên chưa ai kịp mua.", "A new item nobody has had time to buy."),
      rank <= NAMED_RANK.podium
        ? text(
            `Máy thử trên số liệu thì đây là một trong ba món hợp nhất với ${hero}.`,
            `By the numbers it is one of the three best items for ${hero}.`,
          )
        : rank <= NAMED_RANK.last
          ? text(
              `Máy thử trên số liệu thì đây là một trong ${rank} món hợp nhất với ${hero}.`,
              `By the numbers it is one of the ${rank} best items for ${hero}.`,
            )
          : text(
              `Máy thử trên số liệu thì nó hợp với ${hero} hơn các món còn lại.`,
              `By the numbers it suits ${hero} better than what is left.`,
            ),
      text(
        `Xếp thứ ${order} vì các món cũ cùng kiểu, cùng giá thường được mua quanh lúc đó.`,
        `It is number ${order} because older items of its kind and price are usually bought about then.`,
      ),
    ].join(" ")
  }

  const { ownCount: count, ownTotal: total } = pick
  const share = total ? count / total : 0
  const taken = () => {
    if (!total) return text("Tướng này chưa có build nào để xem.", "This hero has no builds to look at yet.")
    if (!count)
      return text(`Người chơi ${hero} giỏi chưa mua món này.`, `Top ${hero} players have not bought it so far.`)
    const builds = text(
      `có trong ${count} trên ${total} build của người chơi giỏi`,
      `in ${count} of ${total} builds of top players`,
    )
    if (share >= TAKEN.nearlyAll) return text(`Gần như ai cũng mua: ${builds}.`, `Nearly everyone buys it: ${builds}.`)
    if (share >= TAKEN.many) return text(`Nhiều người mua: ${builds}.`, `Many buy it: ${builds}.`)
    if (share >= TAKEN.some) return text(`Một số người mua: ${builds}.`, `Some buy it: ${builds}.`)
    return text(`Ít người mua: ${builds}.`, `Few buy it: ${builds}.`)
  }
  if (share >= QUESTIONED) return taken()

  const like = pick.like.filter((use) => use.count / use.total >= QUESTIONED).map((use) => names.hero(use.heroId))
  const why =
    pick.rankBefore && pick.rankAfter
      ? text(
          `Bản này làm nó hợp với ${hero} hơn trước nên máy đưa vào.`,
          `This version made it suit ${hero} better, so the machine took it.`,
        )
      : like.length
        ? text(
            `Các tướng đánh giống ${hero} hay mua: ${like.join(", ")}.`,
            `Heroes who fight like ${hero} often buy it: ${like.join(", ")}.`,
          )
        : text("Máy chọn vì tính ra hợp với các món còn lại.", "The machine took it because it fits the other items.")
  return `${taken()} ${why}`
}

type Choice = "MANY" | "SOME" | "HARDER" | "TOUGHER" | "BETTER" | "EVEN" | "SPARE"

/** Why a reader would buy the item that came next instead, in the order the choices are told. */
const CHOICES: Record<Choice, WordPair> = {
  MANY: ["Nhiều người cũng chọn", "Many choose this too"],
  SOME: ["Một số người chọn", "Some choose this"],
  HARDER: ["Nếu muốn đánh đau hơn", "To hit harder"],
  TOUGHER: ["Nếu muốn trâu hơn", "To be tougher"],
  BETTER: ["Tính ra nhỉnh hơn, ít người mua hơn", "Slightly better by the numbers, but fewer buy it"],
  EVEN: ["Mạnh ngang nhau", "About as good"],
  SPARE: ["Món dự phòng", "A fallback"],
}

/** Percent of players from which an item without numbers, such as boots, is a choice of many; fewer than the lesser is not told. */
const CHOSEN = { many: 20, some: 5 }

function choiceOf({ damage, toughness, share }: MachinePick["next"][number]): Choice | null {
  if (damage === null || toughness === null)
    return (share ?? 0) >= CHOSEN.many ? "MANY" : (share ?? 0) >= CHOSEN.some ? "SOME" : null
  const [least, most] = [Math.min(damage, toughness), Math.max(damage, toughness)]
  if (isMore(most) && least >= -SLIGHT) return "BETTER"
  if (!isMore(most) && least >= -ALIKE) return "EVEN"
  return isMore(damage) ? "HARDER" : isMore(toughness) ? "TOUGHER" : "SPARE"
}

/** The items a reader may buy instead, under what each is for. */
export function choicesFor(pick: MachinePick, held: readonly string[], locale?: string) {
  const open = pick.next.filter((next) => !held.includes(next.itemId))
  return (Object.keys(CHOICES) as Choice[]).flatMap((choice) => {
    const items = open.filter((next) => choiceOf(next) === choice).map((next) => next.itemId)
    return items.length ? [{ choice, words: wordsIn(locale, CHOICES[choice]), items }] : []
  })
}

/** Percent from which a difference is a big one. */
const MUCH = 15

/** How a fight changes once one item takes the place of another, in words: numbers this rough are not worth reading. */
export function effectText(damage: number, toughness: number, locale?: string) {
  const text = localeText(locale)
  const hit = isMore(damage)
    ? damage >= MUCH
      ? text("đau hơn nhiều", "much more damage")
      : text("đau hơn", "more damage")
    : isMore(-damage)
      ? damage <= -MUCH
        ? text("kém đau hẳn", "much less damage")
        : text("kém đau hơn", "less damage")
      : null
  const stand = isMore(toughness)
    ? toughness >= MUCH
      ? text("trâu hơn nhiều", "much tougher")
      : text("trâu hơn", "tougher")
    : isMore(-toughness)
      ? toughness <= -MUCH
        ? text("kém trâu hẳn", "much less tough")
        : text("kém trâu hơn", "less tough")
      : null
  if (!hit && !stand) return text("mạnh ngang món cũ", "about as good as before")
  if (!stand) return text(`${hit}, độ trâu như cũ`, `${hit}, just as tough`)
  if (!hit) return text(`${stand}, vẫn đau như cũ`, `${stand}, with the same damage`)
  if (damage > 0 === toughness > 0) return text(`${hit} và ${stand}`, `${hit} and ${stand}`)
  const [gain, loss] = damage > 0 ? [hit, stand] : [stand, hit]
  return text(`${gain}, bù lại ${loss}`, `${gain}, but ${loss}`)
}

/** What an item to try does and what it changes. */
export function trialText(trial: MachineTrial, names: MachineNames, notes: ItemNotes, locale?: string) {
  const effect = effectText(trial.damage, trial.toughness, locale)
  const replaced = names.item(trial.replaces)
  const change = localeText(locale)(`Thay cho ${replaced} thì ${effect}.`, `In place of ${replaced}: ${effect}.`)
  return [whatItDoes(notes.get(trial.itemId), locale), change].filter(Boolean).join(" ")
}

/** A new item that did not make the build and the one it would take the place of, in a few words beside its picture. */
export const insteadText = (trial: MachineTrial, names: MachineNames, locale?: string) =>
  localeText(locale)(
    `${names.item(trial.itemId)}, thay ${names.item(trial.replaces)}`,
    `${names.item(trial.itemId)} in place of ${names.item(trial.replaces)}`,
  )

/** Why the item taken out does little against such a team, or the one put in does more. */
function swapReason({ against, out, in: into }: MachineSwap, name: string, notes: ItemNotes, locale?: string) {
  const text = localeText(locale)
  const guards = notes.get(out)?.guards
  if (against === "PHYSICAL_DAMAGE" && guards === "MAGICAL")
    return text(
      `${name} chỉ đỡ sát thương phép nên ít tác dụng.`,
      `${name} only guards against magic damage, so it does little here.`,
    )
  if (against === "MAGICAL_DAMAGE" && guards === "PHYSICAL")
    return text(
      `${name} chỉ đỡ sát thương vật lý nên ít tác dụng.`,
      `${name} only guards against physical damage, so it does little here.`,
    )
  if (against === "TRUE_DAMAGE" && guards)
    return text(
      "Sát thương chuẩn đi xuyên qua giáp, giáp dày không đỡ được.",
      "True damage goes through armor, however thick.",
    )
  if (against === "TANKS" && notes.get(into)?.suits === "PENETRATION")
    return text("Cần xuyên giáp thì mới đánh tướng trâu đau.", "Tanks only feel hits that go through armor.")
  return null
}

export function swapText(swap: MachineSwap, names: MachineNames, notes: ItemNotes, locale?: string) {
  const effect = effectText(swap.damage, swap.toughness, locale)
  const [out, into] = [names.item(swap.out), names.item(swap.in)]
  const change = localeText(locale)(`Thay ${out} bằng ${into}: ${effect}.`, `${into} for ${out}: ${effect}.`)
  return [change, swapReason(swap, out, notes, locale)].filter(Boolean).join(" ")
}

/** "+5%", "−3%" or "0%", for the table of numbers. */
export const shiftText = (percent: number) => `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent)}%`
