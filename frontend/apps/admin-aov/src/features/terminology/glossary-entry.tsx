import { useState } from "react"
import { Link2, MoreHorizontal, RotateCcw, SquareArrowOutUpRight, Trash2 } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { entityKindLabels, resolveEntityRoute, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { confirmAction } from "@/components/confirm-dialog"
import { DraftBar } from "@/components/draft-bar"
import { EntryPage } from "@/components/entry-page"
import { ToolSheet } from "@/components/tool-sheet"
import { useFormKeys } from "@/hooks/use-form-keys"
import { PublicSlugsPanel } from "@/features/public-slugs/public-slugs-panel"
import { languageOptions } from "@/features/users/profile-preference-picker"
import { AdminReferenceProvider } from "./catalog"
import { catalogLanguageName } from "./catalog-languages"
import {
  entryKey,
  entryName,
  entryProblem,
  isTerm,
  ownEntry,
  textIn,
  withHeroAliases,
  withText,
  type EntryText,
} from "./glossary-model"
import { GlossaryLook } from "./glossary-look"
import { GlossaryText } from "./glossary-text"
import type { Glossary } from "./use-glossary"
import "./glossary-entry.css"

const LOCALE = "vi-VN"
const LOOK = "look"

/**
 * A term, or a hero or item as descriptions name it: the Vietnamese first, the other languages under it and how it
 * looks in a text beside them. Each is changed where it stands and one bar puts all of it on the Wiki.
 */
export function GlossaryEntry({
  glossary,
  entity,
  opened,
  onBack,
}: {
  glossary: Glossary
  entity: EntityReference
  /** The language a link asked to write in. */
  opened: string
  onBack: () => void
}) {
  const key = entryKey(entity)
  const { own, edits, settings, busy, mayEdit } = glossary
  const canonical = glossary.originals?.find((original) => entryKey(original) === key)
  const term = isTerm(entity)
  const name = entryName(entity, LOCALE, settings.fallbackLocale)
  // The part being written: a language, or how the entry looks. A term without a name starts with it.
  const [part, setPart] = useState(opened || (term && !name ? LOCALE : ""))
  const [slugOpen, setSlugOpen] = useState(false)
  const edited = edits.has(key)
  const problem = edited ? entryProblem(own.get(key) ?? entity) : undefined
  const canEdit = mayEdit && !busy
  const source = term ? undefined : canonical && resolveEntityRoute(canonical, "admin", LOCALE)

  const write = (locale: string, patch: Partial<EntryText>) => {
    if (entity.kind !== "hero") return glossary.put(key, withText(entity, locale, patch))
    if (canonical && patch.aliases) glossary.put(key, withHeroAliases(settings, canonical, locale, patch.aliases))
  }
  const send = () => {
    const edit = edits.get(key)
    if (edit === undefined || busy) return
    if (problem) return setPart(problem.locale)
    setPart("")
    glossary.saveEntry(key, edit, () => toast.success("Đã đăng."))
  }
  useFormKeys({ submit: canEdit ? send : undefined })
  const clear = async () => {
    const sure = await confirmAction(
      term
        ? {
            title: `Xóa thuật ngữ ${name}?`,
            description: "Thuật ngữ mất khỏi Wiki và không còn được nhận ra trong mô tả.",
            confirmLabel: "Xóa",
          }
        : {
            title: `Bỏ phần đã chỉnh của ${name}?`,
            description: "Tên gọi khác và cách hiển thị riêng sẽ mất, tên và mô tả lấy lại từ trang của mục.",
            confirmLabel: "Bỏ phần đã chỉnh",
          },
    )
    if (!sure) return
    glossary.saveEntry(key, null, () => {
      toast.success(term ? "Đã xóa thuật ngữ." : "Đã bỏ phần đã chỉnh.")
      if (term) onBack()
    })
  }

  const locales = (
    entity.kind === "hero"
      ? (canonical ?? entity).translations.map((text) => text.locale)
      : [...languageOptions.map((option) => option.value), ...entity.translations.map((text) => text.locale)]
  ).filter((locale, index, all) => locale !== LOCALE && all.indexOf(locale) === index)
  const text = (locale: string, title: string) => (
    <GlossaryText
      key={locale}
      locale={locale}
      title={title}
      text={ownText(entity, canonical, own.get(key), locale)}
      term={term}
      named={entity.kind === "hero"}
      headed={locale === LOCALE}
      editing={canEdit && part === locale}
      onEdit={canEdit ? () => setPart(locale) : undefined}
      onDone={() => setPart("")}
      onChange={(patch) => write(locale, patch)}
    />
  )
  const written = locales.filter((locale) => textIn(entity, locale) || part === locale)
  const missing = locales.filter((locale) => !written.includes(locale))
  return (
    <>
      <EntryPage
        name={name || "Thuật ngữ mới"}
        onBack={onBack}
        actions={
          <>
            {source && (
              <Button variant="ghost" size="sm" asChild>
                <Link to={source}>
                  <SquareArrowOutUpRight /> Mở trang {entityKindLabels[entity.kind].toLowerCase()}
                </Link>
              </Button>
            )}
            {canEdit && glossary.saved.has(key) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Thêm thao tác"
                    title="Thêm thao tác"
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  {term && (
                    <DropdownMenuItem onSelect={() => setSlugOpen(true)}>
                      <Link2 /> Đường dẫn trên Wiki
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem variant="destructive" onSelect={() => void clear()}>
                    {term ? <Trash2 /> : <RotateCcw />} {term ? "Xóa thuật ngữ" : "Bỏ phần đã chỉnh"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
        bar={
          edited && (
            <DraftBar
              state={problem?.message ?? "Chưa lưu"}
              unsaved
              warning={!!problem}
              onDetails={problem && (() => setPart(problem.locale))}
              drop={{
                label: "Bỏ",
                onClick: () => {
                  setPart("")
                  glossary.drop(key)
                  // A term never saved is gone with what was typed.
                  if (term && !glossary.saved.has(key)) onBack()
                },
              }}
              disabled={busy}
            >
              <Button type="button" disabled={!canEdit} onClick={send}>
                {busy ? "Đang đăng…" : "Đăng"}
              </Button>
            </DraftBar>
          )
        }
      >
        {!term && !canonical && !glossary.partial && glossary.originals && (
          <p className="type-body text-(--aov-warning)">Mục gốc không còn trong danh mục.</p>
        )}
        <AdminReferenceProvider locale={LOCALE} entities={[entity]}>
          <div className="gle-columns" data-look={part === LOOK || undefined}>
            <div className="gle-column">
              {text(LOCALE, "Tiếng Việt")}
              {written.map((locale) => text(locale, catalogLanguageName(locale)))}
              {missing.length > 0 && canEdit && (
                <div className="gle-missing">{missing.map((locale) => text(locale, catalogLanguageName(locale)))}</div>
              )}
            </div>
            <GlossaryLook
              entity={entity}
              name={name}
              editing={canEdit && part === LOOK}
              onEdit={canEdit ? () => setPart(LOOK) : undefined}
              onDone={() => setPart("")}
              onChange={(patch) => glossary.put(key, { ...ownEntry(entity, own.get(key)), ...patch })}
            />
          </div>
        </AdminReferenceProvider>
      </EntryPage>
      <ToolSheet title="Đường dẫn trên Wiki" open={slugOpen} onClose={() => setSlugOpen(false)}>
        {slugOpen && <PublicSlugsPanel kind="term" id={entity.id} bare />}
      </ToolSheet>
    </>
  )
}

/** The text of one language. Of a hero, only the other names set here: those of its own page are not written here. */
function ownText(
  entity: EntityReference,
  canonical: EntityReference | undefined,
  own: EntityReference | undefined,
  locale: string,
) {
  const text = textIn(entity, locale)
  if (entity.kind !== "hero" || !text || !canonical) return text
  return { ...text, aliases: (own && textIn(own, locale)?.aliases) ?? [] }
}
