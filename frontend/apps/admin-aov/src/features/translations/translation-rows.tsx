import { useMemo } from "react"
import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import type { EntityKind } from "@aov/ui/lib/reference-kinds"
import { stepOnEnter } from "@/lib/step-on-enter"
import { useReferenceCatalog } from "@/features/terminology/catalog"
import { catalogLanguageName } from "@/features/terminology/catalog-languages"
import { TranslationField } from "./translation-field"
import {
  editorLink,
  entryContext,
  fieldLabel,
  type CoverageEntry,
  type MissingEntry,
  type TranslationArea,
} from "./translation-model"
import { isCopy, lackingFields, skillsToWrite, textKey } from "./typed-texts"
import type { TypedTextEdits } from "./use-typed-texts"
import "./translation-rows.css"

/** What the picture of an entry is of; parts of a mode have none in the catalog. */
const KINDS: Partial<Record<TranslationArea, EntityKind>> = {
  HERO_PROFILE: "hero",
  HERO_SKILL: "hero",
  HERO_SKIN: "hero",
  ITEM: "item",
  ARCANA: "arcana",
  ENCHANTMENT: "enchantment",
  SPELL: "spell",
  TERM: "term",
}

/** The entries a language still lacks, each missing text beside the box its translation is typed into. */
export function TranslationRows({
  rows: listed,
  scope,
  locale,
  owners,
  edits,
  disabled,
  searching,
}: {
  rows: readonly MissingEntry[]
  scope: string
  locale: string
  owners: ReadonlyMap<string, string>
  edits: TypedTextEdits
  disabled: boolean
  searching: boolean
}) {
  const { rows, loader } = useRevealedRows(listed, scope, 40)
  const { entities, resolveIcon } = useReferenceCatalog()
  const pictures = useMemo(() => new Map(entities.map((entity) => [`${entity.kind}:${entity.id}`, entity])), [entities])
  const { typed, skills } = edits
  // Skins of a series share a name, so a name typed once is offered wherever it stands again.
  const used = useMemo(() => {
    const texts = new Map<string, string>()
    for (const { entry, locale: language, field, text } of typed.values())
      if (language === locale && field === "name") texts.set(entry.name, text)
    return texts
  }, [typed, locale])

  if (!listed.length)
    return <p className="trn-note type-body">{searching ? "Không có mục nào khớp." : "Phần này đã dịch đủ."}</p>

  const hint = (entry: CoverageEntry, field: string, source: string) => {
    const text = typed.get(textKey(entry, locale, field))?.text
    if (text !== undefined && isCopy(text, source)) return "Đang giống tiếng Việt"
    const started = entry.fields.some(({ key }) => typed.has(textKey(entry, locale, key)))
    if (!started) return undefined
    if (lackingFields(entry, locale, typed).some(({ key }) => key === field)) return "Cần thêm phần này để lưu"
    const waits = text !== undefined ? skillsToWrite(entry, locale, typed, skills) : 0
    return waits ? `Lưu được khi dịch xong ${waits} kỹ năng của tướng này` : undefined
  }

  return (
    <>
      <div className="trr-head type-meta" aria-hidden>
        <span>Tiếng Việt</span>
        <span>{catalogLanguageName(locale)}</span>
      </div>
      <ul className="trr" onKeyDown={(event) => stepOnEnter(event, "[data-translate]")}>
        {rows.map(({ entry, fields }) => {
          const picture = pictures.get(
            `${KINDS[entry.area]}:${entry.area === "TERM" ? entry.ownerCode : entry.ownerId}`,
          )
          const context = entryContext(entry, owners)
          const who = (
            <div className="trr-who">
              {entry.area !== "GAME_MODE" && (
                <span className="trr-art">
                  {picture && (
                    <EntityReferenceArtwork entity={picture} resolveIcon={resolveIcon} defer className="size-9" />
                  )}
                </span>
              )}
              <div className="min-w-0">
                <p className="type-label">{entry.name}</p>
                {context && <p className="type-meta">{context}</p>}
              </div>
              <Button asChild variant="ghost" size="icon" className="trr-open">
                <Link to={editorLink(entry, locale)} aria-label={`Mở trang của ${entry.name}`} title="Mở trang của mục">
                  <ArrowUpRight aria-hidden />
                </Link>
              </Button>
            </div>
          )
          const named = fields[0]?.key === "name"
          return (
            <li key={`${entry.area}:${entry.ownerId}:${entry.partKey}`} className="trr-entry">
              {!named && who}
              {fields.map((field) => (
                <TranslationField
                  key={`${locale}:${field.key}`}
                  entry={entry}
                  field={field.key}
                  source={field.source}
                  lead={field.key === "name" ? who : undefined}
                  label={`${fieldLabel(field.key)} của ${entry.name}`}
                  locale={locale}
                  value={typed.get(textKey(entry, locale, field.key))?.text ?? ""}
                  hint={hint(entry, field.key, field.source)}
                  offered={field.key === "name" ? used.get(entry.name) : undefined}
                  disabled={disabled || edits.saving}
                  onType={edits.type}
                />
              ))}
            </li>
          )
        })}
      </ul>
      <InfiniteScroll query={loader} label="Đang tải thêm" />
    </>
  )
}
