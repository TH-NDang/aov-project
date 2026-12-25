import { useEffect, useState, type ReactNode } from "react"
import { isRouteErrorResponse, Link, useRouteError } from "react-router"
import { TriangleAlert } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Spinner } from "@aov/ui/components/spinner"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@aov/ui/components/empty"
import { isGoneFile, loadAnew, mayLoadAnew } from "@aov/ui/lib/new-release"
import { productName } from "@aov/ui/lib/product-names"
import { errorMessage } from "@/lib/api/errors"

/** Where the tab notes the releases of Admin it has loaded the page anew for. */
export const ADMIN_RELEASES = "admin-releases"

/**
 * Where a file of the release the tab runs has left the server, a deploy came out after the tab opened: the page is
 * loaded anew once, which brings the files of the release now live. Says whether the page is leaving.
 */
export function useNewRelease(error: unknown) {
  const [leaving] = useState(() => isGoneFile(error) && mayLoadAnew(ADMIN_RELEASES))
  useEffect(() => {
    if (leaving) loadAnew(ADMIN_RELEASES)
  }, [leaving])
  return leaving
}

export function RouteError() {
  const error = useRouteError()
  const leaving = useNewRelease(error)
  if (leaving) return <NewReleaseLoading />
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : errorMessage(error)
  return (
    <PageFailed error={error} message={message}>
      <Button asChild>
        <Link to="/">Về Hôm nay</Link>
      </Button>
    </PageFailed>
  )
}

/** Shown where Admin itself could not start, outside the router. */
export function AppFailed({ error }: { error: unknown }) {
  return (
    <main className="flex min-h-svh items-center justify-center">
      <PageFailed error={error} message={errorMessage(error)} />
    </main>
  )
}

function PageFailed({ error, message, children }: { error: unknown; message: string; children?: ReactNode }) {
  const gone = isGoneFile(error)
  return (
    <Empty className="m-6 border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>{gone ? "Không tải được trang" : "Trang gặp lỗi"}</EmptyTitle>
        <EmptyDescription>
          {gone ? "Admin vừa cập nhật hoặc mạng chập chờn. Tải lại trang để tiếp tục." : message}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center">
        <Button variant="outline" onClick={() => window.location.reload()}>
          Tải lại trang
        </Button>
        {children}
      </EmptyContent>
    </Empty>
  )
}

function NewReleaseLoading() {
  return (
    <div className="flex min-h-[50svh] items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
      <Spinner /> Admin có bản mới, đang tải lại…
    </div>
  )
}

/** Shown while the first lazily loaded route resolves. */
export function AppLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center gap-2 text-sm text-muted-foreground">
      <Spinner /> Đang tải {productName("admin")}…
    </div>
  )
}
