// Applies the stored theme before the first paint. A file rather than an inline script, so that the content security
// policy can refuse every inline script.
try {
  var t = localStorage.getItem("aov-admin-theme")
  var dark = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
  if (dark) document.documentElement.classList.add("dark")
  // Keeps the extension Dark Reader off a page that is dark already or whose theme was chosen here (@aov/ui/lib/dark-reader).
  if (dark || localStorage.getItem("aov-admin-theme-settled")) {
    var mark = document.createElement("meta")
    mark.name = "darkreader-lock"
    document.head.append(mark)
  }
} catch (e) {}
