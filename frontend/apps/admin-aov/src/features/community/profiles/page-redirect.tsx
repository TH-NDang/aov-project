import { useQuery } from "@tanstack/react-query"
import { Navigate, useLocation, useParams } from "react-router"
import { ErrorState, LoadingState } from "@/components/query-state"
import { AccessGate, type Access } from "@/features/esports/pages/esports-shell"
import { pageApi, pageError, pageKeys } from "../api/page-api"
import { profilePath } from "../model/profile-lists"

/** `/pages/:id` names a profile without its kind; it goes on to the list that holds it, with the profile open. */
export function PageRedirect() {
  return <AccessGate>{(access) => <Redirect access={access} />}</AccessGate>
}

function Redirect({ access: { actorKey } }: { access: Access }) {
  const { pageId = "" } = useParams()
  const { search, state } = useLocation()
  const page = useQuery({ queryKey: pageKeys.page(actorKey, pageId), queryFn: () => pageApi.read(pageId) })
  if (page.data)
    return <Navigate replace to={profilePath(page.data.kind, pageId, new URLSearchParams(search))} state={state} />
  return page.isError ? (
    <ErrorState className="m-auto p-6" message={pageError(page.error)} onRetry={() => void page.refetch()} />
  ) : (
    <LoadingState className="m-auto">Đang mở hồ sơ…</LoadingState>
  )
}
