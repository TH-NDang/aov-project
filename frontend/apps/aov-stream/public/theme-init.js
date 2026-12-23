// Applies a stored light/dark choice before the first paint; otherwise the system preference decides. A file rather
// than an inline script, so that the content security policy can refuse every inline script.
try {
  const theme = localStorage.getItem("aov-stream-theme")
  const chosen = theme === "light" || theme === "dark"
  if (chosen) document.documentElement.dataset.theme = theme
  // Keeps the extension Dark Reader off a page that is dark already or whose theme was chosen here (@aov/ui/lib/dark-reader).
  const dark = chosen ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches
  if (dark || localStorage.getItem("aov-stream-theme-settled")) {
    const mark = document.createElement("meta")
    mark.name = "darkreader-lock"
    document.head.append(mark)
  }
} catch {}
