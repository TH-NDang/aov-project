import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLocation } from "react-router"
import { Button } from "@aov/ui/components/button"
import { useSession } from "@/app/auth/auth-gate"
import { Page } from "@/components/page-header"
import { AccountSettings, SETTINGS_ANCHOR } from "./account-settings"
import { ProfileForm } from "./profile-form"
import { profileError, selfProfile, userKeys } from "./user-api"

/** The signed-in account in one place: who they are (saved with a button) and how the app reads for them. */
export function AccountPage() {
  const { actor } = useSession()
  const { hash } = useLocation()
  const [revision, setRevision] = useState(0)
  const query = useQuery({
    queryKey: userKeys.selfOf(actor?.issuer, actor?.subject),
    queryFn: ({ signal }) => selfProfile(signal),
    refetchInterval: 600000,
  })
  const loaded = query.isSuccess
  // Old links to the settings page land on the settings card; on a phone it sits below the profile.
  useEffect(() => {
    if (!loaded || hash !== `#${SETTINGS_ANCHOR}`) return
    const card = document.getElementById(SETTINGS_ANCHOR)
    const box = card?.getBoundingClientRect()
    if (card && box && (box.top < 0 || box.bottom > window.innerHeight)) card.scrollIntoView({ block: "start" })
  }, [loaded, hash])
  const settings = <AccountSettings profile={query} />
  return (
    <Page className="gap-0 p-0 md:p-0">
      {query.isPending ? (
        <p role="status" className="p-6">
          Đang tải hồ sơ…
        </p>
      ) : query.isError ? (
        <div className="mx-auto grid w-full max-w-xl gap-6 p-4 sm:p-6">
          <div role="alert" className="space-y-2">
            <p>{profileError(query.error)}</p>
            <Button onClick={() => void query.refetch()}>Thử lại</Button>
          </div>
        </div>
      ) : (
        <ProfileForm
          key={`${actor?.subject}-${revision}`}
          profile={query.data}
          aside={settings}
          onReload={() => {
            void query.refetch().then(() => setRevision((value) => value + 1))
          }}
        />
      )}
    </Page>
  )
}
