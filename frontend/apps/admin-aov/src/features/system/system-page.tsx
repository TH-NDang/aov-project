import { useEffect } from "react"
import { Navigate, useLocation, useNavigate, useParams } from "react-router"
import { useSession } from "@/app/auth/auth-gate"
import { SplitPage, useSplit } from "@/components/split-page"
import { StorageEntry } from "./storage-entry"
import { SYSTEM_PATH, STORAGE_PATH, userPath } from "./system-paths"
import { SystemList } from "./system-list"
import { UserEntry } from "./user-entry"

/** What keeps the site running: the room its files take, and the accounts of its people. */
export function SystemPage() {
  const { part, userId } = useParams()
  const { state, search } = useLocation()
  const navigate = useNavigate()
  const { root, split, fits } = useSplit()
  const readsStorage = !!useSession().actor?.capabilities.includes("catalog:read")
  const storage = part === "storage" && readsStorage
  const user = part === "users" ? userId : undefined
  const open = storage || !!user

  // Beside the list there is always something to read.
  useEffect(() => {
    if (!open && readsStorage && fits()) void navigate({ pathname: STORAGE_PATH, search }, { replace: true })
  }, [open, readsStorage, fits, navigate, search])
  const back = () =>
    (state as { fromList?: boolean } | null)?.fromList
      ? void navigate(-1)
      : void navigate({ pathname: SYSTEM_PATH, search }, { replace: true })

  return (
    <SplitPage
      root={root}
      split={split}
      title="Hệ thống"
      within={SYSTEM_PATH}
      listLabel="Dung lượng và người dùng"
      list={<SystemList current={storage ? STORAGE_PATH : user && userPath(user)} beside={split} />}
      open={open}
    >
      {storage && <StorageEntry onBack={back} />}
      {user && <UserEntry key={user} userId={user} onBack={back} />}
    </SplitPage>
  )
}

/** The old address of one account. */
export function MovedUser() {
  return <Navigate to={userPath(useParams().userId!)} replace />
}
