import type { ReactNode } from "react"
import type { Catalog } from "@aov/community-contracts"
import { FoldButton } from "../../../components/fold-button"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { PartCount } from "../../../lib/hero-page-model"
import { partSelection } from "../../../lib/player-kit"
import { useFold, type Fold } from "../../../lib/use-fold"
import type { UsualBuild, UsualPart, UsualStep } from "../../../lib/usual-build"
import { ReferenceArt } from "./reference-art"
import "./usual-items.css"

/** Below this share of the games, from four games on, a part is drawn faint: it is not what is usually built. */
const RARE = 0.2

type Say = (vi: string, en: string) => string

/** The name of a shop group a hero holds one item of, as its row calls it. */
function groupName(group: string | null, text: Say) {
  if (group === "toc-chay") return text("Giày", "Boots")
  if (group === "di-rung") return text("Đi rừng", "Jungle")
  if (group === "phu-tro") return text("Hỗ trợ", "Support")
  return group ?? ""
}

const rare = (games: number, of: number) => (of >= 4 && games / of < RARE) || undefined

/** What every tip of the board reads its numbers against: the games counted, whose they are, the numbered items shown. */
type Reading = { of: number; whose: string; shown: UsualStep[] }

/**
 * In how many of the games that record items a part was built, read out in its tip: the item, the share of the games
 * as a bar, where an item of a group usually comes among the numbered ones, what a sold item gave way to, what a lesser
 * item becomes, and what the games are.
 */
