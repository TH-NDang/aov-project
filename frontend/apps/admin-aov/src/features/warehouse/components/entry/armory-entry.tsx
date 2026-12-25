import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Copy, ExternalLink, GitCompareArrows, MoreHorizontal } from "lucide-react"
import { useSearchParams } from "react-router"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { wikiEntryPath, wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { useSession } from "@/app/auth/auth-gate"
import { EntryPage } from "@/components/entry-page"
import { EntryTabs, type EntryView } from "@/components/entry-tabs"
import { ErrorState, LoadingState } from "@/components/query-state"
import { VersionMenuItem, VersionSheet } from "@/components/version-sheet"
import type { Armory } from "../../api/use-armory"
import type { ArmoryEdits } from "../../api/use-armory-edits"
import { useWarehouseRevisions, warehouseApi, warehouseKeys } from "../../api/warehouse-api"
import type { ArmoryPart } from "../../model/armory-check"
import { WIKI_KINDS } from "../../model/armory-kinds"
import { isOnlyComing, type ArmoryRow } from "../../model/armory-list"
import { armoryLink } from "../../model/armory-location"
import { ComingStrip } from "../../../patch/coming-strip"
import { isAhead } from "../../model/catalog-versions"
import { CatalogChangeBadges } from "../history/catalog-changes"
import { WarehouseDraftChanges } from "../history/warehouse-draft-changes"
import { EntryBar } from "./entry-bar"
import { EntryContent } from "./entry-content"
import { EntryHistory } from "./entry-history"
import "./armory-entry.css"

const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)

/**
 * One item, enchantment, arcana or spell, read as a page and changed where it stands. What is changed stays here until
 * the bar at the bottom keeps it as a draft or publishes it.
 */
