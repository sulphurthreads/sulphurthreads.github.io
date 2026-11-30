// Fills the current SulphurUI version from version.json. Static text stays as the fallback.
(function () {
  fetch("version.json".replace(/^/, (document.currentScript && document.currentScript.src || "").replace(/[^\/]*$/, "")), { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.version) return;
      document.querySelectorAll("[data-sui-version]").forEach(function (el) { el.textContent = el.getAttribute("data-sui-prefix") === "v" ? "v" + d.version : d.version; });
      document.querySelectorAll("input[data-sui-version-input]").forEach(function (el) {
        if (el.dataset.touched === "1" || el.value !== el.defaultValue) return;
        el.value = d.version; el.defaultValue = d.version;
      });
    }).catch(function () {});
  document.addEventListener("input", function (e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-sui-version-input")) e.target.dataset.touched = "1";
  });
})();
