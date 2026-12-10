import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { changeSetKind } from "../../lib/wiki-change-format"
import { testServerChangesQuery, type PatchRelease } from "../../lib/updates-api"
import { TestServerLead } from "./test-server-lead"
import type { HeroFace, HeroRow } from "./updates-showcase"
import "./test-server-row.css"

/** How many portraits the card shows before it counts the rest. */
const FACES = 6

/**
 * The patch on the game's test server, at the head of the patch list: a card of its own with a dashed edge, the flask
 * on a striped plate, the patch's name and days, the heroes it changes by kind and their faces (ADR-052).
 */
export function TestServerRow({ release, faces }: { release: PatchRelease; faces: ReadonlyMap<string, HeroFace> }) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const changes = useQuery(testServerChangesQuery(scope, release, "HERO"))
  const rows: HeroRow[] = changes.data ?? []
  const kinds = new Map<string, number>()
  for (const row of rows) {
    const kind = changeSetKind(row) ?? "UPDATED"
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
  }
  const ordered = [...kinds].sort(([a], [b]) => changeKindRank(a) - changeKindRank(b) || a.localeCompare(b))
  const heroes = rows
    .map((row) => ({
      kind: changeSetKind(row) ?? "UPDATED",
      hero: faces.get(row.heroId ?? "") ?? faces.get(row.holderId ?? ""),
    }))
    .filter((entry): entry is { kind: string; hero: HeroFace & { image: string } } => Boolean(entry.hero?.image))
    .sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))

  return (
    <Link to={href("/updates/test-server")} className="wiki-test-row">
      <span className="wiki-test-row-plate" aria-hidden="true">
        <WikiIcon name="flask" size={26} />
      </span>
      <span className="wiki-test-row-copy">
        <strong>{release.title || release.code}</strong>
        <TestServerLead release={release} look="icons" />
        {rows.length > 0 && (
          <span className="wiki-test-row-kinds">
            <b>{text(`${rows.length} tướng`, rows.length === 1 ? "1 hero" : `${rows.length} heroes`)}</b>
            {ordered.map(([kind, count]) => (
              <span key={kind} className="wiki-test-row-kind">
                <ChangeKindMark kind={kind} size={16} />
                <span className="sr-only">{changeKindLabel(kind, locale)}</span>
                {count}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="wiki-test-row-faces" aria-hidden="true">
        {heroes.slice(0, FACES).map(({ kind, hero }, index) => (
          <WikiTip key={index} title={hero.name} line={changeKindLabel(kind, locale)}>
            <span className="wiki-test-row-face">
              <WikiImage frameWidth={40} src={hero.image} alt="" />
            </span>
          </WikiTip>
        ))}
        {heroes.length > FACES && <span className="wiki-test-row-more">+{heroes.length - FACES}</span>}
      </span>
      <WikiIcon name="chevronRight" size={20} />
    </Link>
  )
}
