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
  const [viewParam] = useSearchParam("view", "content")
  const view = viewParam === "ui" ? "ui" : "content"
  const [query, setQuery] = useSearchParam("q")

  return (
    <Page>
      <PageHeader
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
      {view === "ui" ? <UiTextCoverage query={query} /> : <ContentCoverage query={query} />}
    </Page>
  )
}
