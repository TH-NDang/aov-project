import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { CalendarCog, Layers, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { useSession } from "@/app/auth/auth-gate"
import { ActionStrip } from "@/components/action-strip"
import { publishingKeys } from "@/lib/api/publishing-api"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { CreateRegion } from "@/features/publishing/components/setup/context-setup"
import { MarketBadge } from "@/features/publishing/components/setup/market-badge"
import {
  ConfirmRelease,
  ConfirmReleases,
  MarketSchedule,
  type MarketMode,
} from "@/features/publishing/components/setup/market-schedule"
import { patchName } from "./patch-names"
import { ToolSheet } from "@/components/tool-sheet"

/** Which season and patch each market plays, with its own schedule one step away. */
export function MarketsSheet({
  open,
  onClose,
  data,
  variant,
  locale,
}: {
  open: boolean
  onClose: () => void
  data: PublicationOverview
  variant?: Variant
  locale: string
}) {
  const client = useQueryClient()
  const canCreate = useSession().actor?.capabilities.includes("region:admin") ?? false
  const [creating, setCreating] = useState(false)
  const [market, setMarket] = useState<{ id: string; mode: MarketMode } | null>(null)
  return (
    <>
      <ToolSheet title="Thị trường" open={open} onClose={onClose}>
        <MarketList
          data={data}
          seasonId={variant?.seasonId ?? ""}
          variantId={variant?.id ?? ""}
          onOpenMarket={(id, mode) => setMarket({ id, mode })}
          onCreate={canCreate ? () => setCreating(true) : undefined}
        />
      </ToolSheet>
      <ToolSheet title="Thêm thị trường" open={creating} onClose={() => setCreating(false)}>
        <CreateRegion
          onDone={async (id) => {
            setCreating(false)
            await Promise.all(
              [publishingKeys.overview, publishingKeys.regions, publishingKeys.allAuthoringContexts].map((queryKey) =>
                client.invalidateQueries({ queryKey }),
              ),
            )
            setMarket({ id, mode: "season" })
          }}
        />
      </ToolSheet>
      <MarketSchedule
        marketId={market?.id ?? null}
        initialMode={market?.mode}
        suggestedSeason={data.seasons.find((season) => season.id === variant?.seasonId)}
        suggestedPatch={variant}
        data={data}
        locale={locale}
        onClose={() => setMarket(null)}
      />
    </>
  )
}

/** Markets that publish the wiki, grouped by ruleset only when more than one ruleset exists. */
function MarketList({
  data,
  onOpenMarket,
  onCreate,
  seasonId,
  variantId,
}: {
  data: PublicationOverview
  onOpenMarket: (id: string, mode: MarketMode) => void
  onCreate?: () => void
  seasonId: string
  variantId: string
}) {
  const capabilities = useSession().actor?.capabilities ?? []
  const grouped = data.rulesets.length > 1
  const groups = [...data.rulesets, { id: "", code: "Chưa gán bộ quy tắc", description: null }]
    .map((rule) => ({
      rule,
      markets: data.markets.filter((m) => (m.currentRulesetId ?? "") === rule.id),
    }))
    .filter((group) => group.markets.length || (grouped && group.rule.id))
  const row = (m: PublicationOverview["markets"][number]) => {
    const season = data.seasons.find((s) => s.id === m.currentSeasonId)
    const release = data.releases.find((r) => r.id === m.currentReleaseId)
    const pendingAll = data.releases.filter(
      (r) =>
        r.regionId === m.id &&
        r.phase === "AWAITING_CONFIRMATION" &&
        data.variants.some((v) => v.id === r.variantId && v.rulesetId === m.currentRulesetId),
    )
    const pending = pendingAll[0]
    const waiting = data.variants.find((v) => v.id === pending?.variantId)
    const patchRecord = data.releases.find((r) => r.regionId === m.id && r.variantId === variantId)
    const variant = data.variants.find((v) => v.id === release?.variantId)
    return (
      <li
        key={m.id}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 @xl/markets:grid-cols-[minmax(8rem,1fr)_minmax(12rem,1.5fr)_auto]"
      >
        <div className="flex flex-col items-start gap-1">
          <MarketBadge code={m.code} name={m.displayName} showName />
          {!m.available && <span className="type-meta">Chưa mở trên Wiki</span>}
        </div>
        <dl className="col-span-2 row-start-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 @xl/markets:col-span-1 @xl/markets:col-start-2 @xl/markets:row-start-1">
          <div className="flex items-baseline gap-1.5">
            <dt className="type-meta">Mùa hiện tại</dt>
            <dd className="type-body">{season?.displayName ?? "—"}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="type-meta">Patch hiện tại</dt>
            <dd className="type-body break-all">{variant ? patchName(variant) : "—"}</dd>
          </div>
        </dl>
        <ActionStrip
          aria-label={`Phiên bản cho ${m.displayName}`}
          className="col-span-full @xl/markets:col-span-1 @xl/markets:col-start-3 @xl/markets:row-start-1 @xl/markets:justify-self-end"
        >
          {(["season", "patch"] as const).map((mode) => {
            const isSeason = mode === "season"
            const Icon = isSeason ? CalendarCog : Layers
            const action = capabilities.includes(isSeason ? "patch:write" : "patch:publish")
              ? m.available
                ? "Gán"
                : "Ghi lịch"
              : "Xem"
            const label = `${action} ${isSeason ? "mùa" : "patch"}`
            const selected = isSeason ? seasonId : variantId
            const recorded = isSeason
              ? data.seasonSchedules?.some((s) => s.seasonId === selected && s.regionId === m.id)
              : !!patchRecord
            return (
              <div key={mode} className="grid justify-items-start gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`${label} cho ${m.displayName}`}
                  aria-haspopup="dialog"
                  onClick={() => onOpenMarket(m.id, mode)}
                >
                  <Icon aria-hidden className="size-4" /> {label}
                </Button>
                {selected && (
                  <span className="type-meta pl-1">
                    {!isSeason && patchRecord?.status === "CANCELLED"
                      ? "Lịch đã hủy"
                      : recorded
                        ? "Đã ghi lịch"
                        : "Chưa ghi lịch"}
                  </span>
                )}
              </div>
            )
          })}
        </ActionStrip>
        {pending && m.available && (
          <div className="col-span-full flex flex-wrap items-center gap-2 type-meta">
            {pendingAll.length > 1 ? (
              <>
                Chờ xác nhận {pendingAll.length} bản cập nhật
                <ConfirmReleases releases={pendingAll} data={data} />
              </>
            ) : (
              <>
                Chờ xác nhận {waiting && patchName(waiting)}
                <ConfirmRelease id={pending.id} />
              </>
            )}
          </div>
        )}
      </li>
    )
  }
  return (
    <section className="@container/markets min-w-0 space-y-4 pt-4" aria-label="Thị trường">
      {onCreate && (
        <Button size="sm" variant="outline" onClick={onCreate}>
          <Plus aria-hidden /> Thêm thị trường
        </Button>
      )}
      {groups.map(({ rule, markets }) => (
        <div key={rule.id || "none"}>
          {grouped && <h3 className="type-label text-muted-foreground">{rule.code}</h3>}
          {markets.length ? (
            <ul className="divide-y border-y">{markets.map(row)}</ul>
          ) : (
            <p className="py-3 type-meta">Chưa có thị trường áp dụng.</p>
          )}
        </div>
      ))}
      {!data.markets.length && <p className="type-meta">Chưa có thị trường trong danh mục.</p>}
    </section>
  )
}
