import { BookOpen, ChevronRight, Map as MapIcon, Plus } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import type { AdminSummary, ModeContent } from "./game-mode-api"
import type { ModePictures } from "./mode-pictures"
import { ModeHeroes } from "./mode-heroes"
import { ModeItems } from "./mode-items"
import { RulesEditor } from "./rules-editor"
import { SourcesPart } from "./sources-part"

type Standing = AdminSummary["guide"]

/** The rules of a mode, its guide and its map, and what else it has of its own. What says nothing yet waits as a button. */
export function ModeParts({
  id,
  content,
  saved,
  pictures,
  guide,
  map,
  onChange,
}: {
  id: string
  content: ModeContent
  /** What the server has: a part being filled in for the first time stays where it was started. */
  saved: ModeContent
  pictures: ModePictures
  guide?: Standing
  map?: Standing
  onChange?: (patch: Partial<ModeContent>) => void
}) {
  const guided = content.guideKind === "AUTO_CHESS"
  const mapped = !!map?.published || !!map?.draft
  const parts = [
    {
      filled: saved.heroes.length > 0,
      node: (
        <ModeHeroes key="heroes" heroes={content.heroes} onChange={onChange && ((heroes) => onChange({ heroes }))} />
      ),
    },
    {
      filled: saved.specialItems.length > 0,
      node: (
        <ModeItems
          key="items"
          items={content.specialItems}
          pictures={pictures}
          onChange={onChange && ((specialItems) => onChange({ specialItems }))}
        />
      ),
    },
    {
      filled: saved.sources.length > 0,
      node: (
        <SourcesPart
          key="sources"
          sources={content.sources}
          onChange={onChange && ((sources) => onChange({ sources }))}
        />
      ),
    },
  ]
  return (
    <>
      {content.rules.length > 0 && (
        <section className="ent-part" aria-label="Luật chơi">
          <h2 className="type-section-title">Luật chơi</h2>
          <RulesEditor
            rules={content.rules}
            pictures={{ of: pictures.of, upload: pictures.uploadArt }}
            onChange={onChange && ((rules) => onChange({ rules }))}
          />
        </section>
      )}
      {(guided || mapped) && (
        <nav aria-label="Trang riêng của chế độ" className="gmp-ways">
          {guided && (
            <Way
              // Before the mode is saved with one there is no guide to open.
              to={saved.guideKind === "AUTO_CHESS" ? `/game-modes/${id}/auto-chess` : undefined}
              icon={BookOpen}
              name="Cẩm nang Cờ Liên Quân"
              standing={guide}
            />
          )}
          {mapped && <Way to={`/game-modes/${id}/map`} icon={MapIcon} name="Bản đồ chiến trường" standing={map} />}
        </nav>
      )}
      {parts.filter(({ filled }) => filled).map(({ node }) => node)}
      <div className="ent-starters">
        {!content.rules.length && onChange && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange({ rules: [{ group: null, title: "", body: "" }] })}
          >
            <Plus /> Luật chơi
          </Button>
        )}
        {parts.filter(({ filled }) => !filled).map(({ node }) => node)}
        {!mapped && onChange && (
          <Button variant="outline" size="sm" asChild>
            <Link to={`/game-modes/${id}/map`}>
              <Plus /> Bản đồ chiến trường
            </Link>
          </Button>
        )}
      </div>
    </>
  )
}

/** A page of its own that belongs to the mode, and what readers do not see of it yet. */
function Way({
  to,
  icon: Icon,
  name,
  standing,
}: {
  to?: string
  icon: typeof BookOpen
  name: string
  standing?: Standing
}) {
  const note = !to
    ? "Lưu chế độ để mở"
    : !standing?.published
      ? standing?.draft
        ? "Bản nháp, chưa có trên Wiki"
        : "Chưa có"
      : standing.draft && "Có bản nháp"
  const inside = (
    <>
      <Icon aria-hidden />
      <span className="type-section-title min-w-0 flex-1">{name}</span>
      {note && <span className="type-meta">{note}</span>}
      {to && <ChevronRight aria-hidden />}
    </>
  )
  return to ? (
    <Link to={to} className="gmp-way">
      {inside}
    </Link>
  ) : (
    <p className="gmp-way">{inside}</p>
  )
}