function Count({
  part,
  reading: { of, whose, shown },
  into,
  grouped = false,
}: {
  part: UsualPart | PartCount
  reading: Reading
  /** The item a lesser one becomes. */
  into?: string
  /** Whether the part is of a group a hero holds one item of, which the numbered items do not place. */
  grouped?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  if (of < 2) return null
  const number = (value: number) => value.toLocaleString(languageTag)
  const used = number(part.games)
  const all = number(of)
  const facts: string[] = []
  if (into) facts.push(text(`Món này chỉ ghép được thành ${into}`, `It goes into ${into} alone`))
  if ("from" in part) {
    if (part.component)
      facts.push(
        text("Món ghép, chưa nâng lên món nào ở các ván này", "A component, built into nothing in these games"),
      )
    if (grouped && part.at != null && shown.length > 0) {
      const before = shown.filter((step) => step.at <= part.at!).length
      facts.push(
        before === 0
          ? text("Thường mua trước món số 1", "Usually bought before item 1")
          : text(`Thường mua sau món số ${number(before)}`, `Usually bought after item ${number(before)}`),
      )
    }
    if (part.sold > 0) {
      const sold = number(part.sold)
      const swap = part.soldFor[0]
      facts.push(
        !swap
          ? text(`Mua rồi bán đi ở ${sold} ván`, `Bought, then sold, in ${sold} games`)
          : swap.games >= part.sold
            ? text(`Bán đi ở ${sold} ván, đổi sang ${swap.part.name}`, `Sold in ${sold} games for ${swap.part.name}`)
            : text(
                `Bán đi ở ${sold} ván, thường đổi sang ${swap.part.name}`,
                `Sold in ${sold} games, mostly for ${swap.part.name}`,
              ),
      )
    }
  }
  if (rare(part.games, of)) facts.push(text("Ít gặp: dưới 1/5 số ván, nên in mờ", "Rare: under a fifth of the games"))
  return (
    <Tip
      label={part.part.name}
      line={
        into
          ? text(`${used}/${all} ván chỉ lên tới món này`, `Built only this far in ${used} of ${all} games`)
          : text(`Mua ở ${used}/${all} ván`, `Bought in ${used} of ${all} games`)
      }
      share={part.games / of}
      facts={facts}
      note={text(
        `Tính trên ${all} ván ${whose} có ghi trang bị`,
        `Counted over ${all} games of ${whose} that record items`,
      )}
    >
      <span className="tn-usual-count" tabIndex={0}>
        <b>{used}</b>/{all}
      </span>
    </Tip>
  )
}

function Cell({
  catalog,
  part,
  reading,
  into,
  grouped,
}: {
  catalog: Catalog
  part: UsualPart | PartCount
  reading: Reading
  into?: string
  grouped?: boolean
}) {
  return (
    <span className="tn-usual-cell" data-from={into ? true : undefined} data-rare={rare(part.games, reading.of)}>
      <ReferenceArt catalog={catalog} kind="items" selection={partSelection(part.part)} />
      <Count part={part} reading={reading} into={into} grouped={grouped} />
    </span>
  )
}

/** An item with the lesser items some builds stopped at before it, an arrow leading from them into it. */
function Pair({
  catalog,
  part,
  reading,
  grouped = false,
}: {
  catalog: Catalog
  part: UsualPart
  reading: Reading
  grouped?: boolean
}) {
  return (
    <span className="tn-usual-pair">
      {part.from.map((lesser) => (
        <Cell
          key={lesser.part.id ?? lesser.part.name}
          catalog={catalog}
          part={lesser}
          reading={reading}
          into={part.part.name}
        />
      ))}
      {part.from.length > 0 && <StreamIcon name="arrow" size={14} />}
      <Cell catalog={catalog} part={part} reading={reading} grouped={grouped} />
    </span>
  )
}

/** A row of the board: its name beside it, then its items. */
function Row({ name, children, more }: { name: string; children: ReactNode; more?: ReactNode }) {
  return (
    <div className="tn-usual-row">
      <p>{name}</p>
      <div>
        <ol>{children}</ol>
        {more}
      </div>
    </div>
  )
}

const partKey = ({ part }: PartCount) => part.id ?? part.name

/** The items of no group in their usual order, numbered; the least built may wait behind a button. */
function InOrder({
  catalog,
  steps,
  reading,
  fold,
}: {
  catalog: Catalog
  steps: UsualStep[]
  reading: Reading
  fold: Fold
}) {
  const { text, languageTag } = useStreamLocale()
  return (
    <Row
      name={text("Theo thứ tự lên", "In buying order")}
      more={<FoldButton fold={fold} more={text(`Xem cả ${steps.length} món`, `Show all ${steps.length} items`)} />}
    >
      {reading.shown.map((step, index) => {
        const at = (index + 1).toLocaleString(languageTag)
        return (
          <li key={partKey(step.parts[0]!)} className="tn-usual-step">
            <Tip
              label={text(`Món số ${at} trong thứ tự mua`, `Item ${at} in buying order`)}
              line={text("Món thường mua sớm hơn đứng trước", "Items usually bought earlier come first")}
            >
              <span className="tn-usual-at" tabIndex={0}>
                {at}
              </span>
            </Tip>
            <Pair catalog={catalog} part={step.parts[0]!} reading={reading} />
          </li>
        )
      })}
    </Row>
  )
}

/**
 * The items of a build by kind: those of no group in the order they usually come, then boots, the jungle item and the
 * support item each in a row of their own, then the protective items. An item some builds stopped short of stands
 * before the one it becomes, an arrow between them.
 */
export function UsualItems({
  build,
  catalog,
  whose,
  foldRare = false,
  name,
}: {
  build: UsualBuild
  catalog: Catalog
  /** Whose games are counted, as the tips name them: a hero, or a player on a hero. */
  whose: string
  /** Whether the items of the order built in few of the games wait behind a button. */
  foldRare?: boolean
  /** The name the page remembers the unfolded order by. */
  name: string
}) {
  const { text } = useStreamLocale()
  const alone = build.steps.filter((step) => !step.group)
  const groups = build.steps.filter((step) => step.group)
  const usual = alone.filter((step) => !rare(step.games, build.of)).length
  const fold = useFold(
    [...alone].sort((x, y) => y.games - x.games),
    foldRare ? Math.max(usual, 1) : Infinity,
    name,
  )
  const kept = new Set(fold.rows)
  const reading: Reading = { of: build.of, whose, shown: alone.filter((step) => kept.has(step)) }
  return (
    <div className="tn-usual">
      {alone.length > 0 && <InOrder catalog={catalog} steps={alone} reading={reading} fold={fold} />}
      {groups.map((step) => (
        <Row key={step.group} name={groupName(step.group, text)}>
          {step.parts.map((part) => (
            <li key={partKey(part)}>
              <Pair catalog={catalog} part={part} reading={reading} grouped />
            </li>
          ))}
        </Row>
      ))}
      {build.protective.length > 0 && (
        <Row name={text("Bảo hộ", "Protective")}>
          {build.protective.map((part) => (
            <li key={partKey(part)}>
              <Pair catalog={catalog} part={part} reading={reading} />
            </li>
          ))}
        </Row>
      )}
    </div>
  )
}
