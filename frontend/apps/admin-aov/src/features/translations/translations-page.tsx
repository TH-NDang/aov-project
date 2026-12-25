import { useMemo, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSession } from "@/app/auth/auth-gate"
import { NativeSelect } from "@/components/native-select"
import { PartedHead } from "@/components/parted-head"
import { SearchField } from "@/components/search-field"
import { UnsavedFoot } from "@/components/unsaved-foot"
import { useSaveKeys } from "@/hooks/use-save-keys"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import { AdminReferenceProvider } from "@/features/terminology/catalog"
import { catalogLanguageName } from "@/features/terminology/catalog-languages"
import { languageOptions } from "@/features/users/profile-preference-picker"
import { AreaList } from "./area-list"
import { TranslationFileButtons } from "./translation-file-buttons"
import { TranslationRows } from "./translation-rows"
import { translationApi, translationKeys } from "./translation-api"
import {
  coverageLocales,
  entryContext,
  ownerNames,
  matchesEntry,
  missingEntries,
  TRANSLATION_AREAS,
  type CoverageEntry,
  type TranslationArea,
} from "./translation-model"
import { useTypedTexts } from "./use-typed-texts"
import "./translations-page.css"

const SOURCE = "vi-VN"
const OFFERED = languageOptions.map((option) => option.value)
const NO_ENTRIES: CoverageEntry[] = []
const DOMAIN: Record<TranslationArea, string> = {
  HERO_PROFILE: "hero",
  HERO_SKILL: "hero",
  HERO_SKIN: "hero",
  ITEM: "item",
  ARCANA: "arcana",
  ENCHANTMENT: "enchantment",
  SPELL: "spell",
  TERM: "hero",
  GAME_MODE: "gamemode",
}

/**
 * Published catalog text that a language still lacks, one part of the catalogs at a time: the Vietnamese on the left and
 * a box for the translation beside it. What is typed is saved together, each owner as one version.
 */
export function TranslationsPage() {
  const coverage = useQuery({
    queryKey: translationKeys.coverage,
    queryFn: ({ signal }) => translationApi.coverage(signal),
    staleTime: 60_000,
  })
  const edits = useTypedTexts(coverage.data)
  const entries = coverage.data?.entries ?? NO_ENTRIES
  const [query, setQuery] = useSearchParam("q")
  const [languageParam, setLanguage] = useSearchParam("lang", "en-US")
  const [areaParam, setArea] = useSearchParam("area")
  const pane = useRef<HTMLDivElement>(null)

  const targets = coverageLocales(OFFERED, coverage.data).filter((locale) => locale !== SOURCE)
  const locale = targets.includes(languageParam) ? languageParam : "en-US"
  const missing = useMemo(() => missingEntries(entries, null, locale), [entries, locale])
  const counts = useMemo(() => {
    const byArea = new Map<TranslationArea, number>()
    for (const { entry } of missing) byArea.set(entry.area, (byArea.get(entry.area) ?? 0) + 1)
    return byArea
  }, [missing])
  const area =
    TRANSLATION_AREAS.find(({ key }) => key === areaParam)?.key ??
    TRANSLATION_AREAS.find(({ key }) => counts.has(key))?.key ??
    "HERO_SKIN"
  const owners = useMemo(() => ownerNames(entries), [entries])
  const listed = useMemo(
    () => missing.filter(({ entry }) => entry.area === area && matchesEntry(entry, query, entryContext(entry, owners))),
    [missing, area, query, owners],
  )
  const capabilities = useSession().actor?.capabilities ?? []
  const may = ["write", "publish"].every((action) => capabilities.includes(`${DOMAIN[area]}:${action}`))
  useSaveKeys({ ready: edits.ready.length > 0, saving: edits.saving, save: edits.save }, pane, "[data-translate]")

  /** Another part or language starts at the top of its list. */
  const pick = (choose: () => void) => {
    choose()
    pane.current?.scrollTo({ top: 0 })
  }
  const left = (code: string) => missingEntries(entries, null, code).length

  return (
    <div className="trn">
      <PartedHead title="Ngôn ngữ" within="/translations">
        <SearchField
          shortcut
          className="trn-search"
          label="Tìm theo tên, tướng hoặc chế độ"
          placeholder="Tìm…"
          value={query}
          onChange={setQuery}
        />
      </PartedHead>
      <div className="trn-panes">
        <aside className="trn-side">
          <NativeSelect
            aria-label="Dịch sang"
            className="w-full"
            value={locale}
            onChange={(event) => pick(() => setLanguage(event.target.value))}
          >
            {targets.map((code) => (
              <option key={code} value={code}>
                {catalogLanguageName(code)}
                {coverage.data && `, ${left(code) ? formatNumber(left(code)) : "đủ"}`}
              </option>
            ))}
          </NativeSelect>
          <AreaList counts={counts} area={area} onPick={(next) => pick(() => setArea(next))} />
          {coverage.data && (
            <TranslationFileButtons
              coverage={coverage.data}
              locale={locale}
              targets={targets}
              edits={edits}
              onLanguage={(next) => pick(() => setLanguage(next))}
            />
          )}
        </aside>
        <div className="trn-work">
          <div ref={pane} className="trn-list">
            {coverage.isPending ? (
              <p className="trn-note type-meta">Đang tải…</p>
            ) : coverage.isError ? (
              <p role="alert" className="trn-note type-body text-destructive">
                {errorMessage(coverage.error)}
              </p>
            ) : (
              <AdminReferenceProvider locale={SOURCE}>
                {!may && <p className="trn-note type-meta">Tài khoản chưa có quyền sửa phần này.</p>}
                <TranslationRows
                  rows={listed}
                  scope={`${locale}|${area}|${query}`}
                  locale={locale}
                  owners={owners}
                  edits={edits}
                  disabled={!may}
                  searching={!!query.trim()}
                />
              </AdminReferenceProvider>
            )}
          </div>
          <UnsavedFoot
            label="Bản dịch chưa lưu"
            unit="bản dịch"
            count={edits.typed.size}
            waiting={edits.waiting}
            main="Đăng"
            progress={edits.progress}
            saving={edits.saving}
            onSave={edits.save}
            onDrop={edits.drop}
          />
        </div>
      </div>
    </div>
  )
}
