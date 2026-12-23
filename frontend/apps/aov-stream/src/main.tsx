import { StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { relaySilentLogin } from "@aov/ui/lib/public-auth"
import { unstable_HistoryRouter as HistoryRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { connectStoredAnswers } from "@aov/ui/lib/stored-answers"
import { connectSheetHistory } from "@aov/ui/lib/sheet-history"
import { onForcedDark } from "@aov/ui/lib/forced-dark"
import { LocaleProvider } from "@aov/ui/hooks/use-locale-text"
import { TooltipProvider } from "@aov/ui/components/tooltip"
import { useStreamLocale } from "./components/stream-locale"
import { appliedTheme, setStreamTheme } from "./components/stream-theme"
import { pageHistory } from "./lib/page-history"
import "./stream.css"
import App from "./App"

const queryClient = new QueryClient()
// A query opts in through `meta: { storedAnswer: "stream-…@1" }` to keep its last answer for the next visit. Only
// answers that no longer change belong there, such as a finished tournament; never live scores or a reader's own data.
connectStoredAnswers(queryClient)

/** Gives the shared components Stream's language, and follows the reader when they switch. */
function StreamLocale({ children }: { children: ReactNode }) {
  return <LocaleProvider locale={useStreamLocale().languageTag}>{children}</LocaleProvider>
}
if (!relaySilentLogin(import.meta.env.BASE_URL)) {
  onForcedDark(
    () => appliedTheme() === "light",
    () => setStreamTheme("dark"),
  )
  // Before the router is made: Back from a sheet open on a phone closes the sheet, and the router never hears it.
  connectSheetHistory()
  // One entry of the history for each page read, so Back leaves a page in one step (lib/page-history.ts).
  const history = pageHistory()
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <HistoryRouter history={history} basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
        <QueryClientProvider client={queryClient}>
          <StreamLocale>
            {/* Tooltips of the page share one wait: after the first, the next one shows at once. */}
            <TooltipProvider delayDuration={250} skipDelayDuration={400}>
              <App />
            </TooltipProvider>
          </StreamLocale>
        </QueryClientProvider>
      </HistoryRouter>
    </StrictMode>,
  )
}