export function ArmoryEntry<K extends WarehouseKind>({
  armory,
  row,
  edits,
  onBack,
}: {
  armory: Armory<K>
  row: ArmoryRow<K>
  edits: ArmoryEdits<K>
  onBack: () => void
}) {
  const { kind, locale, variants, coming } = armory
  const { id, code } = row.entry
  const [params, setParams] = useSearchParams()
  const capabilities = useSession().actor?.capabilities ?? []
  const may = (action: "write" | "publish") => capabilities.includes(`${WIKI_KINDS[kind]}:${action}`)
  const [view, setView] = useState<EntryView>("content")
  const [part, setPart] = useState<ArmoryPart | null>(null)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [changesOpen, setChangesOpen] = useState(false)
  // The version players have beside the one a later patch brings, read change by change.
  const [comparing, setComparing] = useState(false)
  // Another version than the one being worked on, opened to read.
  const [older, setOlder] = useState("")
  const versions = useWarehouseRevisions(kind, id)
  const past = useQuery({
    queryKey: warehouseKeys.revision(kind, id, older),
    queryFn: () => warehouseApi.read(kind, id, older),
    enabled: !!older,
  })

  const stored = edits.edits.get(id)?.entry ?? row.entry
  const shown = older ? past.data : row.entry
  const { revision } = shown ?? row.entry
  const canWrite = may("write") && !older && !edits.busy && !row.locked
  const change = (patch: Partial<WarehouseContents[K]>) =>
    edits.change(stored, { content: { ...row.entry.content, ...patch } })
  const openRevision = (next: string) => {
    setPart(null)
    setOlder(next === row.entry.revision.id ? "" : next)
  }
  /** Reads the entry as a later patch leaves it; with no patch named, as players have it now. */
  const openAt = (patch: string) => {
    setPart(null)
    setOlder("")
    setParams((now) => armoryLink(now, { patch }), { replace: true })
  }
  const draft = stored.revision.state === "DRAFT"
  // A first draft has no page on the Wiki yet.
  const onWiki =
    (revision.state === "PUBLISHED" || revision.sourceRevisionId) &&
    wikiPageUrl(WIKI_URL, wikiEntryPath(WIKI_KINDS[kind], code), locale)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Đã sao chép ${code}`)
    } catch {
      toast.error("Trình duyệt chặn sao chép.")
    }
  }

  let body: ReactNode
  if (!shown)
    body = past.error ? (
      <ErrorState error={past.error} onRetry={() => void past.refetch()} />
    ) : (
      <LoadingState>Đang mở phiên bản…</LoadingState>
    )
  else if (view === "history")
    body = (
      <EntryHistory
        kind={kind}
        entry={shown}
        variants={variants}
        locale={locale}
        canPublish={may("publish")}
        onNotes={canWrite ? (notes) => change({ notes } as Partial<WarehouseContents[K]>) : undefined}
        onOpenRevision={openRevision}
      />
    )
  else
    body = (
      <EntryContent
        armory={armory}
        entry={shown}
        name={row.name}
        part={part}
        onPart={setPart}
        onChange={canWrite ? change : undefined}
        before={row.ahead && !older ? row.other?.content : undefined}
        unsaved={row.unsaved}
        language={params.get("language") ?? ""}
        onLanguage={(language) => setParams((now) => armoryLink(now, { language }), { replace: true })}
      />
    )
  return (
    <>
      <EntryPage
        name={row.name}
        role="tabpanel"
        id={`entry-${view}`}
        onBack={onBack}
        tabs={<EntryTabs label="Các phần của mục đang mở" view={view} busy={edits.busy} onView={setView} />}
        actions={
          <>
            {onWiki && (
              <Button variant="ghost" size="icon-sm" className="etp-wide" asChild>
                <a href={onWiki} target="_blank" rel="noreferrer" aria-label="Xem trên Wiki" title="Xem trên Wiki">
                  <ExternalLink />
                </a>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon-sm" aria-label="Thêm thao tác" title="Thêm thao tác">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {onWiki && (
                  <DropdownMenuItem asChild>
                    <a href={onWiki} target="_blank" rel="noreferrer">
                      <ExternalLink /> Xem trên Wiki
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => void copyCode()}>
                  <Copy /> Sao chép mã
                </DropdownMenuItem>
                <VersionMenuItem revision={revision} disabled={edits.busy} onOpen={() => setVersionsOpen(true)} />
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
        strip={
          coming &&
          row.coming && (
            <ComingStrip
              patch={coming}
              title={isOnlyComing(row) ? `Chỉ có ở ${coming.noun}` : `Ở ${coming.noun}`}
              ahead={row.ahead}
              onAhead={row.other ? (ahead) => !edits.busy && openAt(ahead ? coming.id : "") : undefined}
              badges={<CatalogChangeBadges kinds={row.coming.kinds} />}
              summary={row.coming.summary}
              locale={row.coming.locale}
              note={
                row.locked &&
                `Đang sửa ở ${row.ahead ? "bản đang chơi" : coming.noun}. Xong bản đó mới sửa được bản này.`
              }
            >
              {row.other && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setComparing(true)}>
                  <GitCompareArrows /> So hai bản
                </Button>
              )}
            </ComingStrip>
          )
        }
        notice={
          older && (
            <>
              Đang xem bản #{revision.revisionNo}, không sửa được.
              <Button type="button" variant="outline" size="sm" onClick={() => setOlder("")}>
                Về bản đang làm
              </Button>
            </>
          )
        }
        bar={
          !older &&
          !row.locked &&
          may("write") && (
            <EntryBar
              kind={kind}
              entry={stored}
              edits={edits}
              items={kind === "items" ? armory.rows.map((other) => other.entry as never) : []}
              variants={variants}
              canPublish={may("publish")}
              onFix={(next) => {
                setView("content")
                setPart(next)
              }}
              onDetails={() => setChangesOpen(true)}
              onSent={(sent) => {
                // A change made for a later patch leaves what players have as it is, so the page follows the change.
                const ahead = !!armory.order && isAhead(sent, armory.order)
                if (ahead !== row.ahead) openAt((ahead && sent.revision.effectiveFromPatchVariantId) || "")
              }}
            />
          )
        }
      >
        {body}
      </EntryPage>
      <VersionSheet
        open={versionsOpen}
        onOpenChange={setVersionsOpen}
        revision={revision}
        revisions={versions.data?.filter((version) => version.rulesetId === revision.rulesetId)}
        selectedId={older || revision.id}
        disabled={edits.busy}
        onChoose={openRevision}
      />
      <WarehouseDraftChanges
        open={changesOpen}
        onOpenChange={setChangesOpen}
        kind={kind}
        entryId={id}
        name={row.name}
        // What was typed over the published version is read against that version; a draft against what it was made from.
        sourceRevisionId={draft ? stored.revision.sourceRevisionId : stored.revision.id}
        content={row.entry.content}
        locale={locale}
      />
      {coming && row.other && (
        <WarehouseDraftChanges
          open={comparing}
          onOpenChange={setComparing}
          kind={kind}
          entryId={id}
          name={row.name}
          against={`Từ bản đang chơi sang ${coming.noun}.`}
          sourceRevisionId={(row.ahead ? row.other : row.entry).revision.id}
          content={(row.ahead ? row.entry : row.other).content}
          locale={locale}
        />
      )}
    </>
  )
}
