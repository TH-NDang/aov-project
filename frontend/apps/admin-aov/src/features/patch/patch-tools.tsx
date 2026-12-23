import { useState } from "react"
import {
  CalendarClock,
  CircleCheck,
  Clapperboard,
  ClipboardCheck,
  FlaskConical,
  Globe2,
  Newspaper,
  Pencil,
  Shapes,
} from "lucide-react"
import { Link } from "react-router"
import { DropdownMenuItem, DropdownMenuSeparator } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { PatchMarketSchedule } from "@/features/publishing/components/setup/market-schedule"
import { PatchDataReview } from "@/features/publishing/components/setup/patch-data-review"
import { PatchTestServer } from "@/features/publishing/components/setup/patch-test-server"
import { PatchTitleForm } from "@/features/publishing/components/setup/patch-title-form"
import { PatchVideos } from "@/features/publishing/components/setup/patch-videos"
import { ReleasePlanEditor } from "@/features/publishing/components/setup/release-plan"
import { patchName } from "./patch-names"
import { ToolSheet } from "@/components/tool-sheet"

const TOOLS = {
  schedule: { label: "Lịch phát hành", Icon: CalendarClock },
  videos: { label: "Video", Icon: Clapperboard },
  test: { label: "Máy chủ thử nghiệm", Icon: FlaskConical },
  review: { label: "Kiểm tra dữ liệu", Icon: ClipboardCheck },
  title: { label: "Đổi tên patch", Icon: Pencil },
} as const
type Tool = keyof typeof TOOLS

/** What a patch needs once or twice, kept out of the way of its changes: each part opens over the page. */
export function PatchTools({
  variant,
  data,
  locale,
  onMarkets,
  onCreateRuleset,
}: {
  variant?: Variant
  data: PublicationOverview
  locale: string
  onMarkets: () => void
  /** Offered on a new database, which has no ruleset to hang a patch on. */
  onCreateRuleset?: () => void
}) {
  const [tool, setTool] = useState<Tool | null>(null)
  const canWrite = useSession().actor?.capabilities.includes("patch:write")
  const reviewed = variant?.dataReviewState === "COMPLETE"
  return (
    <>
      <PageActionsMenu label="Thiết lập patch">
        {variant && (
          <>
            {(Object.keys(TOOLS) as Tool[])
              .filter((key) => key !== "title" || canWrite)
              .map((key) => {
                const { label, Icon } = TOOLS[key]
                return (
                  <DropdownMenuItem key={key} onSelect={() => setTool(key)}>
                    <Icon aria-hidden /> {label}
                    {key === "review" && reviewed && (
                      <CircleCheck aria-label="Đã xong" className="ml-auto text-(--aov-success)" />
                    )}
                  </DropdownMenuItem>
                )
              })}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onSelect={onMarkets}>
          <Globe2 aria-hidden /> Thị trường
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/patch-watch">
            <Newspaper aria-hidden /> Bài cập nhật và nguồn
          </Link>
        </DropdownMenuItem>
        {onCreateRuleset && (
          <DropdownMenuItem onSelect={onCreateRuleset}>
            <Shapes aria-hidden /> Tạo bộ quy tắc mặc định
          </DropdownMenuItem>
        )}
      </PageActionsMenu>
      {variant && (
        <ToolSheet
          title={tool ? `${TOOLS[tool].label}, ${patchName(variant)}` : ""}
          open={!!tool}
          onClose={() => setTool(null)}
        >
          {tool === "schedule" && <Schedule variant={variant} data={data} locale={locale} />}
          {tool === "videos" && <PatchVideos variant={variant} data={data} />}
          {tool === "test" && <PatchTestServer key={variant.testOpenedOn ?? ""} variant={variant} data={data} />}
          {tool === "review" && <PatchDataReview variant={variant} />}
          {tool === "title" && <PatchTitleForm variant={variant} onDone={() => setTool(null)} />}
        </ToolSheet>
      )}
    </>
  )
}

function Schedule({ variant, data, locale }: { variant: Variant; data: PublicationOverview; locale: string }) {
  const canPublish = useSession().actor?.capabilities.includes("patch:publish")
  if (!canPublish || variant.status !== "PUBLISHED")
    return <PatchMarketSchedule variantId={variant.id} data={data} locale={locale} />
  // Saved releases re-key the plan, so it reads back what the server kept.
  const saved = data.releases
    .filter((release) => release.variantId === variant.id)
    .map((release) => [release.id, release.status, release.effectiveAt, release.effectiveOn].join(":"))
    .join("|")
  return <ReleasePlanEditor key={saved} variant={variant} data={data} />
}
