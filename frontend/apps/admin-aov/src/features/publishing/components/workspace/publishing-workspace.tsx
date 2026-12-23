import { useEffect, useEffectEvent, useId, useRef, useState } from "react"
import { useBeforeUnload, useNavigate } from "react-router"
import { WayBackLink } from "@/components/way-back-link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Check, ChevronDown, ExternalLink, Layers, MoreHorizontal, Sparkles, Undo2 } from "lucide-react"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { Button } from "@aov/ui/components/button"
import { useHeroCode } from "@/features/publishing/api/use-hero-list"
import { useComingPatch } from "@/features/patch/use-coming-patch"
import { HeroAiTemplateSheet } from "../ai-template/hero-ai-template-sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { backendRequest } from "@/app/auth/session"
import { useSession } from "@/app/auth/auth-gate"
import { errorMessage } from "@/lib/api/errors"

import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { invalidateHeroCatalogs } from "@/features/publishing/api/publishing-cache"
import { BaselineContextForm } from "@/features/publishing/components/import/baseline-context-form"
import { HeroContent } from "@/features/publishing/components/workspace/hero-content"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { HeroFormSwitcher, HeroFormsDialog, useHeroForms } from "@/features/publishing/components/editing/hero-forms"
import { defaultFormOf, formsOwnerOf } from "@/features/publishing/model/hero-forms-model"
import { HeroSharedPart } from "@/features/publishing/components/editing/hero-shared-part"
import { HeroRevisionHistory } from "@/features/publishing/components/workspace/hero-revision-history"
import { PublicSlugsPanel } from "@/features/public-slugs/public-slugs-panel"
import { HeroPatchTimeline } from "@/features/publishing/components/patch-changes/hero-patch-view"

import { HeroLanguagePicker } from "@/features/publishing/components/editing/hero-language-picker"
import { LanguageMenuItem, LanguageSheet, type LanguageRow } from "@/components/language-sheet"
import { HeroReviewNotice } from "@/features/publishing/components/workspace/hero-review-notice"
import { HeroComing } from "@/features/publishing/components/workspace/hero-coming"
import { HeroSkillTextNotice } from "@/features/publishing/components/workspace/hero-skill-text-notice"
import { reviewTab, type HeroReviewItem } from "@/features/publishing/model/import/hero-source-review"
import {
  missingTranslationFields,
  translatedText,
  translationFields,
  translationStatus,
  translationStatusLabel,
  type TranslationField,
  type TranslationTarget,
} from "@/features/publishing/model/hero-translation-model"
import { TranslationEditor } from "@/features/publishing/components/editing/translation-editor"
import { type TranslatableSection } from "@/features/publishing/model/hero-translation-model"
import { Box } from "@/features/publishing/components/editing/fields"
import { languageOptions } from "@/features/users/profile-preference-picker"
import { PatchChangeForm } from "@/features/publishing/components/patch-changes/patch-change-form"
import { SectionEditor, emptySection } from "@/features/publishing/components/editing/section-editor"
import { statPatchContext } from "@/features/publishing/model/assessment/combat-attributes"
import { useHeroStatRules } from "@/features/publishing/components/setup/hero-stat-rules"
import {
  replaceProfilePart,
  type ProfileEditorPart,
} from "@/features/publishing/components/editing/hero-profile-editor"

import { usePublicationOverview, useContentLocale } from "@/features/publishing/api/publication-overview"
import { publicationPatchLink, publishBlockers, usesObservedStats } from "@/features/publishing/model/publish-rules"
import { SECTIONS, type Content, type Preview, type Revision, type Section, type Skill } from "@/lib/hero-types"
import {
  heroListLocation,
  heroLocationId,
  heroPageLocation,
  readHeroLocation,
  switchHeroLocation,
  type HeroContentTab,
  type HeroWorkspaceView,
} from "@/features/publishing/model/hero-location"
import { useHeroLocation } from "@/features/publishing/components/workspace/use-hero-location"
import { HeroNavigationGuard } from "@/features/publishing/components/workspace/hero-navigation-guard"
import { useLocalDraft } from "@/app/drafts/use-local-draft"
import { draftKey, draftRepository } from "@/app/drafts/draft-store"
import { HeroChangesSheet, savedHeroSections } from "@/features/publishing/components/patch-changes/hero-draft-changes"
import { PublishButton } from "@/features/publishing/components/workspace/publish-button"
import { EntryTabs } from "@/components/entry-tabs"
import { captureFocus, type CaptureTarget } from "@/features/publishing/model/captures/patch-capture-model"
import { PatchCaptureMenuItem } from "@/features/publishing/components/captures/patch-capture-panel"
import { usePatchCaptureWorkspace } from "@/features/publishing/api/use-patch-captures"
import {
  dirtyHeroSections,
  emptyHeroContent,
  heroWorkingConflict,
  type HeroWorkingCopy,
  heroWorkingSchema,
  mergeHeroWorkingCopy,
  sameHeroSection,
} from "@/features/publishing/model/hero-working-copy"
import { toast } from "sonner"
import { confirmAction } from "@/components/confirm-dialog"
import { CAUSE_NAMES } from "@/lib/version-causes"
import { DraftBar } from "@/components/draft-bar"
import { carryHeroEdits, sendHeroDraft, type DraftReason } from "@/features/publishing/api/send-hero-draft"
import { DraftReasonSelect } from "@/features/publishing/components/workspace/draft-reason-select"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { wikiEntryPath, wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { VersionFacts } from "@/features/publishing/components/setup/version-facts"
import { VersionMenuItem, VersionSheet, VERSION_STATES as STATES } from "@/components/version-sheet"

import { patchLabel } from "@/lib/patch-label"
import { PublishingFrame } from "./publishing-frame"

const api = createPublishingApi(backendRequest)
const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)
const heroForm = (heroId: string, revisionId: string) => `hero:${heroId}:${revisionId}`
const noSkills: Skill[] = []
/** Under the pinned header, in pixels: an editor that starts higher is partly behind it. */
const EDITOR_TOP = 120
const DRAFT_CAUSES = ["CONTENT_CORRECTION", "TRANSLATION", "VISUAL_UPDATE", "IMPORT_CORRECTION", "OTHER"] as const

