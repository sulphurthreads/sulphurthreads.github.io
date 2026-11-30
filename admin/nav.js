// Shared admin header badges. Reports tab: count of status=new bug reports.
// Feedback tab: feedback newer than the last id seen on the feedback page.
// Any failure hides the badge; never throws into the page.
(function () {
  "use strict";
  var KEY = "sulphurAdminKey", SEEN = "sulphurFeedbackSeenId";
  var onPages = /pages\.dev$/.test(location.hostname) || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  var base = onPages ? "" : "https://sulphur-addons.pages.dev";
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function show(id, n) {
    var el = document.getElementById(id); if (!el) return;
    if (n > 0) { el.textContent = n > 99 ? "99+" : String(n); el.hidden = false; } else el.hidden = true;
  }
  window.SuiAdminNav = {
    markFeedbackSeen: function (id) { try { localStorage.setItem(SEEN, String(id || 0)); } catch (e) {} show("adm-badge-fb", 0); },
    refresh: function (key) {
      key = key || get(KEY); if (!key) return;
      try {
        fetch(base + "/api/admin/reports?status=new", { headers: { Authorization: "Bearer " + key }, cache: "no-store" })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (d) { var n = 0; (d.counts || []).forEach(function (c) { if (c.status === "new") n += c.n; }); show("adm-badge-rep", n); })
          .catch(function () { show("adm-badge-rep", 0); });
        var seen = parseInt(get(SEEN), 10);
        if (isNaN(seen)) { show("adm-badge-fb", 0); return; }   // feedback page never opened: no baseline yet
        fetch(base + "/api/feedback-report?count=1&since=" + seen + "&key=" + encodeURIComponent(key), { cache: "no-store" })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (d) { show("adm-badge-fb", d.new_since || 0); })
          .catch(function () { show("adm-badge-fb", 0); });
      } catch (e) {}
    }
  };
})();
