// Sends a reader from an address of the Wiki that moved (ADR-039) to the same page in a language: the one the old
// address asked for with ?locale=, else the one the reader picked or read last, else the page's default, and then a
// note in the session lets the app open it in the reader's own language instead (src/lib/arrival.ts). The page lists
// its addresses by language in data-targets and the default language in data-default; other query parameters and the
// hash stay. A file rather than an inline script, so that the content security policy can refuse every inline script.
;(function () {
  var script = document.currentScript
  if (!script) return
  var targets = JSON.parse(script.dataset.targets || "{}")
  var params = new URLSearchParams(location.search)
  var saved
  try {
    var last = JSON.parse(localStorage.getItem("aov-wiki:browsing:v1") || "{}")
    saved = targets[last.picked] ? last.picked : last.locale
  } catch (error) {
    saved = undefined
  }
  var asked = params.get("locale")
  var locale = targets[asked] ? asked : targets[saved] ? saved : script.dataset.default
  var target = targets[locale]
  if (!target) return
  if (!targets[asked] && !targets[saved]) {
    try {
      // A reader from a page of this site is not one a link brought.
      if (document.referrer.indexOf(location.origin + "/") !== 0) sessionStorage.setItem("aov-wiki:unasked", "1")
    } catch (error) {
      // The page opens in its default language.
    }
  }
  params.delete("locale")
  var query = params.toString()
  location.replace(target + (query ? "?" + query : "") + location.hash)
})()
