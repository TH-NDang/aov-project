import { UnsavedBar } from "@/components/unsaved-bar"
import { PublicSlugsPanel } from "@/features/public-slugs/public-slugs-panel"
import {
  BookOpenText,
  ChevronDown,
  Eye,
  Languages,
  LayoutGrid,
  Link2,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Table2,
  Trash2,
} from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@aov/ui/components/sheet"
import { Tabs, TabsTrigger } from "@aov/ui/components/tabs"
import { ScrollableTabsList } from "../../components/scrollable-tabs-list"
import { useIsWide } from "@/hooks/use-media-query"
import { languageOptions } from "../users/profile-preference-picker"
import { memo, useEffect, useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { EntityRichText } from "@aov/ui/components/entity-rich-text"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import {
  createEntityIndex,
  managedCommunityReference,
  resolveEntityRoute,
  validateRichTextSettings,
  type EntityReference,
  type RichTextSettings,
} from "@aov/ui/lib/entity-rich-text"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { PageHeader } from "@/components/page-header"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { useBeforeUnload, useSearchParams } from "react-router"
import { PageLeaveGuard } from "@/components/page-leave-guard"
import { useReferenceCatalog } from "./catalog"
import { saveSettings, loadLegacySettings, referenceSettingsKeys } from "./settings-api"
import { ReferenceCatalogTable } from "./reference-catalog-table"
import { ReferencePreviewWorkspace, type TextKind } from "./reference-preview-workspace"
import { AdminDescriptionField } from "./rich-text-field"
import { useSkillReferences } from "./use-skill-references"
import { useCommunityReferences, useReferenceSearch } from "./use-community-references"
import { TermIconPicker } from "./term-icon-picker"
import { mergeReferenceCatalog, updateHeroAliases } from "./hero-aliases"
import { HeroAliasEditor } from "./hero-alias-editor"
import { invalidateReferenceCatalog } from "./reference-api"
import { confirmDiscard } from "@/components/confirm-dialog"
import { randomId } from "@/lib/random-id"
import { useSearchParam } from "@/hooks/use-search-param"
import { ViewSwitch, type ViewOption } from "@/components/view-switch"
import { TermCards } from "./term-cards"
import { NativeSelect } from "@/components/native-select"

const ReferencePreview = memo(EntityRichText)

type TermView = "wiki" | "table"
const TERM_VIEWS: ViewOption<TermView>[] = [
  { value: "wiki", label: "Như Wiki", Icon: LayoutGrid },
  { value: "table", label: "Bảng", Icon: Table2 },
]
const catalogLanguageOrder = languageOptions.map((option) => option.value)

export function TerminologyPage() {
  const [params, setParams] = useSearchParams()
  const wide = useIsWide()
  const view = ["terms", "references", "preview", "settings"].includes(params.get("tab") ?? "")
    ? params.get("tab")!
    : "terms"
  function setView(value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === "terms") next.delete("tab")
        else next.set("tab", value)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  const catalog = useReferenceCatalog()
  const client = useQueryClient()
  const [draft, setDraft] = useState<RichTextSettings | null>(null)
  const [selected, setSelectedValue] = useState(
    params.get("entry") ?? (params.get("term") ? `term:${params.get("term")}` : ""),
  )
  function setSelected(value: string) {
    setSelectedValue(value)
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete("term")
        if (value) next.set("entry", value)
        else next.delete("entry")
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  useEffect(() => {
    setSelectedValue(params.get("entry") ?? (params.get("term") ? `term:${params.get("term")}` : ""))
  }, [params])
  // The language of the translations lives in the URL, so a reload or a shared link keeps it.
  const [locale, setLocale] = useSearchParam("locale", "vi-VN")
  // Terms read as the Wiki shows them unless the table was asked for; the choice lives in the URL like the language.
  const [termViewParam, setTermViewParam] = useSearchParam("termView", "wiki")
  const termView: TermView = termViewParam === "table" ? "table" : "wiki"
  const [preview, setPreview] = useState("")
  const [streamPreview, setStreamPreview] = useState("")
  const [textParam, setTextParam] = useSearchParam("text", "game")
  const textKind: TextKind = textParam === "stream" ? "STREAM" : "GAME"
  const [message, setMessage] = useState("")
  const [saving, setSaving] = useState(false)
  const [searchSlot, setSearchSlot] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    if (draft) setMessage("")
  }, [draft])
  const settings = draft ?? catalog.config
  const askLeave = async () =>
    !saving &&
    (!draft ||
      (await confirmDiscard({
        title: "Rời trang thuật ngữ?",
        description: "Thay đổi thuật ngữ chưa lưu sẽ bị bỏ.",
      })))
  useBeforeUnload((event) => {
    if (draft || saving) event.preventDefault()
  })
  const { entities, customKeys, availableKeys, editorEntities, terms, references } = useMemo(() => {
    const entities = new Map(
      mergeReferenceCatalog(catalog.entities, settings.entities, true).map((entity) => [
        `${entity.kind}:${entity.id}`,
        entity,
      ]),
    )
    const customKeys = new Set(settings.entities.map((entity) => `${entity.kind}:${entity.id}`))
    const availableKeys = new Set([
      ...catalog.entities.map((entity) => `${entity.kind}:${entity.id}`),
      ...settings.entities.filter((entity) => entity.kind === "term").map((entity) => `term:${entity.id}`),
    ])
    const entries = [...entities.values()]
    return {
      entities,
      customKeys,
      availableKeys,
      editorEntities: entries.filter((entity) => availableKeys.has(`${entity.kind}:${entity.id}`)),
      terms: entries.filter((entity) => entity.kind === "term"),
      references: entries.filter((entity) => entity.kind !== "term"),
    }
  }, [catalog.entities, settings.entities])
  const entity = entities.get(selected)
  const translation = entity?.translations.find((entry) => entry.locale === locale)
  const searchPreviewReferences = useReferenceSearch(catalog.rulesetId)
  const searchDescriptionReferences = useReferenceSearch(catalog.rulesetId)
  const skillOwners = useMemo(
    () =>
      settings.autoRecognize
        ? createEntityIndex(
            editorEntities.filter((entry) => entry.kind === "hero"),
            locale,
            settings.fallbackLocale,
          )
        : undefined,
    [editorEntities, locale, settings.autoRecognize, settings.fallbackLocale],
  )
  // The cards read references as the Wiki does, against the catalog being edited here.
  const cardIndex = useMemo(
    () =>
      view === "terms" && termView === "wiki"
        ? createEntityIndex(editorEntities, locale, settings.fallbackLocale)
        : undefined,
    [view, termView, editorEntities, locale, settings.fallbackLocale],
  )
  const previewSkills = useSkillReferences(preview, locale, catalog.rulesetId, skillOwners)
  const descriptionSkills = useSkillReferences(translation?.description ?? "", locale, catalog.rulesetId, skillOwners)
  const previewCommunity = useCommunityReferences(preview, locale)
  const descriptionCommunity = useCommunityReferences(translation?.description ?? "", locale)
  const previewEntities = useMemo(
    () => [...editorEntities, ...previewSkills, ...previewCommunity],
    [editorEntities, previewSkills, previewCommunity],
  )
  const descriptionEntities = useMemo(
    () => [...editorEntities, ...descriptionSkills, ...descriptionCommunity],
    [editorEntities, descriptionSkills, descriptionCommunity],
  )
  // A definition is recognised against the draft catalog being edited here, not the saved one.
  const descriptionReferences = useMemo(
    () => ({
      entities: descriptionEntities,
      fallbackLocale: settings.fallbackLocale,
      autoRecognize: settings.autoRecognize,
      resolveIcon: catalog.resolveIcon,
      searchReferences: searchDescriptionReferences,
    }),
    [
      descriptionEntities,
      settings.fallbackLocale,
      settings.autoRecognize,
      catalog.resolveIcon,
      searchDescriptionReferences,
    ],
  )
  const update = (value: EntityReference) =>
    setDraft({
      ...settings,
      entities: [...settings.entities.filter((entry) => `${entry.kind}:${entry.id}` !== selected), value],
    })
  const textField = (key: "name" | "description" | "aliases", value: string) => {
    if (!entity) return
    const next = {
      ...(translation ?? { locale, name: "", description: "", aliases: [] }),
      [key]: key === "aliases" ? value.split("\n").filter(Boolean) : value,
    }
    update({ ...entity, translations: [...entity.translations.filter((entry) => entry.locale !== locale), next] })
  }
  async function persistSettings(value: RichTextSettings) {
    setSaving(true)
    setMessage("")
    try {
      const valid = validateRichTextSettings(value)
      const document = await saveSettings(valid, catalog.settings.data!.version)
      client.setQueryData(referenceSettingsKeys.all, document)
      setDraft(null)
      await invalidateReferenceCatalog(client)
      setMessage("Đã lưu. Admin và wiki dùng chung thiết lập này.")
    } finally {
      setSaving(false)
    }
  }
  async function saveDraft() {
    try {
      await persistSettings(settings)
    } catch (error) {
      setMessage(
        `Chưa lưu: ${error instanceof Error ? error.message : "Request failed"}. Nếu xung đột, tải lại thiết lập trước khi thử lại.`,
      )
    }
  }
  function renderHeroAliasEditor(entity: EntityReference) {
    const canonical =
      entity.kind === "hero"
        ? catalog.catalog.data?.find((candidate) => candidate.kind === "hero" && candidate.id === entity.id)
        : undefined
    return canonical ? (
      <HeroAliasEditor
        canonical={canonical}
        custom={settings.entities.find((candidate) => candidate.kind === "hero" && candidate.id === canonical.id)}
        locale={locale}
        disabled={saving || !catalog.canEdit || !catalog.settings.data || catalog.settings.isError}
        resolveIcon={catalog.resolveIcon}
        onSave={(updates) => persistSettings(updateHeroAliases(settings, canonical, updates))}
      />
    ) : null
  }
  function createTerm() {
    const id = randomId()
    const next: EntityReference = {
      id,
      kind: "term",
      translations: [{ locale, name: "Thuật ngữ mới", aliases: [], description: "" }],
    }
    setDraft({ ...settings, entities: [...settings.entities, next] })
    setSelected(`term:${id}`)
  }
  const locked = saving || catalog.settings.isPending
  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-4 p-4 md:px-6 md:py-5">
      <PageLeaveGuard dirty={!!draft || saving} ask={askLeave} />
      <fieldset disabled={locked} className="min-w-0">
        <header className="min-w-0 space-y-4">
          <PageHeader
            title="Thuật ngữ & tham chiếu"
            search={
              view === "terms" || view === "references" ? <div ref={setSearchSlot} className="contents" /> : undefined
            }
            actions={
              <PageActionsMenu label="Thêm và tải lại thuật ngữ">
                {view === "terms" && (
                  <>
                    <DropdownMenuItem disabled={!catalog.canEdit} onSelect={createTerm}>
                      <Plus />
                      Thêm thuật ngữ
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem
                  disabled={saving}
                  onSelect={async () => {
                    if (
                      !draft ||
                      (await confirmDiscard({
                        title: "Tải lại thiết lập?",
                        description: "Thay đổi thuật ngữ chưa lưu sẽ bị bỏ.",
                        confirmLabel: "Bỏ và tải lại",
                      }))
                    ) {
                      setDraft(null)
                      await catalog.settings.refetch()
                    }
                  }}
                >
                  <RotateCcw />
                  Tải lại thiết lập
                </DropdownMenuItem>
              </PageActionsMenu>
            }
          />
          <Tabs value={view} onValueChange={setView} className="min-w-0 max-w-full">
            <ScrollableTabsList activeValue={view} aria-label="Nội dung thuật ngữ và tham chiếu">
              <TabsTrigger value="terms" className="h-9 gap-2 rounded-lg px-3 text-sm">
                <BookOpenText className="size-4" />
                Thuật ngữ
              </TabsTrigger>
              <TabsTrigger
                value="references"
                aria-label="Tham chiếu danh mục"
                className="h-9 gap-2 rounded-lg px-3 text-sm"
              >
                <Link2 className="size-4" />
                <span>
                  Tham chiếu<span className="hidden sm:inline"> danh mục</span>
                </span>
              </TabsTrigger>
              <TabsTrigger value="preview" className="h-9 gap-2 rounded-lg px-3 text-sm">
                <Eye className="size-4" />
                Thử hiển thị
              </TabsTrigger>
              <TabsTrigger value="settings" className="h-9 gap-2 rounded-lg px-3 text-sm">
                <Settings2 className="size-4" />
                Thiết lập
              </TabsTrigger>
            </ScrollableTabsList>
          </Tabs>
        </header>
      </fieldset>
      {/* Apart from the header: Chromium rebuilds a fieldset when its children change and loses the title with it. */}
      <fieldset disabled={locked} className="min-w-0 space-y-4">
        {catalog.catalog.isError && (
          <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm">
            Không tải đủ danh mục. Các mục chưa tải sẽ không được tự nhận diện.
          </p>
        )}
        {catalog.settings.isError && (
          <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm">
            Không tải được thiết lập từ máy chủ. Không thể lưu: {catalog.settings.error.message}
          </p>
        )}
        {view === "settings" && (
          <fieldset
            disabled={!catalog.canEdit || catalog.settings.isError}
            className="max-w-3xl space-y-5 admin-section py-4 sm:py-5"
          >
            <div className="flex items-start gap-3 border-b pb-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-muted/40">
                <Settings2 aria-hidden className="size-5 text-muted-foreground" />
              </span>
              <div>
                <h2 className="type-section-title">Nhận diện trong mô tả</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Áp dụng chung cho admin và wiki. Thay đổi có hiệu lực sau khi lưu.
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4 text-sm">
              <span className="space-y-1">
                <span className="block font-medium">Tự liên kết tên và tên gọi khác trong nội dung</span>
                <span className="block text-xs leading-5 text-muted-foreground">
                  Nhận diện các mục phù hợp khi đọc mô tả.
                </span>
              </span>
              <input
                type="checkbox"
                checked={settings.autoRecognize}
                onChange={(e) => setDraft({ ...settings, autoRecognize: e.target.checked })}
                className="size-4 shrink-0 accent-primary"
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Ngôn ngữ dự phòng
              <NativeSelect
                value={settings.fallbackLocale}
                onChange={(e) => setDraft({ ...settings, fallbackLocale: e.target.value })}
              >
                {[...new Set([...languageOptions.map((o) => o.value), settings.fallbackLocale])].map((code) => (
                  <option key={code} value={code}>
                    {languageOptions.find((o) => o.value === code)?.label ?? code}
                  </option>
                ))}
              </NativeSelect>
              <span className="text-xs font-normal leading-5 text-muted-foreground">
                Dùng khi một mục chưa có bản dịch ở ngôn ngữ đang xem.
              </span>
            </label>
            <details className="border-t pt-4 text-sm">
              <summary className="cursor-pointer text-muted-foreground">Chuyển thiết lập từ bản cũ</summary>
              <p className="my-3 text-muted-foreground">
                Đọc JSON cũ vào bản nháp để kiểm tra trước khi lưu lên máy chủ. Không xóa dữ liệu cũ.
              </p>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const legacy = await loadLegacySettings()
                    if (!legacy) {
                      setMessage("Không có thiết lập cũ cần chuyển.")
                      return
                    }
                    const merged = new Map(settings.entities.map((e) => [`${e.kind}:${e.id}`, e]))
                    legacy.entities.forEach((e) => merged.set(`${e.kind}:${e.id}`, e))
                    setDraft({ ...legacy, entities: [...merged.values()] })
                    setMessage("Đã đọc thiết lập cũ vào bản nháp. Kiểm tra rồi lưu để dùng chung.")
                  } catch {
                    setMessage("Không đọc được dữ liệu cũ. Chức năng này chỉ có ở môi trường phát triển cũ.")
                  }
                }}
              >
                Đọc thiết lập cũ
              </Button>
            </details>
          </fieldset>
        )}
        {message && (
          <p role="status" className="rounded-xl border bg-muted/30 px-4 py-3 text-sm">
            {message}
          </p>
        )}
        {(view === "terms" || view === "references") && (
          <ReferenceCatalogTable
            key={view}
            variant={view}
            searchSlot={searchSlot}
            loading={catalog.settings.isPending || (view === "references" && catalog.catalog.isPending)}
            actions={
              <>
                <label
                  title={languageOptions.find((option) => option.value === locale)?.label ?? locale}
                  className="relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-input bg-background px-2.5 text-sm shadow-xs hover:border-foreground/20 focus-within:ring-2 focus-within:ring-ring/30 @xl/catalog:gap-2"
                >
                  <Languages aria-hidden className="hidden size-4 shrink-0 text-muted-foreground @xl/catalog:block" />
                  <span aria-hidden className="text-xs font-semibold @xl/catalog:hidden">
                    {locale.split("-")[0]?.toUpperCase()}
                  </span>
                  <span aria-hidden className="hidden @xl/catalog:inline">
                    {languageOptions.find((option) => option.value === locale)?.label ?? locale}
                  </span>
                  <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
                  <NativeSelect
                    aria-label="Ngôn ngữ danh mục"
                    className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value)}
                  >
                    {languageOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {view === "terms" && (
                  <div className="ml-auto">
                    <ViewSwitch
                      label="Cách xem thuật ngữ"
                      value={termView}
                      options={TERM_VIEWS}
                      onChange={setTermViewParam}
                      compact
                    />
                  </div>
                )}
              </>
            }
            renderCards={
              cardIndex
                ? (rows) => (
                    <TermCards
                      terms={rows}
                      locale={locale}
                      fallbackLocale={settings.fallbackLocale}
                      index={cardIndex}
                      resolveIcon={catalog.resolveIcon}
                      selected={selected}
                      onSelect={setSelected}
                    />
                  )
                : undefined
            }
            entities={view === "terms" ? terms : references}
            locale={locale}
            fallbackLocale={settings.fallbackLocale}
            selected={selected}
            onSelect={setSelected}
            customKeys={customKeys}
            availableKeys={availableKeys}
            resolveIcon={catalog.resolveIcon}
            renderAliasAction={renderHeroAliasEditor}
            languages={catalogLanguageOrder}
            onLocaleChange={setLocale}
          />
        )}
        <Sheet
          open={!!selected}
          onOpenChange={(open) => {
            if (!open && !saving) setSelected("")
          }}
        >
          <SheetContent
            side={wide ? "right" : "bottom"}
            className={
              wide
                ? "flex w-[min(640px,94vw)] flex-col gap-0 overflow-hidden sm:max-w-none"
                : "flex max-h-[92dvh] flex-col gap-0 overflow-hidden rounded-t-2xl"
            }
          >
            <SheetHeader className="shrink-0 border-b bg-muted/20 px-5 py-4 pr-12">
              <SheetTitle className="truncate text-base" title={translation?.name}>
                {translation?.name || (entity?.kind === "term" ? "Biên tập thuật ngữ" : "Thiết lập tham chiếu")}
              </SheetTitle>
              <SheetDescription>
                {entity?.kind === "term"
                  ? "Tên gọi và định nghĩa theo ngôn ngữ."
                  : "Tên hiển thị, nhận diện và phần giới thiệu trong tham chiếu."}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <fieldset
                disabled={saving || catalog.settings.isPending || !catalog.canEdit || catalog.settings.isError}
                className="min-w-0 space-y-5 px-5 py-5 [&_[data-slot=entity-reference-input]]:min-h-40"
              >
                {entity && managedCommunityReference(entity.kind) ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <EntityReferenceArtwork entity={entity} className="size-12" />
                      <div>
                        <h3 className="font-semibold">{translation?.name ?? entity.id}</h3>
                        <p className="text-sm text-muted-foreground">{translation?.description}</p>
                      </div>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">
                      Mục này lấy từ danh mục {entity.kind === "country" ? "quốc gia / khu vực" : "giải đấu"}. Bạn có
                      thể chọn để gắn tham chiếu trong mô tả; tên và logo được quản lý tại dữ liệu gốc.
                    </p>
                    {entity.kind !== "country" && (
                      <a
                        className="inline-flex items-center gap-2 text-sm underline underline-offset-4"
                        href={resolveEntityRoute(entity, "admin", locale)}
                      >
                        Mở dữ liệu gốc
                      </a>
                    )}
                  </div>
                ) : entity ? (
                  <>
                    <label className="grid gap-1.5 text-sm">
                      Ngôn ngữ bản dịch
                      <NativeSelect
                        value={locale}
                        onChange={(e) => setLocale(e.target.value)}
                        aria-label="Ngôn ngữ bản dịch"
                      >
                        {[
                          ...new Set([
                            ...languageOptions.map((o) => o.value),
                            ...entity.translations.map((t) => t.locale),
                          ]),
                        ].map((code) => (
                          <option key={code} value={code}>
                            {languageOptions.find((o) => o.value === code)?.label ?? code} ({code})
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Bản dịch hiện có">
                      {entity.translations.map((text) => (
                        <button
                          key={text.locale}
                          type="button"
                          aria-pressed={text.locale === locale}
                          onClick={() => setLocale(text.locale)}
                          className={`rounded-md px-2 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring ${text.locale === locale ? "bg-primary/10 font-medium text-primary" : "bg-muted/60 text-muted-foreground hover:bg-muted"}`}
                        >
                          {text.locale}
                        </button>
                      ))}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-muted-foreground hover:text-destructive"
                      disabled={entity.kind === "hero" || !translation || entity.translations.length < 2}
                      onClick={() =>
                        update({
                          ...entity,
                          translations: entity.translations.filter((text) => text.locale !== locale),
                        })
                      }
                    >
                      Xóa bản dịch {locale}
                    </Button>
                    <label className="grid gap-2 text-sm font-medium">
                      {entity.kind === "term" ? "Tên thuật ngữ" : "Tên hiển thị trong tham chiếu"}{" "}
                      <Input
                        className="h-10 text-base font-normal shadow-none"
                        value={translation?.name ?? ""}
                        readOnly={entity.kind === "hero"}
                        onChange={(e) => textField("name", e.target.value)}
                      />
                    </label>
                    {entity.kind === "hero" ? (
                      renderHeroAliasEditor(entity)
                    ) : (
                      <label className="grid gap-2 text-sm font-medium">
                        Tên gọi khác (mỗi dòng một tên)
                        <Textarea
                          rows={3}
                          className="min-h-20 resize-y font-normal shadow-none"
                          value={translation?.aliases.join("\n") ?? ""}
                          onChange={(e) => textField("aliases", e.target.value)}
                        />
                      </label>
                    )}
                    {entity.kind === "hero" ? (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Tên và giới thiệu lấy từ dữ liệu tướng gốc.</p>
                        <div className="max-h-40 overflow-auto rounded-lg border p-3 text-sm">
                          <ReferencePreview
                            text={translation?.description ?? ""}
                            entities={descriptionEntities}
                            locale={locale}
                            fallbackLocale={settings.fallbackLocale}
                            autoRecognize={settings.autoRecognize}
                            context="admin"
                            resolveIcon={catalog.resolveIcon}
                          />
                        </div>
                      </div>
                    ) : (
                      <AdminDescriptionField
                        key={`${selected}:${locale}`}
                        label={entity.kind === "term" ? "Định nghĩa thuật ngữ" : "Giới thiệu ngắn khi xem tham chiếu"}
                        maxLength={4000}
                        value={translation?.description ?? ""}
                        onChange={(value) => textField("description", value)}
                        locale={locale}
                        references={descriptionReferences}
                      />
                    )}
                    <details className="group space-y-3 rounded-xl border bg-muted/10 p-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                        Hiển thị & nhận diện
                        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                      </summary>
                      <TermIconPicker entity={entity} onChange={(icon) => update({ ...entity, icon })} />
                      <label className="grid gap-1.5 text-sm font-medium">
                        Màu chữ
                        <span className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Chọn màu chữ"
                            className="size-9 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
                            value={
                              /^#[0-9a-f]{6}$/i.test(entity.display?.color ?? "") ? entity.display!.color! : "#2563eb"
                            }
                            onChange={(e) =>
                              update({ ...entity, display: { ...entity.display, color: e.target.value } })
                            }
                          />
                          <Input
                            placeholder="#2563eb"
                            value={entity.display?.color ?? ""}
                            onChange={(e) =>
                              update({ ...entity, display: { ...entity.display, color: e.target.value || undefined } })
                            }
                          />
                        </span>
                      </label>
                      <div className="flex flex-wrap gap-3 text-sm">
                        <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={entity.display?.underline === true}
                            onChange={(e) =>
                              update({ ...entity, display: { ...entity.display, underline: e.target.checked } })
                            }
                          />{" "}
                          Gạch dưới
                        </label>
                        <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={entity.display?.showIcon !== false}
                            onChange={(e) =>
                              update({ ...entity, display: { ...entity.display, showIcon: e.target.checked } })
                            }
                          />{" "}
                          Hiện biểu tượng
                        </label>
                        {entity.kind === "term" && (
                          <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              checked={entity.inGlossary !== false}
                              onChange={(e) => update({ ...entity, inGlossary: e.target.checked ? undefined : false })}
                            />{" "}
                            Hiện ở trang Thuật ngữ của Wiki
                          </label>
                        )}
                      </div>
                      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={entity.autoMatch ?? ["hero", "term"].includes(entity.kind)}
                            onChange={(event) => update({ ...entity, autoMatch: event.target.checked })}
                          />
                          Tự nhận diện tên trong mô tả
                        </label>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {entity.kind === "item"
                            ? "Trang bị mặc định chỉ liên kết khi chọn @, tránh nhầm tên vật phẩm với lời mô tả như “phi tiêu”. Chỉ bật nếu tên và tên gọi khác đủ rõ nghĩa."
                            : "Tắt nếu tên hoặc tên gọi khác dễ nhầm với từ thông thường. Bạn vẫn có thể chọn @ để gắn tham chiếu chính xác."}
                        </p>
                      </div>
                    </details>
                    <details className="group space-y-3 rounded-xl border bg-muted/10 p-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                        Liên kết tham chiếu
                        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                      </summary>
                      {(["admin", "wiki"] as const).map((context) => (
                        <label key={context} className="grid gap-1.5 text-sm font-medium">
                          Trang mở trong {context === "admin" ? "Admin" : "Wiki"}
                          <Input
                            placeholder="Tự chọn theo danh mục"
                            value={entity.destinations?.[context] ?? ""}
                            onChange={(e) =>
                              update({
                                ...entity,
                                destinations: { ...entity.destinations, [context]: e.target.value || undefined },
                              })
                            }
                          />
                        </label>
                      ))}
                    </details>
                    {/* A term has its address once it is saved; the address changes at once, without saving. */}
                    {entity.kind === "term" &&
                      catalog.settings.data?.settings.entities.some(
                        (saved) => saved.kind === "term" && saved.id === entity.id,
                      ) && <PublicSlugsPanel kind="term" id={entity.id} className="bg-muted/10" />}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        setDraft({
                          ...settings,
                          entities: settings.entities.filter((entry) => `${entry.kind}:${entry.id}` !== selected),
                        })
                        setSelected("")
                      }}
                    >
                      <Trash2 className="size-4" />
                      {entity.kind === "term" ? "Xóa thuật ngữ" : "Xóa tùy chỉnh, dùng danh mục gốc"}
                    </Button>
                  </>
                ) : (
                  <p>Chọn tướng, trang bị hoặc tạo thuật ngữ để chỉnh sửa tên và cách hiển thị.</p>
                )}
              </fieldset>
            </div>
            <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-background px-5 py-4">
              <span className="min-w-0 truncate text-xs text-muted-foreground">
                {draft ? "Có thay đổi chưa lưu" : "Chưa có thay đổi"}
              </span>
              <Button
                disabled={!draft || saving || !catalog.settings.data || !catalog.canEdit || catalog.settings.isError}
                onClick={saveDraft}
              >
                <Save className="size-4" />
                Lưu thay đổi
              </Button>
            </div>
          </SheetContent>
        </Sheet>
        {view === "preview" && (
          <ReferencePreviewWorkspace
            kind={textKind}
            onKindChange={(kind) => setTextParam(kind === "STREAM" ? "stream" : null)}
            value={textKind === "STREAM" ? streamPreview : preview}
            onChange={textKind === "STREAM" ? setStreamPreview : setPreview}
            entities={previewEntities}
            locale={locale}
            onLocaleChange={setLocale}
            fallbackLocale={settings.fallbackLocale}
            autoRecognize={settings.autoRecognize}
            resolveIcon={catalog.resolveIcon}
            searchReferences={searchPreviewReferences}
          />
        )}
      </fieldset>
      {draft && (
        <UnsavedBar
          count={1}
          message="Có thay đổi chưa lưu"
          busy={saving}
          saveDisabled={!catalog.settings.data || !catalog.canEdit}
          onSave={() => void saveDraft()}
        />
      )}
    </main>
  )
}
