import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, UsersRound } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { ThemedLogoImg } from "@/components/themed-logo-img"
import { dateRange } from "@/features/esports/model/labels"
import { pageApi, pageKeys } from "../api/page-api"
import { profilePath } from "../model/profile-lists"
import { Section } from "./profile-form-primitives"

/** The teams whose roster names this person, each a way to the roster that says so. Nothing while none does. */
export function ProfileTeams({ pageId, actorKey }: { pageId: string; actorKey: string }) {
  const query = useQuery({ queryKey: pageKeys.teams(actorKey, pageId), queryFn: () => pageApi.teams(pageId) })
  if (query.isPending || query.data?.length === 0) return null
  return (
    <Section title="Đội">
      {query.isError ? (
        <p className="type-body text-destructive" role="alert">
          Chưa tải được đội tuyển.{" "}
          <Button type="button" variant="ghost" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {query.data.map(({ teamPageId, teamName, teamAvatarUrl, member }, index) => (
            <Link
              key={`${teamPageId}:${index}`}
              to={profilePath("TEAM", teamPageId, new URLSearchParams({ tab: "roster" }))}
              className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50"
            >
              <span className="flex size-10 shrink-0 items-center justify-center text-muted-foreground">
                <ThemedLogoImg
                  url={teamAvatarUrl}
                  className="size-full object-contain"
                  fallback={<UsersRound className="size-5" />}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="type-body block truncate">{teamName}</span>
                <span className="type-meta block">
                  <MetaFacts
                    look="chips"
                    facts={[
                      ...[member.role, ...(member.status ?? "").split(" · ")].map(
                        (value, at) => !!value && { key: `${at}`, value },
                      ),
                      (member.startsOn || member.endsOn) && {
                        key: "days",
                        value: dateRange(member.startsOn ?? undefined, member.endsOn ?? undefined),
                      },
                    ]}
                  />
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </Section>
  )
}
