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
import { ReferenceArt, ReferencePeek } from "./reference-art"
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

/**
 * An item with the games it was built in under it, of those that record items, as the head of the builds says; pointed
 * at, picture and count alike show the item's card from the Wiki, which says the share too.
 */
function Cell({ catalog, part, of, from }: { catalog: Catalog; part: PartCount; of: number; from?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const used = part.games.toLocaleString(languageTag)
  const all = of.toLocaleString(languageTag)
  const selection = partSelection(part.part)
  return (
    <ReferencePeek
      catalog={catalog}
      kind="items"
      selection={selection}
      extra={
        of < 2
          ? undefined
          : from
            ? text(`${used}/${all} ván chỉ lên tới món này`, `Built only this far in ${used} of ${all} games`)
            : text(`Mua ở ${used}/${all} ván`, `Bought in ${used} of ${all} games`)
      }
    >
      <span className="tn-usual-cell" data-from={from || undefined} data-rare={rare(part.games, of)} tabIndex={0}>
        <ReferenceArt catalog={catalog} kind="items" selection={selection} told />
        {of >= 2 && (
          <span className="tn-usual-count">
            <b>{used}</b> {text("ván", "games")}
          </span>
        )}
      </span>
    </ReferencePeek>
  )
}

/** An item with the lesser items some builds stopped at before it, an arrow leading from them into it. */
function Pair({ catalog, part, of }: { catalog: Catalog; part: UsualPart; of: number }) {
  return (
    <span className="tn-usual-pair">
      {part.from.map((lesser) => (
        <Cell key={lesser.part.id ?? lesser.part.name} catalog={catalog} part={lesser} of={of} from />
      ))}
      {part.from.length > 0 && <StreamIcon name="arrow" size={14} />}
      <Cell catalog={catalog} part={part} of={of} />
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

/** The share of the games an item of no group is built in, from which it is a main item. */
const MAIN = 0.5

/**
 * The main items, those built in half the games or more, in their usual order and numbered: the number is their place
 * among the main items, which is what these games agree on, not a place in any one build.
 */
function MainItems({ catalog, steps, of }: { catalog: Catalog; steps: UsualStep[]; of: number }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <Row name={text("Món chính", "Main items")}>
      {steps.map((step, index) => {
        const at = (index + 1).toLocaleString(languageTag)
        const [built, all] = [step.parts[0]!.games, of].map((count) => count.toLocaleString(languageTag))
        const games = text(`Có ở ${built}/${all} ván`, `In ${built} of ${all} games`)
        return (
          <li key={partKey(step.parts[0]!)} className="tn-usual-step">
            <Tip
              label={text(`Món chính thứ ${at}`, `Main item ${at}`)}
              line={text(
                `${games}. Món chính thường mua sớm hơn đứng trước.`,
                `${games}. Main items usually bought earlier come first.`,
              )}
            >
              <span className="tn-usual-at" tabIndex={0}>
                {at}
              </span>
            </Tip>
            <Pair catalog={catalog} part={step.parts[0]!} of={of} />
          </li>
        )
      })}
    </Row>
  )
}

/**
 * The items of no group built in fewer games, which one build takes and another does not: most built first, with no
 * number, since no order holds between them; past `limit` the least built wait behind a button.
 */
function OtherItems({
  catalog,
  steps,
  of,
  limit,
  name,
  title,
}: {
  catalog: Catalog
  steps: UsualStep[]
  of: number
  limit: number
  name: string
  title: string
}) {
  const { text } = useStreamLocale()
  const fold = useFold(
    [...steps].sort((x, y) => y.games - x.games || x.at - y.at),
    limit,
    name,
  )
  return (
    <Row
      name={title}
      more={<FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} món`, `Show ${fold.rest} more items`)} />}
    >
      {fold.rows.map((step) => (
        <li key={partKey(step.parts[0]!)}>
          <Pair catalog={catalog} part={step.parts[0]!} of={of} />
        </li>
      ))}
    </Row>
  )
}

/**
 * The items of a build by kind: the main items in the order they usually come, then the items each game chose for
 * itself, then boots, the jungle item and the support item each in a row of their own, then the protective items. An
 * item some builds stopped short of stands before the one it likely became, an arrow between them.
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
  // An item is main by the games it was finished in; those that only got as far as a lesser item of it do not count.
  const main = alone.filter((step) => build.of < 2 || step.parts[0]!.games >= build.of * MAIN)
  const others = alone.filter((step) => !main.includes(step))
  const groups = build.steps.filter((step) => step.group)
  const usual = others.filter((step) => !rare(step.games, build.of)).length
  const limit = foldRare ? Math.max(usual, 1) : Infinity
  return (
    <div className="tn-usual">
      {main.length > 0 && <MainItems catalog={catalog} steps={main} of={build.of} />}
      {others.length > 0 && (
        <OtherItems
          catalog={catalog}
          steps={others}
          of={build.of}
          limit={limit}
          name={name}
          title={main.length ? text("Tùy trận", "By the game") : text("Đã lên", "Built")}
        />
      )}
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
