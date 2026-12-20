import type { ReactNode } from "react"
import type { Catalog } from "@aov/community-contracts"
import { FoldButton } from "../../../components/fold-button"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { PartCount } from "../../../lib/hero-page-model"
import { partSelection } from "../../../lib/player-kit"
import { useFold } from "../../../lib/use-fold"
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

/** In how many of the games that record items a part was built, said in full in its tip. */
function Games({ games, of, into, sold = 0 }: { games: number; of: number; into?: string; sold?: number }) {
  const { text, languageTag } = useStreamLocale()
  if (of < 2) return null
  const used = games.toLocaleString(languageTag)
  const all = of.toLocaleString(languageTag)
  return (
    <Tip
      label={
        into
          ? text(`Dừng ở món này ở ${used}/${all} ván`, `Stopped at this item in ${used} of ${all} games`)
          : text(`Lên ở ${used}/${all} ván có ghi`, `Built in ${used} of ${all} recorded games`)
      }
      line={
        into
          ? text(`Lên tiếp thành ${into}`, `Builds into ${into}`)
          : sold > 0
            ? text(
                `Bán lại ở ${sold.toLocaleString(languageTag)} ván`,
                `Sold later in ${sold.toLocaleString(languageTag)} games`,
              )
            : undefined
      }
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
  of,
  into,
  sold,
}: {
  catalog: Catalog
  part: PartCount
  of: number
  into?: string
  sold?: number
}) {
  return (
    <span className="tn-usual-cell" data-from={into ? true : undefined} data-rare={rare(part.games, of)}>
      <ReferenceArt catalog={catalog} kind="items" selection={partSelection(part.part)} />
      <Games games={part.games} of={of} into={into} sold={sold} />
    </span>
  )
}

/** An item with the lesser items some builds stopped at before it, an arrow leading from them into it. */
function Pair({ catalog, part, of }: { catalog: Catalog; part: UsualPart; of: number }) {
  return (
    <span className="tn-usual-pair">
      {part.from.map((lesser) => (
        <Cell key={lesser.part.id ?? lesser.part.name} catalog={catalog} part={lesser} of={of} into={part.part.name} />
      ))}
      {part.from.length > 0 && <StreamIcon name="arrow" size={14} />}
      <Cell catalog={catalog} part={part} of={of} sold={part.sold} />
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

/** The items of no group in their usual order, numbered; past `limit` the least built wait behind a button. */
function InOrder({
  catalog,
  steps,
  of,
  limit,
  name,
}: {
  catalog: Catalog
  steps: UsualStep[]
  of: number
  limit: number
  name: string
}) {
  const { text, languageTag } = useStreamLocale()
  const fold = useFold(
    [...steps].sort((x, y) => y.games - x.games),
    limit,
    name,
  )
  const shown = new Set(fold.rows)
  return (
    <Row
      name={text("Theo thứ tự lên", "In buying order")}
      more={<FoldButton fold={fold} more={text(`Xem cả ${steps.length} món`, `Show all ${steps.length} items`)} />}
    >
      {steps
        .filter((step) => shown.has(step))
        .map((step, index) => (
          <li key={partKey(step.parts[0]!)} className="tn-usual-step">
            <span className="tn-usual-at">{(index + 1).toLocaleString(languageTag)}</span>
            <Pair catalog={catalog} part={step.parts[0]!} of={of} />
          </li>
        ))}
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
  foldRare = false,
  name,
}: {
  build: UsualBuild
  catalog: Catalog
  /** Whether the items of the order built in few of the games wait behind a button. */
  foldRare?: boolean
  /** The name the page remembers the unfolded order by. */
  name: string
}) {
  const { text } = useStreamLocale()
  const alone = build.steps.filter((step) => !step.group)
  const groups = build.steps.filter((step) => step.group)
  const usual = alone.filter((step) => !rare(step.games, build.of)).length
  const limit = foldRare ? Math.max(usual, 1) : Infinity
  return (
    <div className="tn-usual">
      {alone.length > 0 && <InOrder catalog={catalog} steps={alone} of={build.of} limit={limit} name={name} />}
      {groups.map((step) => (
        <Row key={step.group} name={groupName(step.group, text)}>
          {step.parts.map((part) => (
            <li key={partKey(part)}>
              <Pair catalog={catalog} part={part} of={build.of} />
            </li>
          ))}
        </Row>
      ))}
      {build.protective.length > 0 && (
        <Row name={text("Bảo hộ", "Protective")}>
          {build.protective.map((part) => (
            <li key={partKey(part)}>
              <Pair catalog={catalog} part={part} of={build.of} />
            </li>
          ))}
        </Row>
      )}
    </div>
  )
}
