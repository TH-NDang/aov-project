import { Fragment, useRef, useState, type ReactElement, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import type { Reference } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { formatArcanaTotal } from "@aov/ui/lib/arcana-totals"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { WIKI_URL } from "../../../components/stream-shell"
import { wikiCatalogQuery, wikiSlugsQuery } from "../../../lib/reference-api"
import type { CatalogKind } from "../../../lib/tournament-model"
import { describeEntry, wikiEntryUrl, wikiKind, type EntryStat } from "../../../lib/wiki-links"
import { CardArrow } from "../../../components/card-arrow"
import "./entry-peek.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const KIND_NAMES: Record<CatalogKind, readonly [string, string]> = {
  heroes: ["Tướng", "Hero"],
  items: ["Trang bị", "Item"],
  enchantments: ["Phù hiệu", "Enchantment"],
  spells: ["Phụ trợ", "Spell"],
  arcana: ["Ngọc", "Arcana"],
}

/** A stone's colour, which names it in the game, as in "Red arcana". */
const STONE_NAMES: Record<string, readonly [string, string]> = {
  RED: ["Ngọc đỏ", "Red arcana"],
  PURPLE: ["Ngọc tím", "Purple arcana"],
  GREEN: ["Ngọc xanh", "Green arcana"],
}

/**
 * What the entry is, with its colour and its tier where it has them, each on a plate, the tier written as the build
 * path writes it: "Item" "Tier 3", "Red arcana" "Tier 3".
 */
function kindLine(kind: CatalogKind, reference: Reference, text: (vi: string, en: string) => string) {
  const kindName = (kind === "arcana" && reference.color && STONE_NAMES[reference.color]) || KIND_NAMES[kind]
  const tiered = kind === "items" || kind === "enchantments" || kind === "arcana"
  const tier = tiered && reference.tier ? reference.tier : null
  return [
    { key: "kind", value: text(...kindName) },
    tier && { key: "tier", value: text(`Cấp ${tier}`, `Tier ${tier}`) },
  ]
}

const WIKI_MARK = new URL("images/mole-logo-v4.png", `${WIKI_URL.replace(/\/$/, "")}/`).href

/**
 * What the card says of an entry: its picture, kind and name, how long it waits between uses, what the place it opens
 * from adds, the stats it gives, what the Wiki writes of it, and the way to its page there.
 */
function EntryCard({ kind, reference, extra }: { kind: CatalogKind; reference: Reference; extra?: ReactNode }) {
  const { text, languageTag } = useStreamLocale()
  const wiki = useQuery(wikiCatalogQuery(languageTag))
  const slugs = useQuery(wikiSlugsQuery)
  const entity = wiki.data?.find((entry) => entry.kind === wikiKind(kind) && entry.id === reference.id)
  const translation = entity && referenceTranslation(entity, languageTag)
  const name = translation?.name || reference.name
  const described = describeEntry(translation?.description)
  // An arcana's description only repeats what it gives, which the catalogue holds as figures.
  const arcanaStats: EntryStat[] | null =
    kind === "arcana" && reference.stats?.length
      ? reference.stats.map(({ key, value, unit }) => {
          const known = itemStatDefinitionByCode(key)
          return {
            amount: formatArcanaTotal({ key, value, unit: unit ?? null }),
            name: known ? text(known.vi, known.en) : key.replace(/[-_]/g, " "),
          }
        })
      : null
  const stats = arcanaStats ?? described.stats
  const { cooldown } = described
  const paragraphs = arcanaStats ? [] : described.text
  return (
    <div className="tn-entry" data-kind={kind}>
      <div className="tn-entry-head">
        <span className="tn-entry-art">
          <StreamImage src={reference.iconUrl} name={name} />
        </span>
        <span className="tn-entry-words">
          <MetaFacts look="chips" facts={kindLine(kind, reference, text)} />
          <b>{name}</b>
          {cooldown && (
            <span className="tn-entry-wait-time">
              <StreamIcon name="timer" size={13} />
              <span className="sr-only">{text("Hồi chiêu: ", "Cooldown: ")}</span>
              {cooldown}
            </span>
          )}
        </span>
      </div>
      {extra && <p className="tn-entry-extra">{extra}</p>}
      {stats.length > 0 && (
        <ul className="tn-entry-stats" aria-label={text("Chỉ số", "Stats")}>
          {stats.map(({ amount, name: stat }, index) => (
            <li key={index}>
              <b>{amount}</b>
              <span>{stat}</span>
            </li>
          ))}
        </ul>
      )}
      {paragraphs.length > 0 ? (
        // The whole description scrolls inside the card, and the page stays where it is.
        <div className="tn-entry-text" tabIndex={0} aria-label={text(`Mô tả ${name}`, `About ${name}`)}>
          {paragraphs.map((lines, index) => (
            <p key={index}>
              {lines.map(({ label, body }, at) => (
                <Fragment key={at}>
                  {at > 0 && <br />}
                  {label && <b>{label}: </b>}
                  {body}
                </Fragment>
              ))}
            </p>
          ))}
        </div>
      ) : (
        !arcanaStats && wiki.isPending && <i className="tn-entry-wait" aria-hidden="true" />
      )}
      <a
        className="tn-entry-wiki"
        href={wikiEntryUrl(WIKI_URL, kind, reference, languageTag, slugs.data)}
        target="_blank"
        rel="noopener"
      >
        <img src={WIKI_MARK} alt="" width={20} height={20} />
        {text("Xem trên Wiki", "Open on the Wiki")}
        <StreamIcon name="external" size={14} />
      </a>
    </div>
  )
}

/**
 * A hero, an item, an enchantment, an arcana or a spell that shows its card when pointed at, with the way to its page on the
 * Wiki. The card opens over the picture with its point towards it, and the picture is ringed while the card stands, so
 * a row of pictures says which one it tells of. Pressing the picture never leaves the page: a finger, which cannot
 * point, opens the card with a tap, unless the picture lies on a button or a link of its own, which keeps the tap.
 * `extra` is what the place adds about the entry, such as in how many games it was used, under the entry's name.
 */
export function EntryPeek({
  kind,
  reference,
  extra,
  children,
}: {
  kind: CatalogKind
  reference: Reference
  extra?: ReactNode
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const finger = useRef(false)
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={320} closeDelay={140}>
      <HoverCardTrigger
        asChild
        className="tn-entry-anchor"
        onPointerDown={(event) => {
          finger.current = event.pointerType !== "mouse"
        }}
        onClick={(event) => {
          if (!finger.current || open || event.currentTarget.parentElement?.closest("a, button")) return
          setOpen(true)
        }}
      >
        {children}
      </HoverCardTrigger>
      {/* The card is drawn elsewhere on the page but belongs to what holds the picture: a press on it is no press on
          the row or the seat around the picture. */}
      <HoverCardContent
        side="top"
        align="center"
        sideOffset={10}
        collisionPadding={12}
        className="tn-entry-popup"
        onClick={(event) => event.stopPropagation()}
      >
        <CardArrow />
        <EntryCard kind={kind} reference={reference} extra={extra} />
      </HoverCardContent>
    </HoverCard>
  )
}
