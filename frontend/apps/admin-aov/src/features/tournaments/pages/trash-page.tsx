import { ArrowLeft } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { PageHeader } from "@/components/page-header"
import { WayBackLink } from "@/components/way-back-link"
import { AccessGate, EsportsPage } from "@/features/esports/pages/esports-shell"
import { RecordTrash } from "../components/record-trash"
import "../model/tournament-styles"

/** Tournament records moved to the trash, of every kind, where they are restored; reached from the tournament hub. */
export function TournamentTrashPage() {
  return (
    <AccessGate>
      {(access) => (
        <EsportsPage>
          <PageHeader
            title="Thùng rác giải đấu"
            actions={
              <Button variant="ghost" asChild>
                <WayBackLink to="/tournaments">
                  <ArrowLeft className="size-4" />
                  Giải đấu
                </WayBackLink>
              </Button>
            }
          />
          <RecordTrash initialKind="tournaments" actorKey={access.actorKey} canWrite={access.canWrite} />
        </EsportsPage>
      )}
    </AccessGate>
  )
}
