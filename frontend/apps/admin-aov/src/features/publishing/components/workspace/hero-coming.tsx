import { useQuery } from "@tanstack/react-query"
import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { ComingStrip } from "@/features/patch/coming-strip"
import { useComingPatch } from "@/features/patch/use-coming-patch"
import type { Revision } from "@/lib/hero-types"
import { heroChangesOptions } from "../../api/hero-changes-api"
import { heroChangeKind } from "../../model/hero-list"
import { ChangeKindBadge } from "../patch-changes/hero-change-badges"

/** What the patch still to come does to the hero, with a switch where both versions of the hero are on record. */
export function HeroComing({
  heroId,
  holderId,
  revision,
  revisions,
  locale,
  onOpen,
}: {
  heroId: string
  /** The hero this one is a form of: a change to the part they share is recorded there. */
  holderId?: string
  revision: Revision
  revisions: readonly Revision[]
  locale: string
  onOpen: (revisionId: string) => void
}) {
  const { order, coming } = useComingPatch()
  const changes = useQuery(heroChangesOptions(coming?.id ?? "", locale)).data
  if (!order || !coming) return null
  const change =
    changes?.find((set) => set.heroId === heroId) ?? changes?.find((set) => !!holderId && set.heroId === holderId)
  const isAhead = (version: Revision) => order.isLater(version.effectiveFromPatchVariantId)
  // The server lists the versions newest first.
  const own = revisions.filter((version) => version.rulesetId === revision.rulesetId && version.state !== "DISCARDED")
  const ahead = own.find(isAhead)
  const live = own.find((version) => !isAhead(version) && version.state === "PUBLISHED")
  if (!change && !ahead) return null
  const kind = change ? heroChangeKind(change) : live ? undefined : "RELEASE"
  return (
    <ComingStrip
      patch={coming}
      title={ahead && !live ? `Chỉ có ở ${coming.noun}` : `Ở ${coming.noun}`}
      ahead={isAhead(revision)}
      onAhead={ahead && live ? (next) => onOpen((next ? ahead : live).id) : undefined}
      badges={kind && <ChangeKindBadge kind={kind} />}
      summary={change?.summary}
      locale={change?.actualLocale}
    >
      {change && (
        <Button variant="ghost" size="sm" asChild>
          <Link to={`/game-configuration?${new URLSearchParams({ patch: coming.id, hero: change.heroId })}`}>
            Xem từng thay đổi <ArrowUpRight />
          </Link>
        </Button>
      )}
    </ComingStrip>
  )
}
