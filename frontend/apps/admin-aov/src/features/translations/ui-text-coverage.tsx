import { useMemo } from "react"
import { ExternalLink } from "lucide-react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import { CoverageEmpty, CoverageTile, LanguagePlate } from "./coverage-parts"
import { percent } from "./translation-model"
import {
  matchesPhrase,
  UI_TEXT_PARTS,
  uiTextFileLabel,
  uiTextPhrases,
  uiTextSource,
  uiTextSummary,
  type UiTextPhrase,
} from "./ui-text-model"
import { useUiTextCatalog } from "./use-translations"
import "./ui-text-coverage.css"

/**
 * The words of the Wiki and Stream interface, read from the code this Admin was built from: which have English beside
 * them, and where each one without is written. The interface comes in Vietnamese and English only.
 */
export function UiTextCoverage({ query }: { query: string }) {
  const catalog = useUiTextCatalog(true)
  const phrases = useMemo(() => (catalog.data ? uiTextPhrases(catalog.data) : []), [catalog.data])
  const summary = useMemo(() => uiTextSummary(phrases), [phrases])
  const [partParam, setPart] = useSearchParam("part")
  const part = UI_TEXT_PARTS.find((option) => option.key === partParam)?.key ?? null
  const [showParam, setShow] = useSearchParam("show", "missing")
  const showAll = showParam === "all"
  const inPart = useMemo(() => phrases.filter((phrase) => !part || phrase.part === part), [phrases, part])
  const matching = useMemo(() => inPart.filter((phrase) => matchesPhrase(phrase, query)), [inPart, query])
  const listed = useMemo(
    () => (showAll ? matching : matching.filter((phrase) => phrase.english === null)),
    [matching, showAll],
  )
  const { rows, loader } = useRevealedRows(listed, `${part}|${showAll}|${query}`, 60)

  if (catalog.isPending) return <p className="type-meta">Đang đọc mã…</p>
  if (catalog.isError)
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 p-3 type-body text-destructive">
        {errorMessage(catalog.error)}
      </p>
    )

  const done = summary.reduce((sum, entry) => sum + entry.done, 0)
  const total = summary.reduce((sum, entry) => sum + entry.total, 0)
  const without = matching.filter((phrase) => phrase.english === null).length

  return (
    <div className="trans-ui">
      <div className="trans-ui-top">
        <LanguagePlate locale="en-US" value={percent({ done, total })} missing={total - done} unit="chữ" />
        <nav className="trans-ui-parts" aria-label="Phần giao diện">
          {summary.map((entry) => (
            <CoverageTile
              key={entry.key}
              icon={entry.icon}
              label={entry.label}
              value={percent(entry)}
              missing={entry.total - entry.done}
              active={part === entry.key}
              look="chip"
              onSelect={() => setPart(part === entry.key ? null : entry.key)}
            />
          ))}
        </nav>
      </div>
      <p className="type-meta">Giao diện có tiếng Việt và tiếng Anh. Chữ mới thiếu tiếng Anh sẽ bị CI chặn.</p>

      <FilterTabs label="Chữ giao diện">
        <FilterTab active={!showAll} count={without} onClick={() => setShow(null)}>
          Thiếu tiếng Anh
        </FilterTab>
        <FilterTab active={showAll} count={matching.length} onClick={() => setShow("all")}>
          Tất cả
        </FilterTab>
      </FilterTabs>

      {!listed.length && (
        <CoverageEmpty>{query.trim() ? "Không có chữ nào khớp." : "Đã có tiếng Anh đủ."}</CoverageEmpty>
      )}
      <ul className="trans-phrases">
        {rows.map((phrase, index) => (
          // One line can hold the same words twice, so the place in the list keeps the key apart.
          <PhraseRow key={`${phrase.file}:${phrase.line}:${index}`} phrase={phrase} />
        ))}
      </ul>
      <InfiniteScroll query={loader} label="Đang tải thêm" />
      <p className="type-meta">{formatNumber(total)} chữ, đọc từ mã lúc Admin được dựng.</p>
    </div>
  )
}

function PhraseRow({ phrase }: { phrase: UiTextPhrase }) {
  return (
    <li className="trans-phrase">
      <p className="trans-phrase-vi" lang="vi">
        {phrase.vietnamese}
      </p>
      {phrase.english === null ? (
        <p className="trans-phrase-en" data-missing>
          Chưa có tiếng Anh
        </p>
      ) : (
        <p className="trans-phrase-en" lang="en">
          {phrase.english}
        </p>
      )}
      <a className="trans-phrase-source" href={uiTextSource(phrase)} target="_blank" rel="noreferrer">
        <span>
          {uiTextFileLabel(phrase.file)}:{phrase.line}
        </span>
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      </a>
    </li>
  )
}
