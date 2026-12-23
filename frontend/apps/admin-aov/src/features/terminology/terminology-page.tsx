import { useEffect, useRef } from "react"
import { Eye, Plus, Settings2 } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, LoadingState } from "@/components/query-state"
import { SplitPage, useSplit } from "@/components/split-page"
import { ToolSheet } from "@/components/tool-sheet"
import { useSearchParam } from "@/hooks/use-search-param"
import { randomId } from "@/lib/random-id"
import { GlossaryEntry } from "./glossary-entry"
import { GlossaryList, glossaryLink } from "./glossary-list"
import { entryKey, glossaryGroups } from "./glossary-model"
import { RecognitionRules } from "./recognition-rules"
import { TextTrial } from "./text-trial"
import { useGlossary } from "./use-glossary"

const NEW = "vi-VN"

/** The words of the game: the terms beside the one being worked on, and what heroes and items are also called. */
export function TerminologyPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const { root, split, fits } = useSplit()
  const glossary = useGlossary()
  const [query, setQuery] = useSearchParam("q")
  const [tab, setTab] = useSearchParam("tab")

  const { entities, settings, saved, pending, mayEdit, busy } = glossary
  // A description links to a term by its id alone.
  const asked = params.get("entry") ?? (params.get("term") ? `term:${params.get("term")}` : "")
  const entity = entities.find((candidate) => entryKey(candidate) === asked)
  const open = (entry: string) => setParams((now) => glossaryLink(now, entry), { replace: true })

  // Beside the list there is always an entry to read: the first one, until another is chosen.
  const top = pending
    ? undefined
    : glossaryGroups(entities, new Set(saved.keys()), query, "vi-VN", settings.fallbackLocale)[0]?.rows[0]
  const first = top && entryKey(top)
  useEffect(() => {
    if (asked || !first || !fits()) return
    setParams((now) => glossaryLink(now, first), { replace: true })
  }, [asked, first, fits, setParams])

  const added = useRef(false)
  const add = () => {
    const id = randomId()
    added.current = true
    glossary.put(`term:${id}`, {
      id,
      kind: "term",
      translations: [{ locale: NEW, name: "", aliases: [], description: "" }],
    })
    setParams(
      (now) => {
        const next = glossaryLink(now, `term:${id}`)
        next.delete("q")
        return next
      },
      { replace: split },
    )
  }
  return (
    <SplitPage
      root={root}
      split={split}
      title="Ngôn ngữ"
      within="/terminology"
      actions={
        <PageActionsMenu
          label="Tạo và thiết lập thuật ngữ"
          onCloseAutoFocus={(event) => {
            if (!added.current) return
            added.current = false
            event.preventDefault()
            root.current?.querySelector<HTMLElement>("[data-part-form] input")?.focus()
          }}
        >
          <DropdownMenuItem disabled={!mayEdit || busy} onSelect={add}>
            <Plus /> Tạo thuật ngữ
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTab("preview")}>
            <Eye /> Thử hiển thị
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setTab("settings")}>
            <Settings2 /> Thiết lập nhận diện
          </DropdownMenuItem>
        </PageActionsMenu>
      }
      listLabel="Danh sách thuật ngữ"
      list={<GlossaryList glossary={glossary} current={asked} beside={split} query={query} onQuery={setQuery} />}
      open={!!asked}
    >
      {entity ? (
        <GlossaryEntry
          key={asked}
          glossary={glossary}
          entity={entity}
          opened={params.get("locale") ?? ""}
          onBack={() => (from?.fromList ? void navigate(-1) : open(""))}
        />
      ) : (
        asked &&
        (pending ? (
          <LoadingState className="m-auto" />
        ) : (
          <EmptyState className="m-auto">Không tìm thấy mục này</EmptyState>
        ))
      )}
      <ToolSheet title="Thử hiển thị" open={tab === "preview"} onClose={() => setTab(null)}>
        <TextTrial />
      </ToolSheet>
      <ToolSheet title="Thiết lập nhận diện" open={tab === "settings"} onClose={() => setTab(null)}>
        {!pending && <RecognitionRules glossary={glossary} onDone={() => setTab(null)} />}
      </ToolSheet>
    </SplitPage>
  )
}
