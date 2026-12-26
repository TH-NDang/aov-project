import { fileURLToPath, URL } from "node:url"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": at("./src") } },
  // The program in dubbing/ hands the built screen out itself.
  build: { outDir: at("../../../dubbing/dub/web"), emptyOutDir: true },
  server: { proxy: { "/api": process.env.DUB_API || "http://127.0.0.1:8790" } },
})
