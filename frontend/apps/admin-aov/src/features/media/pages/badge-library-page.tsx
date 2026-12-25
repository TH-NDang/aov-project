import { useEffect, useState } from "react"
import { FolderPlus, Plus } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { SplitPage, useSplit } from "@/components/split-page"
import { useContentLocale } from "@/features/publishing/api/publication-overview"
import { RulesetSelect } from "@/features/warehouse/components/list/ruleset-select"
import { useListSteps } from "@/hooks/use-list-steps"
import type { BadgeGroup } from "../api/skin-badge-groups-api"
import type { SkinBadgeRecord } from "../api/skin-badges-api"
import { useBadgeLibrary } from "../components/badges/badge-library"
import { BadgePane } from "../components/badges/badge-pane"
import { BadgeWall } from "../components/badges/badge-wall"
import { SkinBadgeEditor } from "../components/badges/skin-badge-editor"
import { SkinBadgeGroupEditor } from "../components/badges/skin-badge-group-editor"
import { useImageContext } from "../components/characters/character-image-context"
import { imageLink } from "../model/image-library"
import "./badge-library-page.css"

/** The tier and event badges of skins, by group, each beside the skins that wear it. */
export function BadgeLibraryPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const context = useImageContext()
  const locale = useContentLocale()
  const writable = !!useSession().actor?.capabilities.includes("hero:write")
  const { root, split, fits } = useSplit()
  const { badges, groups, listed } = useBadgeLibrary(context.rulesetId, locale, context.q)
  const [editing, setEditing] = useState<{ badge: SkinBadgeRecord | null; groupId?: string | null } | null>(null)
  const [group, setGroup] = useState<BadgeGroup | "new" | null>(null)

  const asked = params.get("badge") ?? ""
  const badge = badges.data?.find((candidate) => candidate.id === asked || candidate.code === asked)
  const { list, step, linkOf } = useListSteps<HTMLDivElement>(split && !!asked)
  const go = (id: string) => setParams((now) => imageLink(now, { badge: id }), { replace: true })

  // Beside the wall there is always a badge to read: the first one, until another is chosen.
  const first = groups.isPending ? undefined : listed.find((own) => own.badges.length)?.badges[0]?.id
  useEffect(() => {
    if (asked || !first || !fits()) return
    setParams((now) => imageLink(now, { badge: first }), { replace: true })
  }, [asked, first, fits, setParams])
  useEffect(() => {
    if (badge) linkOf(badge.id)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the wall as it stands.
  }, [badge?.id])

  const failed = context.rulesets.error ?? badges.error ?? groups.error
  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/skins"
      wideList
      actions={
        <>
          <RulesetSelect context={context} onChange={context.setRuleset} />
          {writable && (
            <PageActionsMenu label="Tạo nhãn và nhóm">
              <DropdownMenuItem onSelect={() => setEditing({ badge: null })}>
                <Plus /> Tạo nhãn
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setGroup("new")}>
                <FolderPlus /> Tạo nhóm
              </DropdownMenuItem>
            </PageActionsMenu>
          )}
        </>
      }
      listLabel="Bậc trang phục"
      list={
        <>
          <div className="blp-lead">
            <h2 className="type-section-title">Bậc trang phục</h2>
            <SearchField
              shortcut
              className="blp-search"
              label="Tìm nhãn hoặc nhóm"
              placeholder="Tìm nhãn hoặc nhóm"
              value={context.search}
              onChange={context.setSearch}
              onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
            />
          </div>
          {failed ? (
            <ErrorState
              className="p-6"
              error={failed}
              onRetry={() => void Promise.all([badges.refetch(), groups.refetch()])}
            />
          ) : badges.isPending || groups.isPending ? (
            <LoadingState className="p-6" />
          ) : !listed.length ? (
            <EmptyState className="p-6">{context.q ? "Không có nhãn nào khớp." : "Chưa có nhãn nào."}</EmptyState>
          ) : (
            <BadgeWall
              groups={listed}
              open={asked}
              beside={split}
              linkOf={(id) => imageLink(params, { badge: id }).toString()}
              onEditGroup={writable ? setGroup : undefined}
              onAdd={writable ? (groupId) => setEditing({ badge: null, groupId }) : undefined}
              list={list}
              onStep={step}
            />
          )}
        </>
      }
      open={!!asked}
    >
      {badge ? (
        <BadgePane
          key={badge.id}
          badge={badge}
          groups={groups.data?.filter((own) => own.id) ?? []}
          rulesetId={context.rulesetId}
          locale={locale}
          writable={writable}
          onEdit={() => setEditing({ badge })}
          onBack={() => (from?.fromList ? void navigate(-1) : go(""))}
        />
      ) : (
        asked &&
        (badges.isPending ? (
          <LoadingState className="m-auto" />
        ) : (
          <EmptyState className="m-auto">Không tìm thấy nhãn này</EmptyState>
        ))
      )}
      {editing && (
        <SkinBadgeEditor
          key={editing.badge?.id ?? `new:${editing.groupId}`}
          badge={editing.badge}
          initialGroupId={editing.groupId}
          locale={locale}
          onClose={() => setEditing(null)}
        />
      )}
      {group && (
        <SkinBadgeGroupEditor
          key={group === "new" ? "new" : group.id}
          group={group === "new" ? null : group}
          locale={locale}
          onClose={() => setGroup(null)}
        />
      )}
    </SplitPage>
  )
}
