import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { relaySilentLogin } from "@aov/ui/lib/public-auth"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { connectStoredAnswers } from "@aov/ui/lib/stored-answers"
import { connectSheetHistory } from "@aov/ui/lib/sheet-history"
import { SheetPhoneSideProvider } from "@aov/ui/components/sheet"
import { sizeReferenceIcons } from "@aov/ui/components/entity-reference-icon"
import "./wiki.css"
import App from "./App"
import { WikiContextProvider } from "./context/wiki-context"
import { WikiRouter } from "./context/wiki-address"
import { captureArrival } from "./lib/arrival"
import { capturePrerenderedPage } from "./lib/prerendered-page"
import { placeReader, readerDevice, unclearRegion } from "./lib/reader-home"
import { readerRegion } from "./lib/reader-region-api"
import { resizedImageUrl } from "@aov/ui/lib/sized-image"

const queryClient = new QueryClient()
// Catalog queries that opt in through their meta keep their last answer in the browser for the next visit.
connectStoredAnswers(queryClient)
// Before the app replaces the static page, which names the hero a hero page is about.
capturePrerenderedPage()
// Reference icons in rich text are drawn at most 44 pixels wide; one shared copy covers them on sharp screens too.
sizeReferenceIcons((url) => resizedImageUrl(url, 96))

function start() {
  captureArrival()
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <WikiRouter>
          <WikiContextProvider>
            {/* On a phone the side sheets rise from the bottom: a grabber, a pull down or a tap above closes them. */}
            <SheetPhoneSideProvider side="bottom">
              <App />
            </SheetPhoneSideProvider>
          </WikiContextProvider>
        </WikiRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

if (!relaySilentLogin()) {
  // Before the router is made: Back from a sheet open on a phone closes the sheet, and the router never hears it.
  connectSheetHistory()
  // The static page stays up for the moment the answer takes; no other reader waits.
  if (unclearRegion(readerDevice())) void readerRegion().then(placeReader).then(start)
  else start()
}
