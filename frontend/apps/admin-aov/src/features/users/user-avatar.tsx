import { Avatar, AvatarFallback, AvatarImage } from "@aov/ui/components/avatar"

/** The picture of an account, or the first letters of its name. */
export function UserAvatar({ name, url, className }: { name: string; url: string | null; className: string }) {
  return (
    <Avatar className={className}>
      <AvatarImage src={url ?? undefined} alt="" referrerPolicy="no-referrer" />
      <AvatarFallback className="type-label">{name.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  )
}
