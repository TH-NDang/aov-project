import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Pencil } from "lucide-react"
import type { ProfileKind } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { pageApi, pageKeys } from "../api/page-api"
import { PageReference } from "../components/page-reference"
import { PageSearchDialog } from "../components/page-search-dialog"
import { AddFact, Fact } from "@/components/fact-fields"

/** Another profile this one names, such as the organization that owns a team. */
export function FactPage({
  label,
  kind,
  value,
  actorKey,
  canCreate = true,
  onChange,
}: {
  label: string
  kind: ProfileKind
  value?: string | null
  actorKey: string
  canCreate?: boolean
  /** None for someone who may only read. */
  onChange?: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const page = useQuery({
    queryKey: pageKeys.page(actorKey, value),
    queryFn: () => pageApi.read(value!),
    enabled: !!value,
  })
  return (
    <Fact label={label}>
      {value ? (
        <>
          <PageReference id={value} label={page.data?.content?.name || "Xem hồ sơ"} />
          {page.data && !page.data.published && <span className="type-meta">Chưa xuất bản</span>}
          {onChange && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              aria-label={`Đổi ${label.toLowerCase()}`}
              title={`Đổi ${label.toLowerCase()}`}
              onClick={() => setOpen(true)}
            >
              <Pencil />
            </Button>
          )}
        </>
      ) : onChange ? (
        <AddFact label={label} text="Chọn" onClick={() => setOpen(true)} />
      ) : (
        <span className="text-muted-foreground">Chưa có</span>
      )}
      {onChange && (
        <PageSearchDialog
          open={open}
          onOpenChange={setOpen}
          label={label}
          kinds={[kind]}
          actorKey={actorKey}
          canCreate={canCreate}
          value={value}
          onSelect={(chosen) => onChange(chosen?.id ?? null)}
        />
      )}
    </Fact>
  )
}
