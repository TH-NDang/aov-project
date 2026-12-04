import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { Page, PageHeader } from "@/components/page-header"
import { SearchField } from "@/components/search-field"
import { useSearchParam } from "@/hooks/use-search-param"
import { ContentCoverage } from "./content-coverage"
import { UiTextCoverage } from "./ui-text-coverage"

/**
 * What is still to translate, language by language: the published catalog text (heroes, the armory, terms), and the
 * interface words of the Wiki and Stream that the code holds. Each missing entry opens its editor in that language.
 */
export function TranslationsPage() {
  const [viewParam, setView] = useSearchParam("view", "content")
  const view = viewParam === "ui" ? "ui" : "content"
  const [query, setQuery] = useSearchParam("q")

  return (
    <Page>
      <PageHeader
        title="Bản dịch"
        description="Phần còn thiếu bản dịch, theo từng ngôn ngữ."
        search={
          <SearchField
            placement="header"
            shortcut
            value={query}
            onChange={setQuery}
            label={view === "ui" ? "Tìm chữ hoặc tệp" : "Tìm theo tên hoặc mã"}
            placeholder="Tìm"
          />
        }
      />
      <FilterTabs label="Phần cần dịch">
        <FilterTab active={view === "content"} onClick={() => setView(null)}>
          Nội dung
        </FilterTab>
        <FilterTab active={view === "ui"} onClick={() => setView("ui")}>
          Giao diện
        </FilterTab>
      </FilterTabs>
      {view === "ui" ? <UiTextCoverage query={query} /> : <ContentCoverage query={query} />}
    </Page>
  )
}
