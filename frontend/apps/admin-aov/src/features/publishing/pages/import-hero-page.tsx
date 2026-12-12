import { useCallback, useState } from "react"
import { WayBackLink } from "@/components/way-back-link"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Page, PageHeader } from "@/components/page-header"
import { backendRequest } from "@/app/auth/session"
import { useSession } from "@/app/auth/auth-gate"
import { useBackgroundTasks } from "@/app/background-tasks"
import { errorMessage } from "@/lib/api/errors"
import { ImportContextPicker, type ImportContext } from "../components/import/import-context"
import { HeroImport, type ImportActivity } from "../components/import/hero-import"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { ImportJobHistory } from "../components/import/import-jobs"
import { ImportUploadRecovery } from "../components/import/import-upload-recovery"
const api = createPublishingApi(backendRequest)
export function ImportHeroWorkspace() {
  const [context, setContext] = useState<ImportContext | null>(null)
  const [locale, setLocale] = useState("vi-VN")
  const [busy, setBusy] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const { updateTask } = useBackgroundTasks()
  const canWrite = useSession().actor?.capabilities.includes("hero:write")
  const regions = useQuery({ queryKey: publishingKeys.regions, queryFn: api.regions, enabled: canWrite })
  const onActivityChange = useCallback(
    (activity: ImportActivity) => {
      if (activity.status === "idle") return
      updateTask({
        ...activity,
        status: activity.status,
        id: "hero-import",
        title: "Nhập tướng",
        path: "/hero/import",
      })
    },
    [updateTask],
  )
  return (
    <Page>
      <PageHeader
        title="Nhập tướng"
        actions={
          <Button asChild variant="outline">
            <WayBackLink to="/hero">
              <ArrowLeft className="size-4" />
              Danh sách tướng
            </WayBackLink>
          </Button>
        }
      />
      {!canWrite ? (
        <p>Bạn chưa có quyền nhập tướng.</p>
      ) : (
        <>
          {regions.error && (
            <p role="alert" className="text-destructive">
              {errorMessage(regions.error)}
            </p>
          )}
          <ImportUploadRecovery disabled={busy} onBusyChange={setRecovering} />
          <ImportContextPicker
            regions={regions.data ?? []}
            value={context}
            onChange={setContext}
            disabled={busy || recovering}
            locale={locale}
            onLocaleChange={setLocale}
          />
          <div inert={recovering}>
            <HeroImport
              key={`${context?.contextId}-${locale}`}
              context={context}
              locale={locale}
              onBusyChange={setBusy}
              onActivityChange={onActivityChange}
            />
          </div>
          <ImportJobHistory />
        </>
      )}
    </Page>
  )
}
