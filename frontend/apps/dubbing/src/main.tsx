import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@aov/ui/styles.css"
import "./app.css"
import { connectSheetHistory } from "@aov/ui/lib/sheet-history"
import { App } from "./app"
import { startTheme } from "./lib/theme"

startTheme()
// Before the router: going back on a phone closes a sheet first, and only then leaves the page.
connectSheetHistory()
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
