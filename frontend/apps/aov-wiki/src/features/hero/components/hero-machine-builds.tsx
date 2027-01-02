import { useMemo } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { MachineBuildOverview } from "@aov/ui/components/machine-build-overview"
import { MachineBuildReasons } from "@aov/ui/components/machine-build-reasons"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import {
  builtVersion,
  damageWords,
  notesByItem,
  placeWords,
  type ItemNote,
  type ItemNotes,
  type MachineNames,
} from "@aov/ui/lib/machine-build"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, writeBuildSlots } from "../../../lib/build-address"
import { machineBuildsQuery, type PublicMachineBuild } from "../../../lib/hero-api"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
import { Piece, usePieceFacts, type PieceFacts } from "./usual-piece"
import "./hero-machine-builds.css"

/**
 * Builds the machine made for a version too new to have real ones (ADR-103): what to buy, in which order, and why. An
 * editor let each of them through. The section goes once the market has real builds of the hero at that version.
 */
export function HeroMachineBuilds({ heroCode }: { heroCode: string }) {
  const scope = useWikiContext()
  const { locale } = scope
  const text = useWikiText()
  const { data } = useQuery(machineBuildsQuery(heroCode, scope))
  if (!data?.run || !data.builds.length) return null
  const version = builtVersion(data.run.patchCode, locale)
  return (
    <section className="wiki-machine" aria-labelledby="wiki-hero-machine-builds">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-machine-builds" tabIndex={-1}>
          {text("Build máy tạo", "Machine build")}
        </h2>
      </header>
      <p className="wiki-machine-origin">
        {text(
          `Máy tính thử cho bản ${version}, vì bản này chưa có build của người chơi hàng đầu.`,
          `Worked out by a program for version ${version}, which has no builds of top players yet.`,
        )}
      </p>
      <MachinePanels heroCode={heroCode} heroId={data.heroId} builds={data.builds} items={data.items} />
    </section>
  )
}

function MachinePanels({
  heroCode,
  heroId,
  builds,
  items,
}: {
  heroCode: string
  heroId: string
  builds: readonly PublicMachineBuild[]
  items: readonly ItemNote[]
}) {
  const { locale } = useWikiContext()
  const facts = usePieceFacts()
  const notes = useMemo(() => notesByItem(items), [items])
  const nameOf = (key: string) => {
    const entity = facts.entities.get(key)
    return (entity && referenceTranslation(entity, locale)?.name) ?? ""
  }
  const names: MachineNames = { item: (id) => nameOf(`item:${id}`), hero: (id) => nameOf(`hero:${id}`) }
  // The reasons are sentences made of names, so they wait for them.
  if (!facts.entities.size) return null
  return (
    <div className="wiki-machine-ways" data-split={builds.length > 1 || undefined}>
      {builds.map((build) => (
        <MachinePanel
          key={`${build.damageKind}-${build.place}`}
          heroCode={heroCode}
          hero={names.hero(heroId)}
          build={build}
          notes={notes}
          names={names}
          facts={facts}
        />
      ))}
    </div>
  )
}

function MachinePanel({
  heroCode,
  hero,
  build: { damageKind, place, items, made },
  notes,
  names,
  facts,
}: {
  heroCode: string
  /** The hero's name. */
  hero: string
  build: PublicMachineBuild
  notes: ItemNotes
  names: MachineNames
  facts: PieceFacts
}) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const armory = useQuery(warehouseCatalogQuery("items", scope)).data
  const codes = items.map((id) => armory?.find((entry) => entry.id === id)?.code ?? null)
  const address = buildHref(heroCode, {
    items: writeBuildSlots(codes),
    path: null,
    set: null,
    slots: null,
    spell: null,
  })
  const told = { hero, items, made, notes, names, locale }
  return (
    <section className="wiki-machine-panel">
      <header>
        <h3>{`${damageWords(damageKind, locale)}, ${placeWords(place, locale).toLocaleLowerCase(locale)}`}</h3>
        <Link className="wiki-machine-open" to={href(address)}>
          <WikiIcon name="carry" size={14} />
          {text("Mở trong Build", "Open in Build")}
        </Link>
      </header>
      <MachineBuildOverview
        {...told}
        piece={(id) => <Piece kind="item" id={id} facts={facts} />}
        icon={(id) => <Piece kind="item" id={id} facts={facts} small />}
      />
      <details className="wiki-machine-why">
        <summary>
          <WikiIcon name="chevron" size={14} />
          {text("Lý do và cách đổi món", "Reasons and swaps")}
        </summary>
        <MachineBuildReasons
          heading="h4"
          {...told}
          icon={(id, small) => <Piece kind="item" id={id} facts={facts} small={small} />}
        />
      </details>
    </section>
  )
}
