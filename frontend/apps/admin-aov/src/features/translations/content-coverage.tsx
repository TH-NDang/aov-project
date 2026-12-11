import { useMemo, useRef } from "react"
import { Link } from "react-router"
import { ArrowRight } from "lucide-react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { Button } from "@aov/ui/components/button"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import { languageOptions } from "@/features/users/profile-preference-picker"
import { CoverageEmpty, CoverageSocket, CoverageTile, LanguagePlate } from "./coverage-parts"
import {
  AREA_GROUPS,
  areaOf,
  areaProgress,
  coverageLocales,
  editorLink,
  entryContext,
  fieldLabel,
  heroNames,
  matchesEntry,
  missingEntries,
  percent,
  TRANSLATION_AREAS,
  type MissingEntry,
} from "./translation-model"
import { useTranslationCoverage } from "./use-translations"
import "./content-coverage.css"

const SOURCE = "vi-VN"
const OFFERED = languageOptions.map((option) => option.value)

/** Published catalog text by language: a plate per language, the parts of the catalogs, and what each entry misses. */
export function ContentCoverage({ query }: { query: string }) {
  const coverage = useTranslationCoverage()
  const entries = useMemo(() => coverage.data?.entries ?? [], [coverage.data])
  const targets = coverageLocales(OFFERED, coverage.data).filter((locale) => locale !== SOURCE)
  const [languageParam, setLanguage] = useSearchParam("lang", "en-US")
  const locale = targets.includes(languageParam) ? languageParam : "en-US"
  const [areaParam, setArea] = useSearchParam("area")
  const area = TRANSLATION_AREAS.find((option) => option.key === areaParam)?.key ?? null
  const heroes = useMemo(() => heroNames(entries), [entries])
  const missing = useMemo(() => missingEntries(entries, area, locale), [entries, area, locale])
  const listed = useMemo(() => missing.filter(({ entry }) => matchesEntry(entry, query)), [missing, query])
  const { rows, loader } = useRevealedRows(listed, `${locale}|${area}|${query}`, 40)
  // The parts stay pinned beside the list on a wide screen, so another part or language opens the list at its top.
  const list = useRef<HTMLElement>(null)
  useContentTop(list, `${locale}|${area}`)

  if (coverage.isPending) return <p className="type-meta">Đang tải…</p>
  if (coverage.isError)
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 p-3 type-body text-destructive">
        {errorMessage(coverage.error)}
      </p>
    )

  const groups = Object.entries(AREA_GROUPS).map(([key, title]) => ({
    key,
    title,
    areas: TRANSLATION_AREAS.filter((option) => option.group === key),
  }))
  const missingIn = (key: (typeof TRANSLATION_AREAS)[number]["key"] | null) =>
    key === area ? missing.length : missingEntries(entries, key, locale).length

  return (
    <div className="trans-content">
      <section className="trans-languages" aria-label="Ngôn ngữ">
        {targets.map((code) => (
          <LanguagePlate
            key={code}
            locale={code}
            value={percent(areaProgress(entries, null, code))}
            missing={missingEntries(entries, null, code).length}
            unit="mục"
            active={code === locale}
            onSelect={() => setLanguage(code)}
          />
        ))}
      </section>

      <div className="trans-board">
        <nav className="trans-areas" aria-label="Phần nội dung">
          <CoverageTile
            icon={null}
            label="Tất cả"
            value={percent(areaProgress(entries, null, locale))}
            missing={missingIn(null)}
            active={area === null}
            look="rail"
            onSelect={() => setArea(null)}
          />
          {groups.map((group) => (
            <div key={group.key} className="trans-area-group" role="group" aria-label={group.title}>
              <p className="trans-area-group-title">{group.title}</p>
              {group.areas.map((option) => (
                <CoverageTile
                  key={option.key}
                  icon={option.icon}
                  label={option.label}
                  value={percent(areaProgress(entries, option.key, locale))}
                  missing={missingIn(option.key)}
                  active={area === option.key}
                  look="rail"
                  onSelect={() => setArea(area === option.key ? null : option.key)}
                />
              ))}
            </div>
          ))}
        </nav>

        <section ref={list} className="trans-missing" aria-labelledby="trans-missing-title">
          <h2 id="trans-missing-title" className="type-section-title">
            {area ? areaOf(area).label : "Còn thiếu"}
            <span className="trans-missing-count">{formatNumber(listed.length)}</span>
          </h2>
          {!listed.length && <CoverageEmpty>{query.trim() ? "Không có mục nào khớp." : "Đã dịch đủ."}</CoverageEmpty>}
          <ul className="trans-entries">
            {rows.map((row) => (
              <MissingRow
                key={`${row.entry.area}:${row.entry.ownerId}:${row.entry.partKey}`}
                row={row}
                locale={locale}
                heroes={heroes}
              />
            ))}
          </ul>
          <InfiniteScroll query={loader} label="Đang tải thêm" />
        </section>
      </div>
    </div>
  )
}

function MissingRow({
  row: { entry, fields },
  locale,
  heroes,
}: {
  row: MissingEntry
  locale: string
  heroes: ReadonlyMap<string, string>
}) {
  const kind = areaOf(entry.area)
  const context = entryContext(entry, heroes)
  return (
    <li className="trans-entry">
      <CoverageSocket icon={kind.icon} small />
      <div className="trans-entry-title">
        <p className="trans-entry-name">{entry.name}</p>
        <p className="type-meta">{context ? `${kind.label}: ${context}` : kind.label}</p>
      </div>
      <ul className="trans-entry-fields" aria-label="Phần còn thiếu">
        {fields.map((field) => (
          <li
            key={field.key}
            data-copied={field.copied || undefined}
            title={field.copied ? "Đang chép nguyên tiếng Việt" : undefined}
          >
            {fieldLabel(field.key)}
            {field.copied && <span className="trans-entry-copied"> (chép)</span>}
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" size="sm" className="trans-entry-open">
        <Link to={editorLink(entry, locale)}>
          Dịch <ArrowRight aria-hidden />
        </Link>
      </Button>
    </li>
  )
}
