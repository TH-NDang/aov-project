import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { MachineBuildReasons } from "@aov/ui/components/machine-build-reasons"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { builtVersion, changeText, damageWords, placeWords, type MachineNames } from "@aov/ui/lib/machine-build"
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
      <MachinePanels heroCode={heroCode} builds={data.builds} />
    </section>
  )
}

function MachinePanels({ heroCode, builds }: { heroCode: string; builds: readonly PublicMachineBuild[] }) {
  const { locale } = useWikiContext()
  const facts = usePieceFacts()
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
          build={build}
          names={names}
          facts={facts}
        />
      ))}
    </div>
  )
}

function MachinePanel({
  heroCode,
  build: { damageKind, place, items, made },
  names,
  facts,
}: {
  heroCode: string
  build: PublicMachineBuild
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
  return (
    <section className="wiki-machine-panel">
      <header>
        <h3>{`${damageWords(damageKind, locale)}, ${placeWords(place, locale).toLocaleLowerCase(locale)}`}</h3>
        <Link className="wiki-machine-open" to={href(address)}>
          <WikiIcon name="carry" size={14} />
          {text("Mở trong Build", "Open in Build")}
        </Link>
      </header>
      <ol className="wiki-machine-items">
        {items.map((id, slot) => (
          <li key={`${slot}-${id}`}>
            <Piece kind="item" id={id} facts={facts} />
            <span aria-hidden="true">{slot + 1}</span>
          </li>
        ))}
      </ol>
      <p className="wiki-machine-change">{changeText(items, made, names, locale)}</p>
      <details className="wiki-machine-why">
        <summary>
          <WikiIcon name="chevron" size={14} />
          {text("Lý do và món thay thế", "Reasons and swaps")}
        </summary>
        <MachineBuildReasons
          heading="h4"
          items={items}
          made={made}
          names={names}
          icon={(id) => <Piece kind="item" id={id} facts={facts} small />}
          locale={locale}
        />
      </details>
    </section>
  )
}