/**
 * One hero, read as the Wiki shows it and changed in place. What is edited stays on this device until the bar at the
 * bottom keeps it as a draft or publishes it, so nothing has to be prepared before the first change.
 */
export function PublishingWorkspace({
  heroId,
  translationMode = false,
}: {
  heroId: string
  translationMode?: boolean
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const actor = useSession().actor
  const capabilities = actor?.capabilities ?? []
  const canWrite = capabilities.includes("hero:write")
  const canPublish = capabilities.includes("hero:publish")
  const { params: urlParams, update: updateLocation } = useHeroLocation()
  const requestedRevision = heroLocationId(urlParams.get("revision"))
  const [selectedId, setSelectedId] = useState(requestedRevision)
  const [editing, setEditing] = useState(false)
  const [profilePart, setProfilePart] = useState<ProfileEditorPart>("information")
  // What was clicked to open the editor, when it was less than the whole part: a field, or one skin.
  const [focus, setFocus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [reviewTarget, setReviewTarget] = useState<HeroReviewItem | null>(null)
  // What the capture panel last led the page to, while the page stays on that tab.
  const [capturePin, setCapturePin] = useState<{ tab: HeroContentTab; group: string } | null>(null)
  const [contentReveal, setContentReveal] = useState<{ section: Section; at: number } | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [publishFailure, setPublishFailure] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [reasonPicked, setReason] = useState<DraftReason | null>(null)
  const [formsOpen, setFormsOpen] = useState(false)
  const [openedWithoutRevision] = useState(!requestedRevision)
  const heroForms = useHeroForms(heroId)
  const editorRef = useRef<HTMLDivElement>(null)
  const sectionFormId = useId()
  const overview = usePublicationOverview()
  const displayLocale = useContentLocale()
  const location = readHeroLocation(urlParams, translationMode, displayLocale)
  const { view, section, targetLocale, sourceLocale } = location
  const setSection = (value: Section) =>
    updateLocation({ section: value, translationKey: null, translationField: null })
  const setContentLocale = (value: string) => updateLocation({ readLocale: value })
  const setTargetLocale = (value: string) => updateLocation({ target: value })
  const rulesets = useQuery({ queryKey: publishingKeys.rulesets, queryFn: api.rulesets })
  const regions = useQuery({ queryKey: publishingKeys.regions, queryFn: api.regions })
  const revisions = useQuery({
    queryKey: publishingKeys.revisions(heroId),
    queryFn: () => api.revisions(heroId),
  })
  const read = useQuery({
    queryKey: publishingKeys.preview(heroId, selectedId),
    queryFn: () => api.read(heroId, selectedId),
    enabled: !!selectedId,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })
  const initialCopy: HeroWorkingCopy = { content: read.data?.content ?? emptyHeroContent, notes: {} }
  const localDraft = useLocalDraft({
    form: heroForm(heroId, selectedId),
    initialValue: initialCopy,
    baseVersion: read.data?.revision.version ?? null,
    schema: heroWorkingSchema,
    enabled: !!selectedId && !!read.data && canWrite && read.data.revision.state !== "DISCARDED",
    hasConflict: heroWorkingConflict,
    merge: mergeHeroWorkingCopy,
  })
  const preview: Preview | null = read.data ? { ...read.data, content: localDraft.value.content } : null
  const dirty = new Set(dirtyHeroSections(localDraft.value, initialCopy))
  const note = localDraft.value.notes.HERO ?? ""
  const setNote = (value: string) => localDraft.update({ ...localDraft.value, notes: value ? { HERO: value } : {} })
  const revision = preview?.revision
  const statPatch = statPatchContext(
    overview.data?.variants ?? [],
    revision,
    heroLocationId(urlParams.get("atPatch")) || heroLocationId(urlParams.get("patch")) || null,
    preview?.content,
  )
  const statRules = useHeroStatRules()
  // One ruleset holds one draft: while there is one, changes go into it, also when they start from the published page.
  const openDraft = revisions.data?.find((row) => row.state === "DRAFT" && row.rulesetId === revision?.rulesetId)
  const onDraft = canWrite && revision?.state === "DRAFT"
  const editable = onDraft || (canWrite && revision?.state === "PUBLISHED" && !!revisions.data && !openDraft)
  const savedChanges = useQuery({
    queryKey: publishingKeys.draftChange(heroId, revision?.id, revision?.version),
    queryFn: () => api.draftChanges(heroId, revision!.id),
    enabled: onDraft,
    retry: false,
  })
  const savedSections = savedChanges.data ? savedHeroSections(savedChanges.data) : []
  const translating = view === "translations"
  const locale = translating ? targetLocale : location.readLocale
  const focusedProfile = !translating && section === "PROFILE"
  const editorLocale = locale
  const editorDisabled =
    !editable ||
    busy ||
    !localDraft.ready ||
    localDraft.invalid ||
    localDraft.conflict ||
    read.isFetching ||
    (translating && sourceLocale === locale)
  const sectionValue = focusedProfile
    ? replaceProfilePart(
        read.data?.content.PROFILE ?? null,
        preview?.content.PROFILE ?? null,
        profilePart,
        editorLocale,
      )
    : preview?.content[section]
  const sectionDirty = focusedProfile
    ? !sameHeroSection("PROFILE", sectionValue, read.data?.content.PROFILE)
    : dirty.has(section)
  const editorTitle =
    focusedProfile && profilePart === "lore" ? "Cốt truyện" : SECTIONS.find(([key]) => key === section)![2]
  const heroName =
    translatedText(preview?.content.PROFILE?.translations ?? [], location.readLocale, ["name"])?.name || "Hồ sơ tướng"
  // The capture panel can lead the page: picking a group or a part of a screenshot opens what it is the source of.
  const followCapture = (target: CaptureTarget) => {
    if (editing || view !== "overview") return
    setCapturePin(target.tab === "overview" ? { tab: target.tab, group: target.group } : null)
    updateLocation({
      tab: target.tab === "overview" ? null : target.tab,
      ...(target.skill ? { skill: target.skill } : {}),
      ...(target.skin ? { skin: target.skin } : {}),
    })
    setContentReveal(target.section ? { section: target.section, at: Date.now() } : null)
  }
  const captures = usePatchCaptureWorkspace({
    heroId,
    heroName: preview?.content.PROFILE ? heroName : "",
    patchCode: statPatch?.patchCode,
    skills: preview?.content.SKILLS?.skills ?? noSkills,
    locale: location.readLocale,
    ready: !!preview && !overview.isPending,
    focus: captureFocus({
      view,
      tab: location.tab,
      editing,
      section,
      skillKey: heroLocationId(urlParams.get("skill")),
      skills: preview?.content.SKILLS?.skills ?? noSkills,
      pinned: capturePin?.tab === location.tab ? capturePin.group : undefined,
    }),
    onNavigate: followCapture,
  })
  // Comparing two versions opens on request, or straight away when a link asks for a comparison.
  const [comparing, setComparing] = useState(() => !!urlParams.get("compare"))
  const publicationPatch = overview.data?.variants.find(
    (variant) => variant.id === revision?.effectiveFromPatchVariantId,
  )
  const blockers = preview
    ? publishBlockers({
        // A published version answers for its patch already; a change made for a later one names a published patch.
        revision: onDraft ? preview.revision : { ...preview.revision, cause: "CONTENT_CORRECTION" },
        content: preview.content,
        patch: publicationPatch,
        patchLoading: overview.isPending,
        observedStats: usesObservedStats(preview.content, publicationPatch),
        holdsForms: heroForms.data?.holder?.id === heroId,
      })
    : []

  // The address decides when it changes. A revision chosen on the page is put in the address right after; until it
  // arrives there, the old address must not take the choice back.
  const selectedNow = useEffectEvent(() => selectedId)
  useEffect(() => {
    if (requestedRevision === selectedNow()) return
    setSelectedId(requestedRevision)
    setEditing(false)
    setError("")
  }, [heroId, requestedRevision])
  const { order: patches } = useComingPatch()
  const patchesKnown = !overview.isPending
  useEffect(() => {
    if (!selectedId && !requestedRevision && revisions.data?.length && patchesKnown) {
      const published = revisions.data.filter((row) => row.state === "PUBLISHED")
      // What players have now, before a version already published for a patch still to come.
      const chosen =
        revisions.data.find((row) => row.state === "DRAFT") ??
        published.find((row) => !patches?.isLater(row.effectiveFromPatchVariantId)) ??
        published[0] ??
        revisions.data[0]
      if (chosen) {
        setSelectedId(chosen.id)
        updateLocation({ revision: chosen.id })
      }
    }
  }, [revisions.data, selectedId, requestedRevision, patches, patchesKnown, updateLocation])
  // An editor takes the place of what was read, so it is brought to the top of the page when it opened out of sight, and
  // what was clicked gets the caret.
  const clicked = useEffectEvent(() =>
    editorRef.current?.querySelector<HTMLElement>(
      `input[data-edit-field="${focus}"], [data-edit-field="${focus}"] :is(input, textarea, [contenteditable="true"])`,
    ),
  )
  useEffect(() => {
    const editor = editorRef.current
    if (!editing || !editor) return
    const field = clicked()
    ;(field ?? editor).focus({ preventScroll: true })
    const top = editor.getBoundingClientRect().top
    if (top < EDITOR_TOP || top > window.innerHeight / 2)
      (editor.closest("[data-hero-part]") ?? editor).scrollIntoView?.({ block: "start", behavior: "smooth" })
    field?.scrollIntoView?.({ block: "nearest" })
  }, [editing, section, profilePart, focus])
  useBeforeUnload((event) => {
    if (busy) {
      event.preventDefault()
      event.returnValue = ""
    }
  })

  /** Opens another form of the same hero; each form is a hero of its own, so its newest revision opens (ADR-024). */
  function switchForm(nextId: string, replace = false) {
    if (busy || nextId === heroId) return
    void navigate(heroPageLocation(nextId, switchHeroLocation(urlParams)), { preventScrollReset: true, replace })
  }
  // Opening the hero that holds forms lands on its default form, as the Wiki does. A link to one of its revisions, such
  // as the shared part's own page or a row of the readiness overview, still opens it.
  const defaultForm = defaultFormOf(heroForms.data, heroId)
  const openDefaultForm = useEffectEvent((formId: string) => switchForm(formId, true))
  useEffect(() => {
    if (openedWithoutRevision && defaultForm) openDefaultForm(defaultForm)
  }, [openedWithoutRevision, defaultForm])
  const formHolder = heroForms.data?.formKey ? heroForms.data.holder : null
  const formsOwner = formsOwnerOf(heroForms.data)
  const formSwitcher = (
    <HeroFormSwitcher heroId={heroId} locale={displayLocale} disabled={busy || !preview} onSelect={switchForm} />
  )
  const sharedPart = formHolder ? (
    <HeroSharedPart
      holder={formHolder}
      locale={location.readLocale}
      canWrite={canWrite}
      canPublish={canPublish}
      disabled={busy}
    />
  ) : null
  async function run(action: () => Promise<unknown>, success: string, onFailure: (message: string) => void = setError) {
    setBusy(true)
    setError("")
    try {
      await action()
      toast.success(success)
    } catch (failure) {
      onFailure(errorMessage(failure))
    }
    // A step that failed half way may still have made a draft or saved a part of it.
    try {
      await invalidateHeroCatalogs(queryClient)
      await queryClient.invalidateQueries({ queryKey: publishingKeys.comparisons(heroId) })
      await queryClient.invalidateQueries({ queryKey: publishingKeys.skillTexts(heroId) })
      await revisions.refetch()
    } finally {
      setBusy(false)
    }
  }
  async function openRevision(next: Revision) {
    const data = await api.read(next.heroId, next.id)
    queryClient.setQueryData(publishingKeys.preview(next.heroId, next.id), data)
    setSelectedId(next.id)
    updateLocation({ revision: next.id, compare: null, changes: null })
    setEditing(false)
  }
  function update(value: NonNullable<Content[Section]>) {
    localDraft.update({ ...localDraft.value, content: { ...localDraft.value.content, [section]: value } })
  }
  const keyOf = (revisionId: string) =>
    draftKey(actor?.issuer ?? "", actor?.subject ?? "", heroForm(heroId, revisionId))
  function showRevision(revisionId: string) {
    setSelectedId(revisionId)
    updateLocation({ revision: revisionId, compare: null, changes: null })
  }
  /** Goes to the open draft before a change; edits made here before it existed go along, unless it has its own. */
  async function enterDraft() {
    if (!openDraft || onDraft || !read.data) return
    if (localDraft.dirty)
      await carryHeroEdits({
        from: keyOf(selectedId),
        to: keyOf(openDraft.id),
        base: initialCopy,
        edited: localDraft.value,
        version: null,
      })
    showRevision(openDraft.id)
  }
  function editPart(next: Section, part: ProfileEditorPart = "information", at: string | null = null) {
    if (busy) return
    void enterDraft()
    // Closing the editor reopens the content page on the section that was edited.
    const tab = reviewTab(next)
    updateLocation({
      view: "overview",
      section: next,
      tab: tab === "overview" ? null : tab,
      translationKey: null,
      translationField: null,
    })
    setProfilePart(part)
    setFocus(at)
    setEditing(true)
    setError("")
  }
  function openTranslation(target: TranslationTarget) {
    if (busy) return
    void enterDraft()
    updateLocation({
      view: "translations",
      section: target.section,
      target: location.readLocale,
      source: target.sourceLocale,
      readLocale: location.readLocale,
      translationKey: target.key,
      translationField: target.field,
    })
    setEditing(false)
    setError("")
  }
  function switchView(next: HeroWorkspaceView) {
    if (busy) return
    updateLocation({
      view: next,
      ...(next === "translations" && !["PROFILE", "SKILLS", "SKINS"].includes(section) ? { section: "PROFILE" } : {}),
    })
    setEditing(false)
  }
  // A language's pencil opens translating into it, read beside another language the hero has.
  function translateInto(target: string) {
    if (busy) return
    void enterDraft()
    updateLocation({
      view: "translations",
      target,
      source: sourceLocale === target ? languageOptions.find((option) => option.value !== target)!.value : sourceLocale,
      ...(!["PROFILE", "SKILLS", "SKINS"].includes(section) ? { section: "PROFILE" } : {}),
      translationKey: null,
      translationField: null,
    })
    setEditing(false)
    setError("")
  }
  /** Puts the part being edited back as the version has it; the other parts keep their edits. */
  function undoPart() {
    localDraft.update({
      ...localDraft.value,
      content: {
        ...localDraft.value.content,
        [section]: focusedProfile
          ? replaceProfilePart(
              localDraft.value.content.PROFILE,
              read.data?.content.PROFILE ?? null,
              profilePart,
              editorLocale,
            )
          : structuredClone(read.data?.content[section]),
      },
    })
  }
  function dropEdits() {
    const { value, update: restore } = localDraft
    setEditing(false)
    setError("")
    void localDraft.discard()
    toast("Đã bỏ thay đổi", { action: { label: "Hoàn tác", onClick: () => restore(value) } })
  }
  const reason: DraftReason = reasonPicked ?? {
    cause: translating ? "TRANSLATION" : "CONTENT_CORRECTION",
    patchVariantId: null,
  }
  /** Everything edited here goes into the hero's draft, which is made now if there is none. */
  const sendEdits = (edited: Revision) =>
    sendHeroDraft({
      api,
      revision: edited,
      edited: localDraft.value,
      sections: [...dirty],
      reason,
      note,
      keyOf,
      onRead: (next) => {
        queryClient.setQueryData(publishingKeys.preview(heroId, next.revision.id), next)
        if (next.revision.id !== selectedId) showRevision(next.revision.id)
      },
    })
  function saveDraft() {
    if (!revision) return
    void run(async () => {
      await sendEdits(revision)
      setEditing(false)
    }, "Đã lưu nháp.")
  }
  function publishRevision() {
    if (!revision) return
    setPublishing(true)
    void run(
      async () => {
        const draft = await sendEdits(revision)
        const published = await api.publish(draft, note)
        await draftRepository.remove(keyOf(draft.id))
        await openRevision(published)
      },
      "Đã xuất bản.",
      setPublishFailure,
    ).finally(() => setPublishing(false))
  }
  /** Traits and tips are saved straight into a draft, so they need one before they can be edited. */
  async function prepareDraft() {
    if (!revision || busy) return false
    if (openDraft && !onDraft) {
      await enterDraft()
      return true
    }
    // Skills hold the traits, so what was changed in them goes first.
    if (onDraft && !dirty.has("SKILLS") && !dirty.has("PROFILE")) return true
    let made = false
    await run(
      async () => {
        await sendEdits(revision)
        made = true
      },
      onDraft ? "Đã lưu nháp." : "Đã mở bản nháp.",
    )
    return made
  }
  // A hero without the account's language opens in English before Vietnamese.
  const profileTranslations = read.data?.content.PROFILE?.translations
  const requestedReadLocale = urlParams.get("readLocale")
  useEffect(() => {
    const profileLocales = profileTranslations?.map((text) => text.locale)
    if (!profileLocales || requestedReadLocale || profileLocales.includes(location.readLocale)) return
    const fallback = ["en-US", "vi-VN"].find((code) => profileLocales.includes(code)) ?? profileLocales[0]
    if (fallback) updateLocation({ readLocale: fallback })
  }, [profileTranslations, requestedReadLocale, location.readLocale, updateLocation])
  // A draft at a later patch with the recorded numbers written into the skills; the rest is finished by hand.
  function draftSkillText(patchVariantId: string) {
    if (!revision) return
    void run(async () => {
      await openRevision((await api.skillTextDraft(revision, patchVariantId)).revision)
      updateLocation({ view: "overview", section: "SKILLS", tab: "skills" })
      setEditing(true)
    }, "Đã tạo bản nháp với số liệu mới.")
  }
  const canMoveBaseline =
    onDraft &&
    revision?.cause === "DATA_BASELINE" &&
    !revision.sourceRevisionId &&
    !revisions.data?.some((row) => row.state === "PUBLISHED" && row.rulesetId === revision.rulesetId)
  const canFork = revision?.state === "PUBLISHED" && canWrite && !openDraft
  const canRecordChanges =
    revision?.state === "PUBLISHED" &&
    revision.cause === "GAME_PATCH" &&
    !!revision.effectiveFromPatchVariantId &&
    capabilities.includes("patch:write")

  const patchLink = revision && publicationPatchLink(revision, publicationPatch)

  // A link from the overview of all heroes lands on the part to fix, once the draft is here to open it.
  const fix = urlParams.get("fix")
  const fixReady = !!fix && !!preview && !revisions.isPending && (!editable || localDraft.ready)
  // The link is followed once, when it becomes ready, as the page stands at that moment.
  const followFix = useEffectEvent(() => {
    updateLocation({ fix: null })
    if (fix === "PATCH") {
      if (canMoveBaseline) switchView("history")
    } else if (SECTIONS.some(([key]) => key === fix)) {
      if (editable) editPart(fix as Section)
      else setReviewTarget({ note: "", section: fix as Section })
    }
  })
  useEffect(() => {
    if (fixReady) followFix()
  }, [fixReady])

  async function discardDraft() {
    if (!revision) return
    const confirmed = await confirmAction({
      title: "Hủy bản nháp này?",
      description: "Bản đã xuất bản vẫn được giữ lại.",
      confirmLabel: "Hủy bản nháp",
      cancelLabel: "Giữ bản nháp",
    })
    if (!confirmed) return

    void run(async () => {
      const discarded = await api.discard(revision)
      await localDraft.discard()
      await openRevision(discarded)
    }, "Đã hủy bản nháp.")
  }

  const stickyRef = useRef<HTMLDivElement>(null)
  // The hero's header and tabs stay pinned, so another tab or hero opens at the top of its content, just under them.
  useContentTop(stickyRef, `${heroId}:${view}`, "after")
  // Going back to the list keeps what it was narrowed to.
  const listAddress = heroListLocation(urlParams)
  const chooseRevision = (next: string) => {
    showRevision(next)
    updateLocation({ translationKey: null, translationField: null })
    setEditing(false)
  }
  // The fields of the hero as a template for an AI assistant, and the way its answer comes back into the draft.
  const [aiTemplateOpen, setAiTemplateOpen] = useState(false)
  const heroCode = useHeroCode(heroId)
  const aiTemplateSheet = preview && revision && (
    <HeroAiTemplateSheet
      key={`${heroId}:${revision.id}`}
      open={aiTemplateOpen}
      onOpenChange={setAiTemplateOpen}
      content={preview.content}
      heroName={preview.content.PROFILE ? heroName : ""}
      heroCode={heroCode}
      locale={location.readLocale}
      writable={editable && localDraft.ready && !localDraft.invalid && !localDraft.conflict}
      draftAction={
        openDraft && !onDraft && canWrite
          ? { label: `Mở bản nháp #${openDraft.revisionNo}`, onSelect: () => void enterDraft() }
          : undefined
      }
      onApply={(content) => localDraft.update({ ...localDraft.value, content })}
    />
  )
  // The versions open from a row of the ⋯ menu, in a sheet of their own, so the header keeps one row of controls.
  const [versionsOpen, setVersionsOpen] = useState(false)
  const versionSheet = revision && (
    <VersionSheet
      open={versionsOpen}
      onOpenChange={setVersionsOpen}
      revision={revision}
      revisions={revisions.data}
      rulesets={rulesets.data}
      selectedId={selectedId}
      disabled={busy}
      onChoose={chooseRevision}
    />
  )
  const [changesOpen, setChangesOpen] = useState(false)
  const changesSheet = revision && editable && (
    <HeroChangesSheet
      key={revision.id}
      open={changesOpen}
      onOpenChange={setChangesOpen}
      draft={localDraft}
      disabled={busy}
      before={initialCopy}
      after={localDraft.value}
      saved={onDraft ? { changes: savedChanges.data, failed: savedChanges.isError } : undefined}
      locale={locale}
    />
  )
  const [languageOpen, setLanguageOpen] = useState(false)
  const languageRows: LanguageRow[] = languageOptions.map((option) => {
    const progress = preview ? translationStatus(preview.content, option.value) : undefined
    return {
      code: option.value,
      label: option.label,
      status: progress ? translationStatusLabel(progress) : undefined,
      done: progress?.completedFields,
      total: progress?.totalFields,
      complete: !!progress && progress.totalFields > 0 && !progress.missing.length,
    }
  })
  const readingIncomplete = languageRows.some((row) => row.code === location.readLocale && !row.complete && !!row.total)
  const languageSheet = preview && revision && !translating && (
    <LanguageSheet
      open={languageOpen}
      onOpenChange={setLanguageOpen}
      rows={languageRows}
      value={location.readLocale}
      onChange={setContentLocale}
      disabled={editing && section !== "SKILLS"}
      onEdit={translateInto}
      editLabel={(label) => `Dịch sang ${label}`}
      note={`Nội dung của bản #${revision.revisionNo}. Phần chưa dịch hiển thị bằng ngôn ngữ nguồn.`}
    />
  )
  const actionsMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Thao tác tướng"
          className="relative shrink-0 bg-background"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {/* What used to sit around the name: the version, the reading language and the original screenshots. */}
        {revision && <VersionMenuItem revision={revision} disabled={busy} onOpen={() => setVersionsOpen(true)} />}
        {preview && revision && !translating && (
          <LanguageMenuItem
            value={location.readLocale}
            incomplete={readingIncomplete}
            disabled={busy}
            onOpen={() => setLanguageOpen(true)}
          />
        )}
        <PatchCaptureMenuItem />
        {preview && revision && (
          <DropdownMenuItem disabled={busy} onSelect={() => setAiTemplateOpen(true)}>
            <Sparkles />
            Mẫu dữ liệu cho AI
          </DropdownMenuItem>
        )}
        {canPublish && formsOwner && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={busy} onSelect={() => setFormsOpen(true)}>
              <Layers />
              Dạng của tướng
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const editorActions = (
    <>
      {sectionDirty && (
        <Button type="button" variant="ghost" size="sm" disabled={editorDisabled} onClick={undoPart}>
          <Undo2 />
          Hoàn tác phần này
        </Button>
      )}
      <Button type="submit" form={sectionFormId} variant="outline" size="sm" disabled={editorDisabled}>
        <Check />
        Xong
      </Button>
    </>
  )
  // One editor at a time. On the content page it takes the place of the section it changes; translations keep it in
  // their own view.
  const editorPanel =
    preview && revision && (editing || translating) ? (
      <div
        ref={editorRef}
        tabIndex={-1}
        className="space-y-4 outline-none"
        role="region"
        aria-label="Chỉnh sửa nội dung"
      >
        {translating && (
          <fieldset disabled={busy} className="grid gap-4 admin-section py-4">
            <div className="min-w-0 space-y-2">
              <p className="type-label">Dịch sang</p>
              <HeroLanguagePicker
                label="Ngôn ngữ đích"
                locale={targetLocale}
                content={preview.content}
                revisionNo={revision.revisionNo}
                disabled={busy}
                onChange={setTargetLocale}
                compact={false}
              />
            </div>
            {sourceLocale === locale && (
              <p role="status" className="text-sm text-(--aov-warning) @min-[600px]:col-span-2">
                Chọn ngôn ngữ đích khác nguồn để bắt đầu biên dịch.
              </p>
            )}
          </fieldset>
        )}
        {translating && (
          <div className="flex gap-1 overflow-x-auto" aria-label="Các phần nội dung">
            {SECTIONS.filter(([key]) => ["PROFILE", "SKILLS", "SKINS"].includes(key)).map(([key, , label]) => (
              <Button
                key={key}
                type="button"
                disabled={busy}
                className="shrink-0"
                variant={section === key ? "secondary" : "ghost"}
                onClick={() => setSection(key)}
              >
                {label}
                {dirty.has(key) && <span className="size-1.5 rounded-full bg-(--aov-warning)" aria-label="Chưa lưu" />}
              </Button>
            ))}
          </div>
        )}
        <Box title={editorTitle} unframed={!translating}>
          <form
            id={sectionFormId}
            onSubmit={(event) => {
              event.preventDefault()
              setEditing(false)
            }}
          >
            <fieldset disabled={editorDisabled} className="min-w-0 space-y-5">
              {translating ? (
                <TranslationEditor
                  section={section as TranslatableSection}
                  value={
                    (preview.content[section] ?? emptySection(section, locale)) as NonNullable<
                      Content[TranslatableSection]
                    >
                  }
                  sourceLocale={sourceLocale}
                  targetLocale={locale}
                  onChange={update}
                  focusKey={urlParams.get("translationKey") ?? undefined}
                  focusField={
                    Object.hasOwn(translationFields, urlParams.get("translationField") ?? "")
                      ? (urlParams.get("translationField") as TranslationField)
                      : undefined
                  }
                  onClearFocus={() => updateLocation({ translationKey: null, translationField: null })}
                />
              ) : (
                <SectionEditor
                  sharedTitle={!!formHolder}
                  savedSkillKeys={new Set(read.data?.content.SKILLS?.skills.map((skill) => skill.skillKey) ?? [])}
                  savedSkinKeys={new Set(read.data?.content.SKINS?.skins.map((skin) => skin.skinKey) ?? [])}
                  focusSkinKey={section === "SKINS" ? focus : null}
                  statRules={statRules.data}
                  referenceError={statRules.isError}
                  skills={preview.content.SKILLS}
                  patchCode={statPatch?.patchCode}
                  section={section}
                  value={preview.content[section]}
                  locale={editorLocale}
                  profilePart={profilePart}
                  onChange={update}
                  heroId={heroId}
                  initialSkillKey={heroLocationId(urlParams.get("skill"))}
                  skillLayout={urlParams.get("skillLayout") === "flat" ? "flat" : "focus"}
                  onSkillLayoutChange={(layout) => updateLocation({ skillLayout: layout === "flat" ? "flat" : null })}
                  onSkillChange={(skill) => updateLocation({ skill })}
                  onBusyChange={setBusy}
                  reviewOpen={reviewOpen}
                  onReviewOpenChange={setReviewOpen}
                />
              )}
            </fieldset>
          </form>
        </Box>
      </div>
    ) : null

  const warning = localDraft.conflict || localDraft.invalid || !!localDraft.error
  const barState = warning
    ? "Cần xem lại bản sửa"
    : dirty.size
      ? `${dirty.size} phần chưa lưu`
      : savedSections.length
        ? `Bản nháp #${revision?.revisionNo}, đổi ${savedSections.length} phần`
        : `Bản nháp #${revision?.revisionNo}`
  const sendingOff = busy || !localDraft.ready || localDraft.invalid || localDraft.conflict || read.isFetching
  const draftBar =
    preview && revision && editable && (onDraft || dirty.size > 0 || warning) ? (
      <DraftBar
        state={barState}
        unsaved={dirty.size > 0}
        warning={warning}
        onDetails={() => setChangesOpen(true)}
        drop={
          dirty.size
            ? { label: "Bỏ", onClick: dropEdits }
            : { label: "Hủy bản nháp", onClick: () => void discardDraft() }
        }
        why={
          onDraft ? (
            <span className="truncate" title="Lý do của bản nháp">
              {revision.cause === "GAME_PATCH" && publicationPatch
                ? `Patch ${patchLabel(publicationPatch.patchCode)}`
                : CAUSE_NAMES[revision.cause]}
            </span>
          ) : (
            <DraftReasonSelect
              revision={revision}
              variants={overview.data?.variants ?? []}
              causes={DRAFT_CAUSES}
              value={reason}
              onChange={setReason}
              disabled={busy}
            />
          )
        }
        note={note}
        onNote={setNote}
        disabled={sendingOff}
      >
        <Button
          type="button"
          variant={canPublish ? "outline" : "default"}
          disabled={sendingOff || !dirty.size}
          onClick={saveDraft}
        >
          {busy && !publishing ? "Đang lưu…" : "Lưu nháp"}
        </Button>
        {canPublish && (
          <PublishButton
            busy={sendingOff}
            publishing={publishing}
            blockers={blockers}
            onFix={(blocker) => editPart(blocker.key as Section)}
            patch={patchLink && { ...patchLink, canPublish: capabilities.includes("patch:publish") }}
            onReloadPatch={
              onDraft && revision.effectiveFromPatchVariantId && !publicationPatch
                ? () => void overview.refetch()
                : undefined
            }
            reloadingPatch={overview.isFetching}
            failure={publishFailure}
            onDismissFailure={() => setPublishFailure("")}
            onPublish={publishRevision}
          />
        )}
      </DraftBar>
    ) : null

  return (
    <PublishingFrame
      footer={draftBar}
      revision={revision}
      captures={captures}
      heroContent={view === "overview" || translating ? preview?.content : undefined}
      className="@container mx-auto w-full max-w-6xl min-w-0"
    >
      <HeroNavigationGuard unsafe={busy} busy={busy} />
      {/* The header and the tab row stay at the top together while the page scrolls. */}
      <div ref={stickyRef} className="sticky top-0 z-20 -mx-1 bg-background px-1 pt-1 [overflow-anchor:none]">
        <header
          className="border-b"
          data-revision={selectedId}
          data-reading-locale={location.readLocale}
          data-reading-status={languageRows.find((row) => row.code === location.readLocale)?.status}
        >
          {/* One row at every width. The bar over a phone page already carries the name. */}
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="icon" asChild>
              <WayBackLink
                to={listAddress}
                data-way-back
                aria-label="Danh sách tướng"
                onClick={(event) => {
                  if (busy) event.preventDefault()
                }}
              >
                <ArrowLeft className="size-4" />
              </WayBackLink>
            </Button>
            <HeroAsset
              id={preview?.content.MEDIA_BINDINGS?.bindings.HEAD}
              alt={`Ảnh tướng ${heroName}`}
              className="size-8 shrink-0 rounded-full"
              frameAspectRatio={1}
            />
            <h2 className="max-w-60 min-w-0 truncate text-base font-semibold max-[899.98px]:sr-only">{heroName}</h2>
            {preview && (
              <HeroReviewNotice
                skills={preview.content.SKILLS?.skills ?? []}
                locale={location.readLocale}
                disabled={busy}
                onReview={
                  editable && !editorDisabled
                    ? () => {
                        editPart("SKILLS")
                        setReviewOpen(true)
                      }
                    : undefined
                }
                onNavigate={(item) => {
                  if (!item.section) return
                  setEditing(false)
                  setReviewTarget(item)
                  updateLocation({
                    view: "overview",
                    section: item.section,
                    tab: reviewTab(item.section),
                    skill: item.skillKey,
                  })
                }}
              />
            )}
            <EntryTabs
              label="Các phần của tướng"
              view={view === "history" ? "history" : "content"}
              busy={busy}
              onView={(next) => switchView(next === "history" ? "history" : "overview")}
            />
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {heroCode && (
                <Button variant="ghost" size="icon-sm" asChild>
                  <a
                    href={wikiPageUrl(WIKI_URL, wikiEntryPath("hero", heroCode), location.readLocale)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Xem trên Wiki"
                    title="Xem trên Wiki"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                </Button>
              )}
              {actionsMenu}
              {languageSheet}
              {versionSheet}
              {changesSheet}
              {aiTemplateSheet}
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 py-2 empty:hidden">
            {formSwitcher}
            {sharedPart}
          </div>
          {formsOwner && canPublish && (
            <HeroFormsDialog hero={formsOwner} open={formsOpen} onOpenChange={setFormsOpen} />
          )}
        </header>
      </div>
      {preview && revision && !editing && !translating && (
        <HeroComing
          heroId={heroId}
          holderId={formHolder?.id}
          revision={revision}
          revisions={revisions.data ?? []}
          locale={location.readLocale}
          onOpen={(id) => !busy && chooseRevision(id)}
        />
      )}
      {[rulesets.error, regions.error, revisions.error, read.error].filter(Boolean).map((failure, index) => (
        <p key={index} role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">
          {errorMessage(failure)}
        </p>
      ))}
      {error && (
        <div role="alert" className="space-y-1 rounded-xl border border-destructive/30 p-4 text-sm text-destructive">
          <p>{error}</p>
          {dirty.size > 0 && <p>Phần chưa lưu vẫn được giữ trên thiết bị này.</p>}
        </div>
      )}
      <>
        {(read.isFetching || revisions.isPending) && !preview && (
          <div
            role="status"
            className="flex min-h-48 items-center justify-center rounded-xl border bg-muted/20 text-sm text-muted-foreground"
          >
            Đang tải hồ sơ tướng…
          </div>
        )}
        {preview && revision && (
          <>
            {(rulesets.data?.length ?? 0) > 1 && (
              <p className="type-meta">
                {rulesets.data?.find((row) => row.id === revision.rulesetId)?.code ?? "Bộ quy tắc khác"}
              </p>
            )}
            <div
              role="tabpanel"
              id={`entry-${view === "history" ? "history" : "content"}`}
              className="min-w-0 space-y-5"
            >
              {view === "overview" && !editing && (
                <HeroSkillTextNotice
                  revision={revision}
                  skills={preview.content.SKILLS?.skills ?? []}
                  busy={busy}
                  onDraft={canFork ? draftSkillText : undefined}
                  openDraftNo={openDraft?.revisionNo}
                  onOpenDraft={openDraft ? () => void enterDraft() : undefined}
                />
              )}
              {view === "overview" && (
                <HeroContent
                  revision={revision}
                  sharedTitle={!!formHolder}
                  editing={
                    editing && editorPanel
                      ? { section, title: editorTitle, node: editorPanel, actions: editorActions }
                      : null
                  }
                  variantId={statPatch?.id}
                  statRules={statRules.data}
                  referenceError={statRules.isError}
                  patchCode={statPatch?.patchCode}
                  reviewTarget={reviewTarget}
                  onReviewShown={() => setReviewTarget(null)}
                  reveal={contentReveal}
                  content={preview.content}
                  locale={locale}
                  editable={canWrite && (editable || !!openDraft)}
                  busy={busy}
                  heroId={heroId}
                  selectedSkillKey={heroLocationId(urlParams.get("skill"))}
                  skillLayout={urlParams.get("skillLayout") === "flat" ? "flat" : "focus"}
                  onSkillLayoutChange={(layout) => updateLocation({ skillLayout: layout === "flat" ? "flat" : null })}
                  onSkillChange={(skill) => updateLocation({ skill })}
                  onTranslate={canWrite ? openTranslation : undefined}
                  canWrite={canWrite}
                  onPrepareDraft={prepareDraft}
                  onEdit={(next, part, at) => {
                    if (next === "PROFILE") {
                      const fields =
                        part === "lore"
                          ? (["lore"] as const)
                          : formHolder
                            ? (["name", "summary"] as const)
                            : (["name", "title", "summary"] as const)
                      const missing = missingTranslationFields(
                        preview.content.PROFILE?.translations ?? [],
                        location.readLocale,
                        fields,
                      )[0]
                      if (missing) return openTranslation({ ...missing, section: "PROFILE", key: "profile" })
                    }
                    editPart(next, part, at)
                  }}
                />
              )}
              {view === "history" && (
                // Where this version sits and how the hero changed: the version on screen with what can be done to it
                // as a whole, then the change notes patch by patch, then any two versions side by side.
                <div className="min-w-0 space-y-6">
                  <section className="space-y-4 rounded-xl border bg-muted/20 p-4" aria-label="Phiên bản đang mở">
                    <h2 className="type-section-title">Phiên bản đang mở</h2>
                    <VersionFacts
                      version={`Bản ${revision.revisionNo}, ${STATES[revision.state]}`}
                      cause={revision.cause}
                      patch={
                        publicationPatch
                          ? [publicationPatch.patchTitle, publicationPatch.patchCode]
                              .filter((part, index, parts) => part && parts.indexOf(part) === index)
                              .join(", ")
                          : "Chưa rõ patch"
                      }
                    />
                    {canMoveBaseline && (
                      <BaselineContextForm
                        revision={revision}
                        disabled={busy || !!dirty.size}
                        onBusyChange={setBusy}
                        onMove={async (next) => {
                          await openRevision(next)
                          await invalidateHeroCatalogs(queryClient)
                          await queryClient.invalidateQueries({ queryKey: publishingKeys.comparisons(heroId) })
                          await revisions.refetch()
                          toast.success("Đã đổi patch, giữ nguyên nội dung và ảnh.")
                        }}
                      />
                    )}
                    {canRecordChanges && <PatchChangeForm key={revision.id} revision={revision} locale={locale} />}
                  </section>
                  <HeroPatchTimeline
                    heroId={heroId}
                    revision={revision}
                    revisions={revisions.data ?? []}
                    content={preview.content}
                    locale={locale}
                    canRecord={capabilities.includes("patch:write")}
                  />
                  {/* Comparing is a tool for when it is needed: folded, it costs no scrolling past every picture. */}
                  <details
                    className="group rounded-xl border"
                    open={comparing}
                    onToggle={(event) => setComparing(event.currentTarget.open)}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                      <span className="grid gap-0.5">
                        <span className="type-section-title">So sánh hai bản</span>
                        <span className="type-meta">Chọn hai bản đã lưu để xem chỗ khác nhau.</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    {comparing && (
                      <div className="border-t px-4 pb-4">
                        <HeroRevisionHistory
                          heroId={heroId}
                          revision={revision}
                          revisions={revisions.data ?? []}
                          locale={locale}
                          content={preview.content}
                          disabled={busy}
                          onOpenRevision={(next) => void run(() => openRevision(next), "Đã mở phiên bản.")}
                        />
                      </div>
                    )}
                  </details>
                  <PublicSlugsPanel kind="hero" id={heroId} />
                </div>
              )}
              {view !== "overview" && editorPanel}
            </div>
          </>
        )}
      </>
    </PublishingFrame>
  )
}
