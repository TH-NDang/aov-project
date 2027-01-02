import { useState, type ReactNode } from "react"
import type { CommunityProfile } from "@aov/community-contracts"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { useSignedInAction } from "../../../components/community-signin"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { NominationForm, PageChannelForm, SUGGEST_REASON } from "./channel-suggest-forms"
import "./community-profile.css"

/**
 * Lets a reader tell the editors about a YouTube channel: another one of a page (`profile`), or that of somebody the site
 * has no page of, whom they name. Somebody they name who has a page after all is one press away from the first.
 */
export function SuggestChannelButton({
  profile,
  name,
  className = "cp-button",
  label,
  children,
}: {
  profile?: CommunityProfile
  /** The name to start a nomination with, such as one the reader looked for and did not find. */
  name?: string
  className?: string
  /** What the button does, where it only shows an icon. */
  label?: string
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const signedIn = useSignedInAction()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => signedIn(text(...SUGGEST_REASON), () => setOpen(true))}
      >
        {children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="cp-container cp-profile-dialog" showCloseButton={false}>
          <Suggestion profile={profile} name={name} />
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The open dialog; closing it forgets what was typed. */
function Suggestion({ profile, name }: { profile?: CommunityProfile; name?: string }) {
  const { text } = useStreamLocale()
  const [found, setFound] = useState<CommunityProfile | null>(null)
  const page = profile ?? found
  return (
    <>
      <div className="cp-profile-dialog-heading">
        <div>
          <DialogTitle>
            {page ? text("Góp ý kênh YouTube", "Suggest a YouTube channel") : text("Đề cử kênh", "Nominate a channel")}
          </DialogTitle>
          <DialogDescription>
            {page
              ? page.content?.name || page.code
              : text("Người chưa có trang trên AthaHub", "Somebody AthaHub has no page of yet")}
          </DialogDescription>
        </div>
        <DialogClose asChild>
          <button type="button" className="hub-icon-button" aria-label={text("Đóng", "Close")}>
            <StreamIcon name="close" size={16} />
          </button>
        </DialogClose>
      </div>
      {page ? <PageChannelForm profile={page} /> : <NominationForm firstName={name} onFound={setFound} />}
    </>
  )
}
