// Feedback page (feedback.html). Parses the in-game SUIS1 code in the browser
// for a preview, then POSTs it; the server re-validates everything.
// Posts to the absolute pages.dev URL so the GitHub Pages mirror works too.
(function () {
  var HOST = location.hostname;
  var ON_PAGES = HOST.endsWith("pages.dev") || HOST === "localhost" || HOST === "127.0.0.1";
  var API = ON_PAGES ? "/api/feedback" : "https://sulphur-addons.pages.dev/api/feedback";
  var MODS = window.SUI_MODULES || {}, ACTS = window.SUI_ACTIVITIES || {};
  var TEXT_MAX = 300, BODY_MAX = 4096;

  var $ = function (id) { return document.getElementById(id); };
  var okBox = $("fb-ok"), badBox = $("fb-bad"), fallback = $("fb-fallback");
  var mode = "code", parsed = null, lastCode = "", sending = false;

  // ---- mode switch
  function setMode(m) {
    mode = m;
    document.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-checked", b.dataset.mode === m ? "true" : "false"); });
    $("fb-code").hidden = m !== "code";
    $("fb-web").hidden = m !== "web";
    okBox.hidden = badBox.hidden = true;
  }
  document.querySelectorAll("[data-mode]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.mode); }); });

  // ---- code parsing (mirrors functions/api/feedback.js; the server is the authority)
  function decode(code) {
    code = code.replace(/\s+/g, "");
    if (code.indexOf("SUIS1:") !== 0) return { error: "That does not look like a SulphurUI feedback code. It should start with SUIS1:" };
    var b64 = code.slice(6);
    if (!b64 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(b64)) return { error: "The code looks damaged. Try copying it from the game again." };
    var text;
    try {
      var bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (e) { return { error: "The code could not be read. Try copying it from the game again." }; }
    var kv = {};
    text.split("\n").forEach(function (line) {
      var j = line.indexOf("=");
      if (j > 0) kv[line.slice(0, j).trim()] = line.slice(j + 1).replace(/\r$/, "");
    });
    var rate = parseInt(kv.rate, 10);
    if (!(rate >= 1 && rate <= 5)) return { error: "The code has no rating in it. Set a rating in the game and copy it again." };
    return { kv: kv, rate: rate };
  }

  function row(dl, label, value) {
    if (value == null || value === "") return;
    var dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = label; dd.textContent = value; // textContent only: the code is untrusted input
    dl.appendChild(dt); dl.appendChild(dd);
  }
  function labels(csv, map) {
    return csv.split(",").map(function (s) { return s.trim(); }).filter(Boolean).map(function (id) { return map[id] || id; }).join(", ");
  }
  function clip(s) { return s && s.length > TEXT_MAX ? s.slice(0, TEXT_MAX) + "..." : s; }

  function renderPreview(r) {
    var kv = r.kv, dl = $("fb-preview-list");
    dl.textContent = "";
    row(dl, "Rating", r.rate + " / 5");
    row(dl, "Favourite module", kv.fav && kv.fav !== "none" ? kv.fav.split(",").map(function (m) { return MODS[m] || m; }).join(", ") : "None picked");
    row(dl, "Modules switched on", kv.m ? labels(kv.m, MODS) : "None");
    row(dl, "What you do", kv["do"] ? labels(kv["do"], ACTS) : null);
    row(dl, "Add", clip(kv.add));
    row(dl, "Change", clip(kv.chg));
    row(dl, "SulphurUI version", kv.v);
    row(dl, "Game client", kv.c);
    row(dl, "Interface", kv.i);
    row(dl, "Language", kv.loc);
    row(dl, "Class", kv.cls);
    row(dl, "Sessions played", kv.n);
    row(dl, "Days since install", kv.d);
  }

  var box = $("fb-code-box"), err = $("fb-code-err"), send = $("fb-code-send");
  function onCode() {
    var v = box.value.trim();
    parsed = null; send.disabled = true; $("fb-preview").hidden = true; err.hidden = true;
    okBox.hidden = badBox.hidden = true;
    if (!v) return;
    if (v.length > BODY_MAX - 64) { err.textContent = "That is too long to be a feedback code (4 KB max)."; err.hidden = false; return; }
    var r = decode(v);
    if (r.error) { err.textContent = r.error; err.hidden = false; return; }
    parsed = r; lastCode = v.replace(/\s+/g, "");
    renderPreview(r);
    $("fb-preview").hidden = false;
    send.disabled = false;
  }
  box.addEventListener("input", onCode);
  box.addEventListener("paste", function () { setTimeout(onCode, 0); });

  // ---- web form widgets
  var webRate = 0;
  document.querySelectorAll("#fb-web-rate button").forEach(function (b) {
    b.addEventListener("click", function () {
      webRate = parseInt(b.dataset.v, 10);
      document.querySelectorAll("#fb-web-rate button").forEach(function (o) { o.setAttribute("aria-checked", o === b ? "true" : "false"); });
    });
  });
  var fav = $("fb-web-fav");
  Object.keys(MODS).sort(function (a, b) { return MODS[a].localeCompare(MODS[b]); }).forEach(function (id) {
    var o = document.createElement("option"); o.value = id; o.textContent = MODS[id]; fav.appendChild(o);
  });
  var tags = $("fb-web-do");
  Object.keys(ACTS).forEach(function (id) {
    var l = document.createElement("label"), c = document.createElement("input"), s = document.createElement("span");
    c.type = "checkbox"; c.value = id; s.textContent = ACTS[id];
    l.className = "fb-tag"; l.appendChild(c); l.appendChild(s); tags.appendChild(l);
  });
  document.querySelectorAll("[data-count-for]").forEach(function (el) {
    var ta = $(el.dataset.countFor);
    var upd = function () { el.textContent = ta.value.length; };
    ta.addEventListener("input", upd); upd();
  });

  // ---- sending
  function fail(title, text, withFallback) {
    $("fb-bad-title").textContent = title;
    $("fb-bad-text").textContent = " " + text;
    fallback.hidden = !withFallback;
    badBox.hidden = false; okBox.hidden = true;
    badBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function post(payload, formBtn, code) {
    if (sending) return;
    sending = true; formBtn.disabled = true; okBox.hidden = badBox.hidden = true;
    $("fb-copy").hidden = !code;
    $("fb-fb-text").textContent = code ? "You can still get it to us: copy your code and post it as a comment on our CurseForge page." : "You can still get it to us: post your feedback as a comment on our CurseForge page.";
    var body = JSON.stringify(payload);
    if (body.length > BODY_MAX) { sending = false; formBtn.disabled = false; return fail("Too long.", "That is over the 4 KB limit.", false); }
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: body })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) { return { res: res, j: j }; });
      })
      .then(function (x) {
        if (x.res.ok) {
          okBox.hidden = false; badBox.hidden = true;
          $("fb-code").hidden = $("fb-web").hidden = true;
          document.querySelector(".fb-modes").hidden = true;
          okBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
          return;
        }
        formBtn.disabled = false;
        if (x.res.status === 429) return fail("Easy there.", x.j.error || "Too many submissions this hour.", false);
        if (x.res.status >= 500) return fail("Our side is having trouble.", "", true);
        fail("That was not accepted.", x.j.error || ("Server said " + x.res.status + "."), false);
      })
      .catch(function () {
        formBtn.disabled = false;
        // Network failure, or a blocked cross-origin POST from the static mirror.
        fail("Could not reach the server.", ON_PAGES ? "Check your connection and try again." : "This copy of the site is a static mirror and cannot take submissions.", true);
      })
      .then(function () { sending = false; });
  }

  $("fb-code").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!parsed) return;
    var hp = this.website.value;
    post({ code: lastCode, website: hp }, send, lastCode);
  });

  $("fb-web").addEventListener("submit", function (e) {
    e.preventDefault();
    var er = $("fb-web-err");
    if (!webRate) { er.textContent = "Pick a rating from 1 to 5 first."; er.hidden = false; return; }
    er.hidden = true;
    var picked = [];
    tags.querySelectorAll("input:checked").forEach(function (c) { picked.push(c.value); });
    var web = { rate: webRate, fav: fav.value, "do": picked, add: $("fb-web-add").value.trim(), chg: $("fb-web-chg").value.trim() };
    var cl = $("fb-web-client").value; if (cl) web.client = cl;
    lastCode = "";
    post({ web: web, website: this.website.value }, $("fb-web-send"), "");
  });

  // ---- fallback: copy the code, post it on CurseForge
  $("fb-copy").addEventListener("click", function () {
    var b = this, done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy my code"; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lastCode).then(done, function () { box.select(); });
    else { box.select(); try { document.execCommand("copy"); done(); } catch (x) { /* user can copy by hand */ } }
  });
})();
