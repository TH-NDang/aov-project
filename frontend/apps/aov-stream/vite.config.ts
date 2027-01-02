import { fontPreload } from "../../tooling/font-preload.mts"
import { seoShell } from "./seo-shell.mts"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath, URL } from "node:url"

const proxy = {
  "/api/community": { target: process.env.COMMUNITY_API_TARGET || "http://localhost:8082", changeOrigin: true },
  "/api/wiki": { target: process.env.WIKI_API_TARGET || "http://localhost:8080", changeOrigin: true },
  // The drawn pictures of shared links (ADR-104); a page without them shows its preview in words.
  "/share/": { target: process.env.SHARE_CARDS_TARGET || "http://localhost:8097", changeOrigin: true },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), fontPreload(), seoShell()],
  server: { proxy },
  preview: { proxy },
  // What every page needs is one script and one sheet, whatever else comes on demand. A chunk of its own would put the
  // sheets of what the parts share with it before all others, and the order decides between rules that are alike.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: "app", tags: ["$initial"] }] } } } },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
})
