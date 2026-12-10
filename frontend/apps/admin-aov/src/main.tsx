import "./app/zod-config"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router"
import "@aov/ui/styles.css"
import "./app/admin-sections.css"
import { AppProviders } from "./app/providers"
import { initializeSession } from "./app/auth/session"
import { AuthGate } from "./app/auth/auth-gate"
import { ADMIN_RELEASES, AppFailed } from "./app/route-error"
import { isGoneFile, loadAnew } from "@aov/ui/lib/new-release"

const root = createRoot(document.getElementById("root")!)
async function bootstrap() {
  root.render(
    <AppProviders>
      <AuthGate>{null}</AuthGate>
    </AppProviders>,
  )
  await initializeSession()
  const router = await import("./app/router").then(
    (module) => module.router,
    (error: unknown) => {
      // The pages come in a file of their own, which a deploy after this page was fetched may have taken away.
      if (!(isGoneFile(error) && loadAnew(ADMIN_RELEASES))) {
        root.render(
          <AppProviders>
            <AppFailed error={error} />
          </AppProviders>,
        )
      }
      return null
    },
  )
  if (!router) return
  root.render(
    <StrictMode>
      <AppProviders>
        <AuthGate>
          <RouterProvider router={router} />
        </AuthGate>
      </AppProviders>
    </StrictMode>,
  )
}
void bootstrap()
