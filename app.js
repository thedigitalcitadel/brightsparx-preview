/* BrightSparX — The Innovation Invitational · v4 local preview (kid-friendly text, first-timer Rules, ticket Ballot)
   Pure client-side: no backend, no uploads. User pitches + feedback notes live in this browser only. */
(function () {
  "use strict";

  /* ---------------- data ---------------- */
  var DEMO = [
    { id: "qc-snowmelt", title: "SnowMelt Mat", school: "École des Érables", prov: "QC", provName: "Quebec", grade: "Grade 8", duration: "1:58" },
    { id: "bc-bikebay", title: "BikeBay Lock", school: "Pacific Cedar Middle", prov: "BC", provName: "British Columbia", grade: "Grade 7", duration: "1:44" },
    { id: "sk-prairiepulse", title: "PrairiePulse Frost", school: "Qu'Appelle Valley School", prov: "SK", provName: "Saskatchewan", grade: "Grade 8", duration: "1:54" },
    { id: "on-quietdesk", title: "QuietDesk Pods", school: "Lakeshore Collegiate Middle", prov: "ON", provName: "Ontario", grade: "Grade 8", duration: "1:52" },
    { id: "pe-tideline", title: "TideLine Filters", school: "Rustico Harbour Consolidated", prov: "PE", provName: "Prince Edward Island", grade: "Grade 7", duration: "1:42" },
    { id: "ns-releaf", title: "ReLeaf Lunch", school: "Halifax Harbourview Junior High", prov: "NS", provName: "Nova Scotia", grade: "Grade 7", duration: "1:48" }
  ];
  // Demo classroom codes (one per fictional classroom). Never listed on screen; "Try a demo code" reveals one inline.
  var DEMO_CODES = {
    "JA-QC-711": "qc-snowmelt", "JA-BC-812": "bc-bikebay", "JA-SK-615": "sk-prairiepulse",
    "JA-ON-704": "on-quietdesk", "JA-PE-601": "pe-tideline", "JA-NS-609": "ns-releaf"
  };
  var PROV_NAMES = { ON: "Ontario", QC: "Quebec", BC: "British Columbia", AB: "Alberta", SK: "Saskatchewan", MB: "Manitoba", NS: "Nova Scotia", NB: "New Brunswick", PE: "Prince Edward Island", NL: "Newfoundland and Labrador", YT: "Yukon", NT: "Northwest Territories", NU: "Nunavut" };
  function regionOf(p) {
    if (p === "ON") return "Ontario";
    if (p === "QC") return "Quebec";
    if (["BC", "AB", "SK", "MB", "YT", "NT", "NU"].indexOf(p) >= 0) return "West";
    if (["NS", "NB", "PE", "NL"].indexOf(p) >= 0) return "Atlantic";
    return "All";
  }
  // Storyblocks demo clips (720p H.264, muted) + 16:9 poster JPGs in ./demo-videos/
  var MEDIA_SLUG = { "qc-snowmelt": "snowmelt", "bc-bikebay": "bikebay", "sk-prairiepulse": "prairie", "on-quietdesk": "quiet", "pe-tideline": "tideline", "ns-releaf": "releaf" };
  DEMO.forEach(function (d) {
    var slug = MEDIA_SLUG[d.id] || d.id;
    d.region = regionOf(d.prov); d.kind = "demo";
    d.poster = "./demo-videos/" + slug + "-poster.jpg";
    d.video = "./demo-videos/" + slug + ".mp4";
    d.fallback = "./fallback-posters/" + d.id + ".jpg";
  });

  var LS = {
    get: function (k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var SS = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------------- state ---------------- */
  var state = {
    view: "splash",          // splash | intro | home | watch
    watchId: null,
    introReplay: false,
    introPanel: 0,           // mobile panel index
    introFocus: -1,          // highlight a panel (How voting works -> panel 2)
    chip: "All Pitches",
    search: "",
    ballot: [],              // pitch ids in pick order
    ballotSubmitted: false,
    ballotSchool: null,
    userPitches: [],
    usedCodes: {},
    fbOn: false,
    notes: [],
    reviewer: "Charles",
    reviewerName: "",
    pendingPin: null,        // unsaved pin
    editingId: null,
    popoverOpen: false
  };
  state.userPitches = LS.get("bsxUserPitches", []);
  if (!Array.isArray(state.userPitches)) state.userPitches = [];
  state.notes = LS.get("bsxFeedbackNotes", []);
  if (!Array.isArray(state.notes)) state.notes = [];
  state.usedCodes = LS.get("bsxUsedCodes", {}) || {};
  var savedBallot = LS.get("bsxBallot", null);
  if (savedBallot && Array.isArray(savedBallot.picks)) { state.ballot = savedBallot.picks; state.ballotSubmitted = !!savedBallot.submitted; state.ballotSchool = savedBallot.school || null; }
  var rev = LS.get("bsxReviewer", null);
  if (rev && rev.reviewer) { state.reviewer = rev.reviewer; state.reviewerName = rev.reviewerName || ""; }

  function saveBallot() { LS.set("bsxBallot", { picks: state.ballot, submitted: state.ballotSubmitted, school: state.ballotSchool }); }
  // Posters point straight at the Storyblocks JPGs; if one is ever missing, the <img> error handler swaps in the dark fallback poster.
  function posterFor(d) { return d.poster; }
  function allPitches() { return state.userPitches.concat(DEMO); }
  function findPitch(id) { var a = allPitches(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function isMobile() { return window.matchMedia("(max-width: 767px)").matches; }

  /* ---------------- DOM helpers ---------------- */
  var app = document.getElementById("app");
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k === "html") n.innerHTML = v; // only for trusted static SVG icon markup
      else if (k.slice(0, 2) === "on" && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (k === "style") n.setAttribute("style", v);
      else n.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) { if (c === null || c === undefined) return; n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  var ICON = {
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    playGold: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#E8B949" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M10 8.4v7.2l6-3.6z" fill="#E8B949" stroke="none"/></svg>',
    stars: '<svg width="46" height="46" viewBox="0 0 24 24" fill="#E8B949" aria-hidden="true"><path d="M12 3.2l1.6 3.6 3.9.4-2.9 2.6.8 3.8L12 11.7 8.6 13.6l.8-3.8L6.5 7.2l3.9-.4z"/><path d="M5.2 13.6l1 2.2 2.4.3-1.8 1.6.5 2.3-2.1-1.2-2.1 1.2.5-2.3-1.8-1.6 2.4-.3z" opacity=".85"/><path d="M18.8 13.6l1 2.2 2.4.3-1.8 1.6.5 2.3-2.1-1.2-2.1 1.2.5-2.3-1.8-1.6 2.4-.3z" opacity=".85"/></svg>',
    shield: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#E8B949" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 3v5.4c0 4.6-3.1 8.2-7.5 9.6-4.4-1.4-7.5-5-7.5-9.6V6z"/><path d="M8.6 12.2l2.4 2.4 4.6-4.8" stroke-linecap="round"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5" stroke-linecap="round"/></svg>',
    pin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ballot: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#E8B949" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h16v9H4z"/><path d="M3 11l2-3h14l2 3"/><path d="M9.5 11V4.5h5V11"/><path d="M11 7.2l1 1 1.6-1.8" stroke-linecap="round"/></svg>',
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
  };
  function svgIcon(name) { var s = document.createElement("span"); s.innerHTML = ICON[name]; s.setAttribute("aria-hidden", "true"); s.style.display = "inline-flex"; return s.firstChild; }
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function logoImg(cls, alt) { return el("img", { src: "./assets/logo-brightsparx-full-official.png", alt: alt || "BrightSparX — The Innovation Invitational", class: cls || "", width: 1330, height: 320, decoding: "async" }); }

  /* poster with fallback: tries ./demo-videos/<slug>.jpg, falls back to ./fallback-posters/<slug>.jpg, then hides */
  function posterImg(p, alt) {
    var img;
    if (p.kind === "youtube") {
      img = el("img", { src: "https://i.ytimg.com/vi/" + encodeURIComponent(p.videoId) + "/mqdefault.jpg", alt: alt || "", loading: "lazy", decoding: "async" });
      img.addEventListener("error", function () { img.style.display = "none"; });
    } else {
      img = el("img", { src: posterFor(p), alt: alt || "", loading: "lazy", decoding: "async" });
      img.addEventListener("error", function () {
        if (img.dataset.fb !== "1" && p.fallback) { img.dataset.fb = "1"; img.src = p.fallback; }
        else img.style.display = "none";
      });
    }
    return img;
  }

  /* ---------------- YouTube URL parser ---------------- */
  var YT_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be", "www.youtu.be"];
  function parseYouTubeId(input) {
    if (!input || typeof input !== "string") return null;
    var s = input.trim();
    if (!s) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s; // bare ID pasted
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    var host = u.hostname.toLowerCase();
    if (YT_HOSTS.indexOf(host) < 0) return null;
    var id = null;
    var parts = u.pathname.split("/").filter(Boolean);
    if (host === "youtu.be" || host === "www.youtu.be") {
      id = parts[0] || null;
    } else if (u.pathname === "/watch" || u.pathname === "/watch/") {
      id = u.searchParams.get("v");
    } else if (parts.length >= 2 && ["shorts", "embed", "live", "v"].indexOf(parts[0]) >= 0) {
      id = parts[1];
    } else if (u.searchParams.get("v")) {
      id = u.searchParams.get("v");
    }
    if (!id) return null;
    id = id.trim();
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  /* ---------------- routing ---------------- */
  function parseHash() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    if (h.indexOf("watch/") === 0) return { view: "watch", id: decodeURIComponent(h.slice(6)) };
    if (h === "pitches" || h === "home") return { view: "home" };
    if (h === "intro") return { view: "intro" };
    if (h === "rules") return { view: "rules" };
    if (h === "splash") return { view: "splash" };
    return null;
  }
  function setHash(h, replace) {
    var url = location.pathname + location.search + (h ? "#" + h : "");
    try { if (replace) history.replaceState(null, "", url); else history.pushState(null, "", url); } catch (e) { location.hash = h; }
  }

  function go(view, opts) {
    opts = opts || {};
    closePopover();
    state.view = view;
    if (view === "watch") state.watchId = opts.id;
    if (view === "intro") { state.introReplay = !!opts.replay; state.introPanel = opts.panel || 0; state.introFocus = (opts.panel !== undefined) ? opts.panel : -1; }
    if (!opts.silent) {
      if (view === "watch") setHash("watch/" + encodeURIComponent(opts.id), opts.replace);
      else if (view === "home") setHash("pitches", opts.replace);
      else if (view === "intro") setHash("intro", opts.replace);
      else if (view === "rules") setHash("rules", opts.replace);
      else setHash("", opts.replace);
    }
    render();
    window.scrollTo(0, 0);
  }

  function initialRoute() {
    var params = new URLSearchParams(location.search);
    if (params.get("reset") === "1") { // quiet demo reset for reviewers: clears ballot + used codes (keeps pitches & notes)
      state.ballot = []; state.ballotSubmitted = false; state.ballotSchool = null; state.usedCodes = {};
      saveBallot(); LS.set("bsxUsedCodes", {});
    }
    if (params.get("feedback") === "1") state.fbOn = true;
    var r = parseHash();
    var introDone = SS.get("bsxIntroDone") === "1";
    if (r && r.view === "watch" && findPitch(r.id)) { state.view = "watch"; state.watchId = r.id; SS.set("bsxIntroDone", "1"); }
    else if (r && r.view === "home") { state.view = "home"; SS.set("bsxIntroDone", "1"); }
    else if (r && r.view === "intro") { state.view = "intro"; state.introReplay = introDone; }
    else if (r && r.view === "rules") { state.view = "rules"; SS.set("bsxIntroDone", "1"); }
    else if (introDone) { state.view = "home"; }
    else { state.view = "splash"; }
    render();
  }
  window.addEventListener("popstate", function () {
    var r = parseHash();
    closePopover();
    if (r && r.view === "watch" && findPitch(r.id)) { state.view = "watch"; state.watchId = r.id; }
    else if (r && r.view === "intro") { state.view = "intro"; }
    else if (r && r.view === "rules") { state.view = "rules"; }
    else if (r && r.view === "splash" && SS.get("bsxIntroDone") !== "1") { state.view = "splash"; }
    else { state.view = "home"; }
    render();
  });

  /* ---------------- render ---------------- */
  function render() {
    if (reviewBar.parentNode !== document.body) document.body.appendChild(reviewBar);
    document.body.classList.toggle("fb-on", state.fbOn);
    app.textContent = "";
    if (state.view === "splash") app.appendChild(renderSplash());
    else if (state.view === "intro") app.appendChild(renderIntro());
    else if (state.view === "watch") app.appendChild(renderWatch());
    else if (state.view === "rules") app.appendChild(renderRules());
    else app.appendChild(renderHome());
    if (isMobile() && (state.view === "home" || state.view === "watch" || state.view === "rules")) app.appendChild(renderFab());
    renderReviewBar();
    renderPins();
    syncFeedbackUI();
    decorateFancies();
  }

  /* ----- splash ----- */
  function renderSplash() {
    var logoBtn = el("button", { type: "button", class: "splash-logo", "aria-label": "BrightSparX — The Innovation Invitational. Start", "data-fb-id": "splash-logo", "data-fb-label": "Splash Logo", onclick: startIntro },
      [logoImg(), el("span", { class: "logo-sheen", "aria-hidden": "true" })]);
    var startBtn = el("button", { type: "button", class: "btn-gold btn-start", text: "Start", "data-fb-id": "splash-start", "data-fb-label": "Button — Start", onclick: startIntro });
    return el("section", { class: "splash", id: "splash", "data-fb-id": "splash", "data-fb-label": "Splash Homepage" }, [
      el("div", { class: "splash-glow", "aria-hidden": "true" }),
      el("div", { class: "splash-stack" }, [logoBtn, el("div", { class: "splash-cta" }, [startBtn, el("p", { class: "splash-sub", text: "Watch. Pick 3. Vote!" })])]),
      el("div", { class: "demo-foot", text: "DEMO PREVIEW · FICTIONAL SCHOOLS" })
    ]);
  }
  function startIntro() {
    if (state.view !== "splash") return;
    var s = document.getElementById("splash");
    if (s) s.classList.add("leaving");
    setTimeout(function () { go("intro", { replay: false }); }, 180);
  }

  /* ----- intro ----- */
  var PANELS = [
    { kicker: "STEP 1", title: "Watch", body: "Short pitches from Grades 6–8 across Canada.", icon: "playGold" },
    { kicker: "STEP 2", title: "Pick 3", body: "Tap + Pick on 3 favourites from other schools.", icon: "stars" },
    { kicker: "STEP 3", title: "Drop Your Ballot", body: "Enter your teacher's classroom code. Drop it in!", icon: "ballot" }
  ];
  function renderIntro() {
    var replay = state.introReplay;
    var top = el("div", { class: "intro-top" }, [logoImg("intro-logo")]);
    if (replay) top.appendChild(el("button", { type: "button", class: "intro-exit", id: "introExit", "aria-label": "Close intro and go back to pitches", onclick: finishIntro }, [svgIcon("back"), "Back"]));
    var steps = el("div", { class: "steps", "aria-hidden": "true" });
    for (var i = 0; i < 3; i++) {
      steps.appendChild(el("div", { class: "step" }, [el("span", { class: "n", text: String(i + 1) }), "Step " + (i + 1)]));
      if (i < 2) steps.appendChild(el("span", { class: "step-line" }));
    }
    var dots = el("div", { class: "dots", id: "introDots", "aria-hidden": "true" });
    for (var j = 0; j < 3; j++) dots.appendChild(el("i", { class: j === state.introPanel ? "on" : "" }));

    var panels = el("div", { class: "panels", id: "introPanels", "data-fb-id": "intro-panels", "data-fb-label": "Intro Panels" });
    PANELS.forEach(function (p, idx) {
      panels.appendChild(el("article", { class: "panel" + (state.introFocus === idx ? " focus" : ""), "data-fb-id": "intro-panel-" + (idx + 1), "data-fb-label": "Intro Panel " + (idx + 1) + " — " + p.title }, [
        el("div", { class: "panel-icon", html: ICON[p.icon] }),
        el("div", { class: "panel-kicker m-kicker", text: isMobile() ? "PANEL " + (idx + 1) + " OF 3" : p.kicker }),
        el("h2", { text: p.title }),
        el("p", { text: p.body })
      ]));
    });
    // mobile swipe tracking: whichever panel is most visible in the carousel drives the dots + Next label
    panels.addEventListener("scroll", syncIntroFromScroll, { passive: true });
    if ("onscrollend" in window) panels.addEventListener("scrollend", syncIntroFromScroll);
    if (typeof IntersectionObserver === "function") {
      var visible = {};
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible[en.target.getAttribute("data-panel-index")] = en.intersectionRatio; });
        if (!isMobile() || state.view !== "intro") return;
        var best = -1, bestRatio = 0;
        Object.keys(visible).forEach(function (k) { if (visible[k] > bestRatio + 0.01) { bestRatio = visible[k]; best = +k; } });
        if (best >= 0 && best !== state.introPanel) { state.introPanel = best; updateIntroMobile(); }
      }, { root: panels, threshold: [0, 0.25, 0.5, 0.6, 0.75, 0.9, 1] });
      Array.prototype.forEach.call(panels.children, function (pn, i) { pn.setAttribute("data-panel-index", String(i)); io.observe(pn); });
    }

    var cta = el("button", { type: "button", class: "btn-gold intro-cta", id: "introCta", "data-fb-id": "intro-cta", "data-fb-label": "Button — Start Watching Pitches", onclick: finishIntro }, ["Start Watching →"]);
    var hint = el("button", { type: "button", class: "intro-hint link-quiet", id: "introRules", text: "See all the rules", onclick: function () { SS.set("bsxIntroDone", "1"); go("rules"); } });
    var mNext = el("button", { type: "button", class: "btn-gold", id: "introNextM", onclick: function () {
      var cur = visibleIntroPanel(); state.introPanel = cur;
      if (cur < 2) { scrollIntroTo(cur + 1); } else finishIntro();
    } });
    var navM = el("div", { class: "intro-nav-m" }, [mNext]);
    var sec = el("section", { class: "intro", id: "intro", "data-fb-id": "intro", "data-fb-label": "3-Panel Intro" }, [top, steps, dots, panels, cta, hint, navM]);
    setTimeout(function () {
      updateIntroMobile();
      if (isMobile() && state.introPanel > 0) scrollIntroTo(state.introPanel, true);
      if (!isMobile()) { var c = document.getElementById("introCta"); if (c && !state.fbOn) c.focus({ preventScroll: true }); }
    }, 0);
    return sec;
  }
  // Work out the visible panel from geometry (panel whose centre is nearest the carousel centre)
  function visibleIntroPanel() {
    var panels = document.getElementById("introPanels");
    if (!panels || !panels.children.length) return state.introPanel;
    var pr = panels.getBoundingClientRect(); var mid = pr.left + pr.width / 2;
    var best = 0, bestD = Infinity;
    Array.prototype.forEach.call(panels.children, function (pn, i) {
      var r = pn.getBoundingClientRect(); var d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }
  function syncIntroFromScroll() {
    if (!isMobile() || state.view !== "intro") return;
    var idx = visibleIntroPanel();
    if (idx !== state.introPanel) { state.introPanel = idx; updateIntroMobile(); }
  }
  function scrollIntroTo(idx, instant) {
    var panels = document.getElementById("introPanels");
    if (!panels || !panels.firstChild) return;
    var w = panels.firstChild.getBoundingClientRect().width + 14;
    state.introPanel = idx;
    panels.scrollTo({ left: idx * w, behavior: instant ? "auto" : "smooth" });
    updateIntroMobile();
  }
  function updateIntroMobile() {
    var dots = document.getElementById("introDots");
    if (dots) Array.prototype.forEach.call(dots.children, function (d, i) { d.className = i === state.introPanel ? "on" : ""; });
    var b = document.getElementById("introNextM");
    if (b) { b.textContent = ""; b.appendChild(document.createTextNode(state.introPanel < 2 ? "Next →" : "Start Watching →")); }
  }
  function finishIntro() {
    SS.set("bsxIntroDone", "1");
    go("home");
  }
  function replayIntro(panel) { go("intro", { replay: true, panel: panel }); }

  /* ----- shared top bar + chips ----- */
  function renderTop(active) {
    var logo = el("button", { type: "button", class: "top-logo", "aria-label": "BrightSparX — replay intro", title: "Replay intro", "data-fb-id": "top-logo", "data-fb-label": "Top Bar Logo", onclick: function () { replayIntro(); } }, [logoImg()]);
    var input = el("input", { type: "search", id: "searchInput", placeholder: "Search pitches or schools", "aria-label": "Search pitches or schools", autocomplete: "off" });
    input.value = state.search;
    input.addEventListener("input", function () { state.search = input.value; if (state.view !== "home") { go("home"); var s = document.getElementById("searchInput"); if (s) { s.focus(); } } else refreshGrid(); });
    var search = el("div", { class: "search" + (state.searchOpen ? " open" : ""), id: "searchBox", role: "search", "data-fb-id": "search", "data-fb-label": "Search Bar" }, [input, el("button", { type: "button", class: "sbtn", "aria-label": "Search" }, [svgIcon("search")])]);
    var nav = el("nav", { class: "nav", "aria-label": "Main", "data-fb-id": "top-nav", "data-fb-label": "Top Navigation" }, [
      el("button", { type: "button", class: "navlink" + (active === "watch" ? " on" : ""), text: "Watch", onclick: function () { go("home"); } }),
      el("button", { type: "button", class: "navlink" + (state.popoverOpen ? " on" : ""), text: "Vote", "data-fb-id": "nav-vote", "data-fb-label": "Nav Link — Vote", onclick: function (e) { openBallot(e.currentTarget); } }),
      el("button", { type: "button", class: "navlink" + (active === "rules" ? " on" : ""), text: "Rules", "data-fb-id": "nav-rules", "data-fb-label": "Nav Link — Rules", onclick: function () { go("rules"); } })
    ]);
    var submit = el("button", { type: "button", class: "submit-btn", id: "submitPitchBtn", "data-fb-id": "submit-pitch-btn", "data-fb-label": "Button — Submit Pitch", onclick: openSubmit }, [isMobile() ? "+ Submit" : "+ Submit Pitch"]);
    var fb = el("button", { type: "button", class: "fb-btn", id: "leaveFeedbackBtn", "data-fb-id": "leave-feedback-btn", "data-fb-label": "Button — Leave Feedback", onclick: enterFeedback }, [svgIcon("pin"), "Leave Feedback"]);
    var mRules = el("button", { type: "button", class: "m-nav m-only" + (active === "rules" ? " on" : ""), id: "mRulesBtn", "data-fb-id": "mobile-rules", "data-fb-label": "Mobile Rules Button", onclick: function () { go("rules"); } }, ["Rules"]);
    var mVote = el("button", { type: "button", class: "m-nav m-nav-vote m-only", id: "mVoteBtn", "data-fb-id": "mobile-vote", "data-fb-label": "Mobile Vote Button", onclick: function (e) { openBallot(e.currentTarget); } }, ["Vote"]);
    var mSearch = el("button", { type: "button", class: "m-icon m-only", id: "mSearchBtn", "aria-label": "Search", onclick: function () {
      state.searchOpen = !state.searchOpen; var sb = document.getElementById("searchBox"); if (sb) { sb.classList.toggle("open", state.searchOpen); if (state.searchOpen) sb.querySelector("input").focus(); }
    } }, [svgIcon("search")]);
    return el("header", { class: "top", "data-fb-id": "top-bar", "data-fb-label": "Top Bar" }, [logo, search, nav, submit, fb, mRules, mVote, mSearch]);
  }
  function renderChips() {
    var row = el("div", { class: "chips", role: "tablist", "aria-label": "Filter pitches", "data-fb-id": "chip-row", "data-fb-label": "Filter Chips" });
    ["All Pitches", "Ontario", "Quebec", "West", "Atlantic", "Finalists"].forEach(function (c) {
      row.appendChild(el("button", { type: "button", class: "chip" + (state.chip === c ? " on" : ""), role: "tab", "aria-selected": state.chip === c ? "true" : "false", text: c, "data-fb-id": "chip-" + c.toLowerCase().replace(/\s+/g, "-"), "data-fb-label": "Chip — " + c, onclick: function () { state.chip = c; refreshChips(); refreshGrid(); } }));
    });
    row.appendChild(el("div", { class: "demo", "data-fb-id": "demo-notice", "data-fb-label": "Demo Preview Notice" }, [el("i"), "DEMO PREVIEW · FICTIONAL SCHOOLS"]));
    return row;
  }
  function refreshChips() {
    var chips = document.querySelectorAll(".chips .chip");
    Array.prototype.forEach.call(chips, function (c) { var on = c.textContent === state.chip; c.classList.toggle("on", on); c.setAttribute("aria-selected", on ? "true" : "false"); });
  }
  function renderFab() {
    return el("button", { type: "button", class: "fab-feedback", id: "fabFeedback", "data-fb-id": "mobile-feedback-pill", "data-fb-label": "Mobile Feedback Pill", onclick: enterFeedback }, [svgIcon("pin"), "Feedback"]);
  }

  /* ----- home grid ----- */
  function filteredPitches() {
    var q = state.search.trim().toLowerCase();
    return allPitches().filter(function (p) {
      if (state.chip === "Finalists") { if (!p.finalist) return false; }
      else if (state.chip !== "All Pitches" && p.region !== state.chip) return false;
      if (q && (p.title + " " + p.school + " " + (p.provName || "") + " " + p.prov).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function renderHome() {
    var shell = el("div", { class: "shell", id: "home" }, [renderTop("watch"), renderChips(),
      el("div", { class: "demo-mobile" }, [el("i"), "DEMO PREVIEW · FICTIONAL SCHOOLS"]),
      el("main", { class: "grid", id: "grid", "aria-label": "Pitch videos", "data-fb-id": "pitch-grid", "data-fb-label": "Pitch Grid" })]);
    setTimeout(function () { refreshGrid(); renderBallotBar(); }, 0);
    return shell;
  }
  function refreshGrid() {
    var grid = document.getElementById("grid");
    if (!grid) return;
    grid.textContent = "";
    var list = filteredPitches();
    if (!list.length) {
      grid.appendChild(el("p", { class: "empty", text: state.chip === "Finalists" ? "Finalists coming May 1!" : "No pitches found." }));
      return;
    }
    list.forEach(function (p) { grid.appendChild(renderCard(p)); });
  }
  function renderCard(p) {
    var picked = state.ballot.indexOf(p.id) >= 0;
    var thumb = el("button", { type: "button", class: "thumb", "aria-label": "Watch " + p.title, onclick: function () { go("watch", { id: p.id }); } }, [
      posterImg(p, p.title + " pitch video"),
      el("span", { class: "play", "aria-hidden": "true", html: ICON.play })
    ]);
    if (p.duration) thumb.appendChild(el("span", { class: "dur", text: p.duration }));
    if (p.kind === "youtube") thumb.appendChild(el("span", { class: "yt-badge", text: "YouTube" }));
    if (p.kind === "youtube") thumb.appendChild(el("span", { role: "button", tabindex: "0", class: "remove-sub", title: "Remove this demo submission", "aria-label": "Remove demo submission " + p.title, onclick: function (e) { e.stopPropagation(); removeUserPitch(p.id); }, onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); removeUserPitch(p.id); } } }, ["✕ Remove"]));
    var pick = el("button", { type: "button", class: "pick" + (picked ? " on" : ""), "aria-pressed": picked ? "true" : "false", "aria-label": (picked ? "Remove " : "Pick ") + p.title, "data-fb-id": "pick-" + p.id, "data-fb-label": "Pick Button — " + p.title, onclick: function (e) { togglePick(p.id, e.currentTarget); } }, [picked ? rankLabel(state.ballot.indexOf(p.id)) : "+ Pick"]);
    if (picked) pick.classList.add("rk" + (state.ballot.indexOf(p.id) + 1));
    var meta = el("div", { class: "meta" }, [
      el("div", { class: "avatar", "aria-hidden": "true", text: p.prov }),
      el("div", { class: "meta-txt" }, [
        el("a", { href: "#watch/" + encodeURIComponent(p.id), class: "t", text: p.title, onclick: function (e) { e.preventDefault(); go("watch", { id: p.id }); } }),
        el("div", { class: "s", text: p.school + " · " + p.provName })
      ]),
      pick
    ]);
    return el("article", { class: "card", "data-pitch-id": p.id, "data-fb-id": "pitch-card-" + p.id, "data-fb-label": "Pitch Card — " + p.title }, [thumb, meta]);
  }
  function renderBallotBar() {
    var old = document.getElementById("ballotBar");
    if (old) old.remove();
    if ((state.view !== "home" && state.view !== "rules") || !state.ballot.length || state.popoverOpen) return;
    var bar = el("button", { type: "button", class: "ballot-bar" + (state.ballotSubmitted ? " cast" : ""), id: "ballotBar", "data-fb-id": "ballot-bar", "data-fb-label": "Floating My Ballot Pill",
      "aria-label": "Open my ballot, " + state.ballot.length + " of 3 picked", onclick: function (e) { openBallot(e.currentTarget); } }, [
      el("span", { class: "bb-star", "aria-hidden": "true", text: state.ballotSubmitted ? "✓" : "★" }),
      el("span", { class: "lbl", text: state.ballotSubmitted ? "Ballot Cast!" : "My Ballot (" + state.ballot.length + "/3)" }),
      state.ballotSubmitted ? null : dots3(),
      state.ballotSubmitted ? null : el("span", { class: "bb-go", "aria-hidden": "true", text: "→" })
    ]);
    app.appendChild(bar);
  }
  function dots3() {
    var d = el("span", { class: "dots3", "aria-hidden": "true" });
    for (var i = 0; i < 3; i++) d.appendChild(el("i", { class: i < state.ballot.length ? "on" : "" }));
    return d;
  }

  /* ----- ballot logic ----- */
  /* ----- pick ranks + video-game point fanfare ----- */
  var RANK_TXT = ["✓ 1st · 3 pts", "✓ 2nd · 2 pts", "✓ 3rd · 1 pt"];
  var FANFARE = [
    { tag: "★ 1ST PICK", pts: "+3 PTS!", cls: "fx-gold" },
    { tag: "★ 2ND PICK", pts: "+2 PTS!", cls: "fx-silver" },
    { tag: "★ 3RD PICK", pts: "+1 PT!", cls: "fx-bronze" }
  ];
  function rankLabel(i) { return RANK_TXT[i] || "✓ Picked"; }
  var autoBallotTimer = null;
  function togglePick(id, btn) {
    var idx = state.ballot.indexOf(id);
    if (state.ballotSubmitted) { toast("Your ballot is already cast! Open My Ballot to reset the demo."); return; }
    if (idx >= 0) {
      state.ballot.splice(idx, 1);
      if (autoBallotTimer) { clearTimeout(autoBallotTimer); autoBallotTimer = null; }
      saveBallot();
      refreshPicks();
      return;
    }
    if (state.ballot.length >= 3) { showVoteMsg("Ballot full! Remove a pick to swap."); toast("Ballot full! Remove a pick to swap."); return; }
    state.ballot.push(id);
    var rank = state.ballot.length - 1; // 0 = 1st pick (3 pts), 1 = 2nd (2 pts), 2 = 3rd (1 pt)
    saveBallot();
    refreshPicks();
    var anchorBtn = btn || (id === state.watchId ? document.getElementById("voteBtn") : null) || document.querySelector('.card[data-pitch-id="' + id + '"] .pick');
    playFanfare(rank, anchorBtn, id);
    if (state.ballot.length === 3) {
      if (autoBallotTimer) clearTimeout(autoBallotTimer);
      autoBallotTimer = setTimeout(function () {
        autoBallotTimer = null;
        if (state.ballot.length !== 3 || state.ballotSubmitted || state.popoverOpen || state.fbOn) return;
        if (state.view !== "home" && state.view !== "watch" && state.view !== "rules") return;
        openBallot(document.getElementById("ballotPill") || document.getElementById("ballotBar") || anchorBtn);
      }, reducedMotion() ? 900 : 750);
    }
  }
  function fxLayer() {
    var l = document.getElementById("fxLayer");
    if (!l) { l = el("div", { id: "fxLayer", "aria-hidden": "true" }); document.body.appendChild(l); }
    return l;
  }
  function restartAnim(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
  function playFanfare(rank, btn, id) {
    var f = FANFARE[rank] || FANFARE[0];
    var reduce = reducedMotion();
    try {
      // pop badge
      var old = document.getElementById("ptsPop"); if (old) old.remove();
      var pop = el("div", { class: "pts-pop " + f.cls + (reduce ? " still" : ""), id: "ptsPop", "aria-hidden": "true" }, [
        el("span", { class: "pp-tag", text: f.tag }),
        el("span", { class: "pp-pts", text: f.pts })
      ]);
      document.body.appendChild(pop);
      var r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : { left: window.innerWidth / 2, right: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var cx = r.left + (r.width || 0) / 2;
      var left, top;
      var player = btn && btn.id === "voteBtn" ? document.getElementById("player") : null;
      if (player) {
        // Watch page: pop over the lower part of the video so it never covers the title or school name
        var pr = player.getBoundingClientRect();
        cx = pr.left + pr.width / 2;
        left = cx - pw / 2;
        top = pr.bottom - ph - 64;
        if (pr.bottom < 80 || pr.top > window.innerHeight - 40) { top = r.top - ph - 12; }
      } else {
        left = cx - pw / 2;
        top = r.top - ph - 12;
        if (top < 8) top = Math.min(r.top + (r.height || 0) + 12, window.innerHeight - ph - 8);
      }
      left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
      top = Math.max(8, Math.min(top, window.innerHeight - ph - 8));
      pop.style.left = Math.round(left) + "px";
      pop.style.top = Math.round(top) + "px";
      setTimeout(function () { if (pop.parentNode) pop.remove(); }, reduce ? 1500 : 1300);
      // sparkles
      if (!reduce) {
        var colors = rank === 0 ? ["#F6D98A", "#E8B949", "#FFF3C4"] : rank === 1 ? ["#FFFFFF", "#D8E0EC", "#B9C7DC"] : ["#F2C08A", "#D9915A", "#FFE0BF"];
        for (var i = 0; i < 14; i++) {
          var sp = el("span", { class: "fx-spark", text: i % 3 === 0 ? "✦" : "★", "aria-hidden": "true" });
          var ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
          var dist = 46 + Math.random() * 44;
          sp.style.left = Math.round(player ? left + pw / 2 : cx) + "px";
          sp.style.top = Math.round(player ? top + ph / 2 : r.top + (r.height || 0) / 2) + "px";
          sp.style.color = colors[i % colors.length];
          sp.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
          sp.style.setProperty("--dy", Math.round(Math.sin(ang) * dist - 18) + "px");
          sp.style.fontSize = (10 + Math.round(Math.random() * 10)) + "px";
          fxLayer().appendChild(sp);
          (function (n) { setTimeout(function () { n.remove(); }, 950); })(sp);
        }
        // button + card pop
        restartAnim(btn, "fx-pop");
        var card = document.querySelector('.card[data-pitch-id="' + id + '"]');
        if (card) restartAnim(card, "fx-card");
      }
      // pill pulse
      var pill = document.getElementById("ballotPill");
      var bar = document.getElementById("ballotBar");
      [pill, bar].forEach(function (n) { if (n) { n.classList.remove("fx-gold", "fx-silver", "fx-bronze"); n.classList.add(f.cls); if (!reduce) restartAnim(n, "fx-pulse"); } });
    } catch (e) { /* fanfare is decorative; never block picking */ }
    playPickSfx(rank);
    announce(f.tag.replace("★ ", "") + " " + f.pts);
  }

  /* ----- Artlist Music snips for picks + ballot drop (Audio elements, no fetch, file:// safe) ----- */
  var SFX_VER = "?v=piano5-20261225"; // cache-bust: solo-piano "You Are My Answer" hits (5 cues)
  var SFX_SRC = {
    "pick-1": "assets/sfx/pick-1.mp3" + SFX_VER,
    "pick-2": "assets/sfx/pick-2.mp3" + SFX_VER,
    "pick-3": "assets/sfx/pick-3.mp3" + SFX_VER,
    "ballot-open": "assets/sfx/ballot-open.mp3" + SFX_VER,
    "ballot-drop": "assets/sfx/ballot-drop.mp3" + SFX_VER
  };
  var sfxBank = {};
  var sfxPlaying = [];
  function preloadSfx() {
    Object.keys(SFX_SRC).forEach(function (name) {
      try {
        var a = new Audio(SFX_SRC[name]);
        a.preload = "auto";
        a.addEventListener("error", function () { a._bsxFailed = true; });
        sfxBank[name] = a;
        try { a.load(); } catch (e) { /* preload is best-effort */ }
      } catch (e) { /* Audio unavailable: synth fallback later */ }
    });
  }
  preloadSfx();
  function playSfx(name, fallbackRank) {
    var fallback = function () { chime(fallbackRank); };
    try {
      var base = sfxBank[name];
      if (!base || base._bsxFailed || typeof Audio === "undefined") { fallback(); return; }
      var node = base.cloneNode(true);
      node.volume = 0.92;
      // Keep every playing hit referenced until it ends, so rapid pick 1 -> 2 -> 3 -> ballot
      // never lets an earlier sustained piano note get cut off before its natural fade-out.
      sfxPlaying.push(node);
      var release = function () { var i = sfxPlaying.indexOf(node); if (i >= 0) sfxPlaying.splice(i, 1); };
      node.addEventListener("ended", release);
      node.addEventListener("error", release);
      var pr = node.play();
      if (pr && typeof pr.then === "function") {
        pr.then(function () {}, function () { fallback(); });
      }
    } catch (e) { fallback(); }
  }
  function playPickSfx(rank) {
    playSfx(rank === 0 ? "pick-1" : rank === 1 ? "pick-2" : "pick-3", rank);
  }

  var audioCtx = null;
  function chime(rank) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended" && audioCtx.resume) audioCtx.resume();
      var ctx = audioCtx, t0 = ctx.currentTime + 0.01;
      var notes = rank === 0 ? [[784, 0, 0.12], [1046.5, 0.09, 0.22]]            // 1st: bright gold rise (G5 → C6)
        : rank === 1 ? [[659.25, 0, 0.12], [880, 0.09, 0.22]]                    // 2nd: silver (E5 → A5)
        : [[523.25, 0, 0.12], [659.25, 0.1, 0.12], [783.99, 0.2, 0.34]];         // 3rd: bronze 3-note celebration (C5 E5 G5)
      notes.forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = rank === 1 ? "triangle" : "square";
        o.frequency.setValueAtTime(n[0], t0 + n[1]);
        g.gain.setValueAtTime(0.0001, t0 + n[1]);
        g.gain.exponentialRampToValueAtTime(rank === 1 ? 0.16 : 0.09, t0 + n[1] + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.02);
      });
    } catch (e) { /* audio unavailable: silent fanfare */ }
  }
  function announce(msg) {
    var a = document.getElementById("pickAnnounce");
    if (!a) { a = el("div", { id: "pickAnnounce", class: "sr-only", role: "status", "aria-live": "polite" }); document.body.appendChild(a); }
    a.textContent = msg;
  }
  function refreshPicks() {
    Array.prototype.forEach.call(document.querySelectorAll(".card"), function (c) {
      var id = c.getAttribute("data-pitch-id"); var ri = state.ballot.indexOf(id); var picked = ri >= 0;
      var b = c.querySelector(".pick"); if (!b) return;
      b.classList.toggle("on", picked); b.setAttribute("aria-pressed", picked ? "true" : "false"); b.textContent = picked ? rankLabel(ri) : "+ Pick";
      b.classList.remove("rk1", "rk2", "rk3"); if (picked) b.classList.add("rk" + (ri + 1));
    });
    var vb = document.getElementById("voteBtn");
    if (vb) {
      var wi = state.ballot.indexOf(state.watchId); var pk = wi >= 0;
      vb.classList.toggle("picked", pk); vb.classList.remove("rk1", "rk2", "rk3"); if (pk) vb.classList.add("rk" + (wi + 1));
      vb.textContent = ""; vb.appendChild(document.createTextNode(pk ? rankLabel(wi) : "+ Pick this Pitch")); if (!pk) vb.appendChild(svgIcon("arrow"));
    }
    var bp = document.getElementById("ballotPill");
    if (bp) { bp.querySelector(".bp-lbl").textContent = "My Ballot (" + state.ballot.length + "/3)"; var dd = bp.querySelector(".dots3"); if (dd) { bp.replaceChild(dots3(), dd); } }
    renderBallotBar();
  }
  function showVoteMsg(msg) { var m = document.getElementById("voteMsg"); if (m) m.textContent = msg; }

  /* ----- watch ----- */
  function renderWatch() {
    var p = findPitch(state.watchId);
    if (!p) { state.view = "home"; return renderHome(); }
    var player = el("div", { class: "player", id: "player", "data-fb-id": "watch-player", "data-fb-label": "Pitch Video Player" });
    if (p.kind === "youtube") {
      player.appendChild(el("iframe", {
        src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(p.videoId) + "?rel=0&modestbranding=1",
        title: p.title + " — pitch video", referrerpolicy: "strict-origin-when-cross-origin",
        allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture", allowfullscreen: true, loading: "lazy"
      }));
    } else {
      {
        var v = el("video", { controls: true, playsinline: true, muted: true, preload: "metadata", poster: posterFor(p), "aria-label": p.title + " pitch video" });
        v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.muted = true;
        v.appendChild(el("source", { src: v_src(p), type: "video/mp4" }));
        v.addEventListener("error", function () { showMissing(player, p); }, true);
        player.appendChild(v);
      }
    }
    var picked = state.ballot.indexOf(p.id) >= 0;
    var voteBtn = el("button", { type: "button", class: "btn-gold" + (picked ? " picked" : ""), id: "voteBtn", "data-fb-id": "vote-button", "data-fb-label": "Button — Vote for this Pitch", onclick: function (e) {
      var b = e.currentTarget; b.classList.remove("spring"); void b.offsetWidth; b.classList.add("spring"); togglePick(p.id, null);
    } }, [picked ? rankLabel(state.ballot.indexOf(p.id)) : "+ Pick this Pitch"]);
    if (picked) voteBtn.classList.add("rk" + (state.ballot.indexOf(p.id) + 1));
    if (!picked) voteBtn.appendChild(svgIcon("arrow"));
    var pill = el("button", { type: "button", class: "ballot-pill", id: "ballotPill", "data-fb-id": "ballot-pill", "data-fb-label": "My Ballot Pill", onclick: function (e) { openBallot(e.currentTarget); } }, [el("span", { class: "bp-lbl", text: "My Ballot (" + state.ballot.length + "/3)" }), dots3()]);
    var how = el("button", { type: "button", class: "how", text: "Rules", "data-fb-id": "how-voting-works", "data-fb-label": "Link — Rules", onclick: function () { go("rules"); } });
    var meta = el("div", { class: "watch-meta", "data-fb-id": "watch-meta", "data-fb-label": "Pitch Info — " + p.title }, [
      el("div", { class: "avatar", "aria-hidden": "true", text: p.prov }),
      el("div", {}, [el("div", { class: "wm-school", text: p.school + " · " + p.grade }), el("div", { class: "wm-prov", text: p.provName })])
    ]);
    if (p.kind === "youtube") meta.appendChild(el("button", { type: "button", class: "remove-sub remove-sub-inline", text: "✕ Remove demo submission", onclick: function () { removeUserPitch(p.id); } }));
    var main = el("div", { class: "watch-main" }, [
      el("button", { type: "button", class: "back-link", onclick: function () { go("home"); } }, [svgIcon("back"), "All Pitches"]),
      player,
      el("h1", { class: "watch-title", text: p.title, "data-fb-id": "watch-title", "data-fb-label": "Watch Title — " + p.title }),
      meta,
      el("div", { class: "actions", id: "actions" }, [voteBtn, pill, how]),
      el("div", { class: "vote-msg", id: "voteMsg", role: "status" })
    ]);
    var up = el("aside", { class: "upnext", "aria-label": "Up Next", "data-fb-id": "up-next", "data-fb-label": "Up Next Rail" }, [el("h3", { text: "Up Next" })]);
    var others = allPitches().filter(function (o) { return o.id !== p.id; });
    var start = others.length ? 0 : 0;
    others.slice(start, start + 5).forEach(function (o) {
      var th = el("div", { class: "up-thumb" }, [posterImg(o, "")]);
      if (o.duration) th.appendChild(el("span", { class: "dur", text: o.duration }));
      up.appendChild(el("button", { type: "button", class: "up-item", "data-fb-id": "up-next-" + o.id, "data-fb-label": "Up Next — " + o.title, onclick: function () { go("watch", { id: o.id }); } }, [
        th, el("div", {}, [el("div", { class: "ut", text: o.title }), el("div", { class: "us", text: o.school }), el("div", { class: "us", text: o.provName })])
      ]));
    });
    var sec = el("div", { class: "shell", id: "watch" }, [renderTop("watch"), el("main", { class: "watch" }, [main, up])]);
    setTimeout(function () { syncPlayerCapture(); if (state.ballotSubmitted) showVoteMsg("Ballot cast! ✓"); }, 0);
    return sec;
  }
  function v_src(p) { return p.video; }
  function showMissing(player, p) {
    if (player.querySelector(".player-missing")) return;
    var v = player.querySelector("video"); if (v) v.style.display = "none";
    var m = el("div", { class: "player-missing" }, [posterImg(p, ""), el("span", { text: "Demo video preview" })]);
    var img = m.querySelector("img"); if (img) { img.style.position = "absolute"; img.style.inset = "0"; img.style.width = "100%"; img.style.height = "100%"; img.style.objectFit = "cover"; img.style.opacity = ".55"; }
    player.insertBefore(m, player.firstChild);
    syncPlayerCapture();
  }

  /* ----- ticket ballot (modal) ----- */
  var popover = null;
  var ballotAnchor = null;
  var ballotJustCast = false;
  function reducedMotion() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function closePopover() {
    if (popover) { popover.remove(); popover = null; }
    state.popoverOpen = false;
    document.body.classList.remove("ballot-open");
    renderBallotBar();
  }
  function resetDemoBallot() {
    state.ballot = []; state.ballotSubmitted = false; state.ballotSchool = null; state.usedCodes = {};
    saveBallot(); LS.set("bsxUsedCodes", {});
    ballotJustCast = false;
    closePopover(); refreshPicks(); showVoteMsg("");
    toast("Demo ballot reset.");
  }
  function openBallot(anchor) {
    if (state.view === "intro" || state.view === "splash") { finishIntro(); }
    if (popover) { closePopover(); return; }
    ballotAnchor = anchor || ballotAnchor;
    ballotJustCast = false;
    popover = el("div", { class: "ballot-overlay", id: "ballotOverlay" });
    popover.addEventListener("click", function (e) { if (e.target === popover && !state.fbOn) closePopover(); });
    document.body.appendChild(popover);
    state.popoverOpen = true;
    document.body.classList.add("ballot-open");
    renderBallotBar();
    renderBallot();
    // Final ballot appears with all 3 picks ready (auto-open after pick 3, or reopened): 4th piano cue.
    if (state.ballot.length === 3 && !state.ballotSubmitted) playSfx("ballot-open", 0);
  }
  function positionPopover() { /* v4 ballot is a centred modal; nothing to position */ }
  function rerenderBallot() { if (popover) renderBallot(); }
  function movePick(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= state.ballot.length) return;
    var t = state.ballot[i]; state.ballot[i] = state.ballot[j]; state.ballot[j] = t;
    saveBallot(); refreshPicks(); rerenderBallot();
  }
  function removePick(id) {
    var i = state.ballot.indexOf(id);
    if (i >= 0) state.ballot.splice(i, 1);
    saveBallot(); refreshPicks(); rerenderBallot();
  }
  var RANKS = [["1st", "3 pts"], ["2nd", "2 pts"], ["3rd", "1 pt"]];
  function sparkles(cls) {
    var w = el("div", { class: "sparkles " + (cls || ""), "aria-hidden": "true" });
    var spots = [[6, 18], [18, 70], [30, 8], [44, 84], [58, 14], [70, 76], [84, 30], [92, 62], [12, 44], [76, 50], [50, 4], [36, 60]];
    spots.forEach(function (sp, i) {
      var st = el("span", { text: i % 3 === 0 ? "✦" : "★" });
      st.style.left = sp[0] + "%"; st.style.top = sp[1] + "%"; st.style.animationDelay = (i * 0.18) + "s";
      st.style.fontSize = (10 + (i % 4) * 4) + "px";
      w.appendChild(st);
    });
    return w;
  }

  /* ----- Fancification Pack (Lane 1 craft SVGs) : decorative only, aria-hidden + pointer-events none ----- */
  var FANCY = "./assets/fancification/craft/";
  function fancyImg(file, cls) {
    return el("img", { class: cls, src: FANCY + file, alt: "", "aria-hidden": "true", draggable: "false", decoding: "async" });
  }
  function addCorners(host, tone) {
    if (!host || host.querySelector(":scope > .fx-corners")) return;
    var file = tone === "silver" ? "corner-bracket-silver.svg" : "corner-bracket-gold.svg";
    var wrap = el("span", { class: "fx-corners fx-corners-" + tone, "aria-hidden": "true" });
    ["tl", "tr", "bl", "br"].forEach(function (c) { wrap.appendChild(fancyImg(file, "fx-corner fx-" + c)); });
    host.appendChild(wrap);
  }
  function divider() { return fancyImg("spark-divider.svg", "fx-divider"); }
  function decorateFancies() {
    var splash = document.querySelector("#app .splash");
    if (splash) addCorners(splash, "gold");
    Array.prototype.forEach.call(document.querySelectorAll("#app .panel"), function (pn) {
      addCorners(pn, "gold");
      if (!pn.querySelector(":scope > .fx-divider")) pn.appendChild(divider());
    });
    Array.prototype.forEach.call(document.querySelectorAll("#app .rcard"), function (rc) {
      addCorners(rc, "silver");
      if (!rc.querySelector(":scope > .fx-divider")) rc.appendChild(divider());
    });
    Array.prototype.forEach.call(document.querySelectorAll("#app .fin"), function (f) { addCorners(f, "silver"); });
    var modal = document.querySelector("#submitModal .modal");
    if (modal) addCorners(modal, "silver");
  }
  function decorateBallotStage(stage) {
    if (!stage || stage.querySelector(":scope > .fx-perf")) return;
    stage.insertBefore(el("span", { class: "fx-perf fx-perf-l", "aria-hidden": "true" }), stage.firstChild);
    stage.insertBefore(el("span", { class: "fx-perf fx-perf-r", "aria-hidden": "true" }), stage.firstChild);
    var receipt = stage.querySelector(":scope > .ticket.receipt");
    if (receipt) {
      receipt.classList.add("ballot-done");
      var body = receipt.querySelector(".receipt-body");
      var stamp = receipt.querySelector(".stamp");
      if (body && stamp && !body.querySelector(".fx-seal")) {
        var seal = fancyImg("ticket-seal-stamp.svg", "fx-seal");
        body.insertBefore(seal, stamp);
      }
      if (body && !body.querySelector(".fx-divider")) {
        var perf = body.querySelector(".perf");
        var dv = divider();
        if (perf) body.insertBefore(dv, perf); else body.appendChild(dv);
      }
      receipt.appendChild(fancyImg("ticket-seal-stamp.svg", "fx-seal-corner"));
    } else {
      var ticket = stage.querySelector(":scope > .ticket");
      if (ticket) {
        addCorners(ticket, "gold");
        var head = ticket.querySelector(".ticket-head");
        if (head && !ticket.querySelector(":scope > .fx-divider")) {
          var d2 = divider(); d2.classList.add("fx-divider-ticket");
          if (head.nextSibling) ticket.insertBefore(d2, head.nextSibling); else ticket.appendChild(d2);
        }
      }
    }
  }

  /* ----- "Need a class code?" pop-open (Rules + ballot ticket) ----- */
  function classCodeHelp(where) {
    var pid = "codeHelp-" + where;
    var items = [
      ["Voting concept preview:", "If JA Canada adopts classroom ballots, each registered class gets a 1-use code so every school has an equal voice."],
      ["Students:", "Your class votes together as one team — no voting for your own school."],
      ["Testers:", "Tap Try a demo code."]
    ];
    var ul = el("ul", { class: "code-help-list" });
    items.forEach(function (it) {
      var txt = it[0] === "Testers:"
        ? [el("b", { text: it[0] }), " Tap ", el("span", { class: "code-help-chip", text: "Try a demo code" }), "."]
        : [el("b", { text: it[0] }), " " + it[1]];
      ul.appendChild(el("li", {}, txt));
    });
    var panel = el("div", { class: "code-help-panel", id: pid, hidden: true }, [ul]);
    var btn = el("button", { type: "button", class: "code-help-toggle", id: "codeHelpBtn-" + where, "aria-expanded": "false", "aria-controls": pid,
      "data-fb-id": "code-help-" + where, "data-fb-label": "Need a class code? (" + where + ")" }, [
      el("span", { class: "code-help-q", "aria-hidden": "true", text: "?" }),
      el("span", { class: "code-help-lbl", text: "Need a class code?" }),
      el("span", { class: "code-help-caret", "aria-hidden": "true", text: "▾" })
    ]);
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      panel.hidden = open;
    });
    return el("div", { class: "code-help code-help-" + where }, [btn, panel]);
  }

  function renderBallot() {
    if (!popover) return;
    popover.textContent = "";
    var stage = el("div", { class: "ballot-stage" });
    popover.appendChild(stage);
    if (state.ballotSubmitted) { stage.appendChild(renderReceipt()); decorateBallotStage(stage); return; }

    var ticket = el("div", { class: "ticket", id: "ballotTicket", role: "dialog", "aria-modal": "true", "aria-label": "Classroom Ballot — voting concept", "data-fb-id": "ballot-ticket", "data-fb-label": "Classroom Ballot Ticket" });
    ticket.appendChild(el("button", { type: "button", class: "ticket-x", "aria-label": "Close ballot", text: "×", onclick: closePopover }));
    var head = el("div", { class: "ticket-head" }, [
      sparkles("head-sparkles"),
      el("div", { class: "ticket-kicker", text: "★ VOTING CONCEPT BALLOT ★" }),
      el("h2", { class: "ticket-title", text: "My Top 3 Picks" }),
      el("div", { class: "ticket-sub", text: "For review · other schools only" })
    ]);
    ticket.appendChild(head);

    var slots = el("ol", { class: "slots", "aria-label": "Your ranked picks" });
    for (var i = 0; i < 3; i++) {
      var id = state.ballot[i];
      var p = id ? findPitch(id) : null;
      var rank = el("div", { class: "slot-rank" }, [el("b", { text: RANKS[i][0] }), el("small", { text: RANKS[i][1] })]);
      if (p) {
        var ctr = el("div", { class: "slot-ctl" }, [
          el("button", { type: "button", class: "mv", text: "▲", "aria-label": "Move " + p.title + " up", disabled: i === 0, onclick: (function (k) { return function () { movePick(k, -1); }; })(i) }),
          el("button", { type: "button", class: "mv", text: "▼", "aria-label": "Move " + p.title + " down", disabled: i === state.ballot.length - 1, onclick: (function (k) { return function () { movePick(k, 1); }; })(i) }),
          el("button", { type: "button", class: "mv rm", text: "×", "aria-label": "Remove " + p.title + " from ballot", onclick: (function (pid) { return function () { removePick(pid); }; })(id) })
        ]);
        slots.appendChild(el("li", { class: "slot filled", "data-fb-id": "ballot-slot-" + (i + 1), "data-fb-label": "Ballot Slot " + RANKS[i][0] }, [
          rank,
          el("div", { class: "slot-thumb" }, [posterImg(p, "")]),
          el("div", { class: "slot-txt" }, [el("div", { class: "slot-title", text: p.title }), el("span", { class: "slot-badge", text: p.prov + " · " + p.school })]),
          ctr
        ]));
      } else {
        slots.appendChild(el("li", { class: "slot empty" }, [
          rank,
          el("button", { type: "button", class: "slot-pick", onclick: function () { closePopover(); if (state.view !== "home") go("home"); } }, [el("span", { class: "slot-plus", "aria-hidden": "true", text: "+" }), "Pick a pitch"])
        ]));
      }
    }
    ticket.appendChild(slots);

    // perforated ticket-stub divider
    ticket.appendChild(el("div", { class: "perf", "aria-hidden": "true" }, [el("i", { class: "notch l" }), el("i", { class: "notch r" })]));

    var stub = el("div", { class: "stub" });
    stub.appendChild(el("div", { class: "stub-label" }, [el("span", { class: "stub-ico", "aria-hidden": "true", text: "✐" }), "Classroom Code"]));
    var inp = el("input", { type: "text", id: "codeInput", class: "code-input", placeholder: "Your code", "aria-label": "Classroom code from your teacher", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: "20" });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitBallot(inp.value); } });
    var demo = el("button", { type: "button", class: "demo-chip", id: "tryDemoCode", text: "Try a demo code", onclick: revealDemoCode });
    stub.appendChild(el("form", { class: "code-stamp", onsubmit: function (e) { e.preventDefault(); submitBallot(inp.value); } }, [inp]));
    stub.appendChild(classCodeHelp("ballot"));
    stub.appendChild(el("div", { class: "demo-code-row" }, [demo, el("span", { class: "stub-hint", text: "1 use · 1 ballot per class" })]));
    stub.appendChild(el("div", { class: "code-msg", id: "codeMsg", role: "status", "aria-live": "polite" }));
    var drop = el("button", { type: "button", class: "btn-gold drop-btn", id: "submitBallotBtn", "data-fb-id": "drop-ballot", "data-fb-label": "Button — Drop Ballot", onclick: function () { submitBallot(inp.value); } }, ["Drop Ballot!", el("span", { class: "drop-ico", "aria-hidden": "true", text: "▼" })]);
    stub.appendChild(drop);
    ticket.appendChild(stub);
    stage.appendChild(ticket);
    decorateBallotStage(stage);
    stage.appendChild(el("div", { class: "ballot-box", id: "ballotBox", "aria-hidden": "true" }, [el("div", { class: "box-slot" }), el("div", { class: "box-front", text: "★ BALLOT BOX ★" })]));
    setTimeout(function () { var i = document.getElementById("codeInput"); if (i && !isMobile() && !state.fbOn && state.ballot.length === 3) i.focus({ preventScroll: true }); }, 0);
  }
  function renderReceipt() {
    var card = el("div", { class: "ticket receipt" + (ballotJustCast ? " just-cast" : ""), id: "ballotReceipt", role: "dialog", "aria-modal": "true", "aria-label": "Ballot cast", "data-fb-id": "ballot-receipt", "data-fb-label": "Ballot Cast Receipt" });
    card.appendChild(el("button", { type: "button", class: "ticket-x", "aria-label": "Close", text: "×", onclick: closePopover }));
    card.appendChild(el("div", { class: "ticket-head" }, [sparkles("head-sparkles"), el("div", { class: "ticket-kicker", text: "★ VOTING CONCEPT BALLOT ★" })]));
    var body = el("div", { class: "receipt-body" });
    body.appendChild(sparkles("burst"));
    body.appendChild(el("div", { class: "stamp", id: "ballotStamp" }, [el("span", { text: "BALLOT" }), el("span", { text: "CAST! ✓" })]));
    var ol = el("ol", { class: "receipt-list", "aria-label": "Your ranked picks" });
    state.ballot.forEach(function (id, i) {
      var p = findPitch(id); if (!p) return;
      ol.appendChild(el("li", {}, [el("span", { class: "rl-rank", text: RANKS[i] ? RANKS[i][0] : String(i + 1) }), el("span", { class: "rl-title", text: p.title }), el("span", { class: "slot-badge", text: p.prov })]));
    });
    body.appendChild(ol);
    if (state.ballotSchool) body.appendChild(el("p", { class: "receipt-from", text: "From " + state.ballotSchool }));
    body.appendChild(el("div", { class: "perf", "aria-hidden": "true" }, [el("i", { class: "notch l" }), el("i", { class: "notch r" })]));
    body.appendChild(el("div", { class: "receipt-actions" }, [
      el("button", { type: "button", class: "btn-gold", id: "receiptViewAll", onclick: function () { closePopover(); go("home"); } }, ["View All Pitches"]),
      el("button", { type: "button", class: "link-quiet", id: "resetDemoBallot", onclick: resetDemoBallot }, ["Reset Demo Ballot"])
    ]));
    card.appendChild(body);
    return card;
  }
  function revealDemoCode() {
    var inp = document.getElementById("codeInput");
    var codes = Object.keys(DEMO_CODES);
    var pick = null;
    // Prefer an unused code whose classroom is not among the current picks, so the demo can be completed.
    for (var i = 0; i < codes.length; i++) { if (!state.usedCodes[codes[i]] && state.ballot.indexOf(DEMO_CODES[codes[i]]) < 0) { pick = codes[i]; break; } }
    if (!pick) for (var j = 0; j < codes.length; j++) { if (!state.usedCodes[codes[j]]) { pick = codes[j]; break; } }
    var row = document.querySelector(".demo-code-row");
    var old = document.getElementById("demoCodeShown"); if (old) old.remove();
    if (!pick) { if (row) row.appendChild(el("span", { id: "demoCodeShown", class: "code-msg", text: "All demo codes used. Tap Reset Demo Ballot." })); return; }
    if (inp) { inp.value = pick; inp.focus({ preventScroll: true }); }
    if (row) row.insertBefore(el("span", { id: "demoCodeShown", class: "demo-shown", text: "Demo: " + pick }), row.firstChild.nextSibling);
    say("", false);
  }
  function say(t, ok) { var msg = document.getElementById("codeMsg"); if (msg) { msg.textContent = t; msg.classList.toggle("ok", !!ok); msg.classList.toggle("show", !!t); } }
  function submitBallot(raw) {
    var code = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    if (state.ballot.length < 3) { say("Pick " + (3 - state.ballot.length) + " more pitch" + (3 - state.ballot.length === 1 ? "" : "es") + " first! (" + state.ballot.length + "/3)"); shakeTicket(); return; }
    if (!code) { say("Enter your classroom code first."); shakeTicket(); return; }
    if (!DEMO_CODES[code]) { say("Hmm, that code didn't work. Check it and try again."); shakeTicket(); return; }
    if (state.usedCodes[code]) { say("Oops! This code was already used."); shakeTicket(); return; }
    var ownId = DEMO_CODES[code];
    var own = findPitch(ownId);
    if (state.ballot.indexOf(ownId) >= 0) { say("That's your own school! Swap " + (own ? own.title : "it") + " for another school's pitch."); shakeTicket(); return; }
    state.usedCodes[code] = { picks: state.ballot.slice(), at: new Date().toISOString() };
    LS.set("bsxUsedCodes", state.usedCodes);
    state.ballotSubmitted = true; state.ballotSchool = own ? own.school : null; saveBallot();
    refreshPicks();
    playSfx("ballot-drop", 2);
    showVoteMsg("Ballot cast! ✓");
    var ticket = document.getElementById("ballotTicket");
    var box = document.getElementById("ballotBox");
    var finish = function () {
      ballotJustCast = true;
      if (popover) renderBallot();
      refreshPicks();
    };
    if (ticket && !reducedMotion()) {
      var btn = document.getElementById("submitBallotBtn"); if (btn) btn.disabled = true;
      if (box) box.classList.add("show");
      ticket.classList.add("dropping");
      setTimeout(finish, 820);
    } else finish();
  }
  function shakeTicket() {
    var t = document.getElementById("ballotTicket");
    if (!t || reducedMotion()) return;
    t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake");
  }

  /* ----- first-timer rules ----- */
  function renderRules() {
    var cards = el("div", { class: "rules-grid", "data-fb-id": "rules-cards", "data-fb-label": "Rules Cards" });

    // 1. Who enters
    cards.appendChild(el("article", { class: "rcard", "data-fb-id": "rules-who", "data-fb-label": "Rules — Who Enters" }, [
      el("div", { class: "rc-head" }, [el("span", { class: "rc-num", text: "1" }), el("h2", { text: "Who Enters" })]),
      el("div", { class: "rc-icons", "aria-hidden": "true" }, [el("span", { class: "rc-big", text: "6·7·8" })]),
      el("ul", { class: "rc-list" }, [
        el("li", {}, [el("b", { text: "Grades 6–8" }), " classrooms across Canada"]),
        el("li", {}, ["Teams of ", el("b", { text: "2 students" })]),
        el("li", {}, ["A ", el("b", { text: "pitch video" }), " (up to 3 min), uploaded to JA Canada"])
      ])
    ]));

    // 2. How to vote
    var steps = [
      ["▶", "Watch", "the pitch videos"],
      ["★", "Pick your top 3", "from other schools"],
      ["🔑", "Enter your code", "1-use classroom code"],
      ["▼", "Drop your ballot!", "1 ballot per classroom"]
    ];
    var ol = el("ol", { class: "vote-steps" });
    steps.forEach(function (st, i) {
      ol.appendChild(el("li", {}, [el("span", { class: "vs-ico", "aria-hidden": "true", text: st[0] }), el("div", {}, [el("b", { text: st[1] }), el("span", { text: st[2] })])]));
    });
    cards.appendChild(el("article", { class: "rcard rcard-vote", "data-fb-id": "rules-vote", "data-fb-label": "Rules — How to Vote" }, [
      el("div", { class: "rc-head" }, [el("span", { class: "rc-num", text: "2" }), el("h2", { text: "Voting Concept" })]),
      ol,
      el("div", { class: "pts", "aria-label": "Points: 1st place 3 points, 2nd place 2 points, 3rd place 1 point" }, [
        el("span", { class: "pt p1" }, [el("b", { text: "1st" }), "3 pts"]),
        el("span", { class: "pt p2" }, [el("b", { text: "2nd" }), "2 pts"]),
        el("span", { class: "pt p3" }, [el("b", { text: "3rd" }), "1 pt"])
      ]),
      classCodeHelp("rules")
    ]));

    // 3. How the 5 finalists win
    cards.appendChild(el("article", { class: "rcard", "data-fb-id": "rules-finalists", "data-fb-label": "Rules — How the 5 Finalists Win" }, [
      el("div", { class: "rc-head" }, [el("span", { class: "rc-num", text: "3" }), el("h2", { text: "How the 5 Finalists Win" })]),
      el("div", { class: "finalists" }, [
        el("div", { class: "fin" }, [el("span", { class: "fin-n", text: "4" }), el("div", {}, [el("b", { text: "JA Canada Young Innovators panel" }), el("span", { text: "picks 4 finalists" })])]),
        el("div", { class: "fin" }, [el("span", { class: "fin-n", text: "1" }), el("div", {}, [el("b", { text: "People's Choice wildcard" }), el("span", { text: "5th finalist" }), el("span", { text: "YouTube views, likes, comments & shares" })])])
      ]),
      el("p", { class: "fair", text: "★ Top-3 Classroom Ballot in this preview = voting concept for review" })
    ]));

    // 4. Dates & prize
    cards.appendChild(el("article", { class: "rcard", "data-fb-id": "rules-dates", "data-fb-label": "Rules — Dates and Prize" }, [
      el("div", { class: "rc-head" }, [el("span", { class: "rc-num", text: "4" }), el("h2", { text: "Dates & Prize" })]),
      el("ul", { class: "dates" }, [
        el("li", {}, [el("b", { text: "Apr 10–30" }), el("span", { text: "Semifinals" })]),
        el("li", {}, [el("b", { text: "May 1" }), el("span", { text: "Top 5 announced" })]),
        el("li", {}, [el("b", { text: "First week of June" }), el("span", { text: "Grand Finale" })])
      ]),
      el("div", { class: "prize" }, [el("span", { class: "prize-star", "aria-hidden": "true", text: "★" }), el("b", { text: "Grand prize tuition scholarship (amount TBD)" })])
    ]));

    var cta = el("button", { type: "button", class: "btn-gold rules-cta", id: "rulesCta", "data-fb-id": "rules-cta", "data-fb-label": "Button — Got It, Let's Vote", onclick: function () {
      go("home");
      if (state.ballot.length) setTimeout(function () { openBallot(document.getElementById("ballotBar")); }, 60);
    } }, ["Got It — Let's Vote!"]);
    var main = el("main", { class: "rules", id: "rules", "data-fb-id": "rules", "data-fb-label": "Rules Page" }, [
      el("h1", { class: "rules-title", text: "How It Works" }),
      cards,
      cta,
      el("div", { class: "demo-mobile rules-demo" }, [el("i"), "DEMO PREVIEW · FICTIONAL SCHOOLS"]),
      el("div", { class: "rules-demo-desktop" }, [el("i"), "DEMO PREVIEW · FICTIONAL SCHOOLS"])
    ]);
    return el("div", { class: "shell", id: "rulesShell" }, [renderTop("rules"), main]);
  }

  /* ----- submit pitch modal ----- */
  var submitModal = document.getElementById("submitModal");
  var lastFocus = null;
  function openSubmit() {
    lastFocus = document.activeElement;
    submitModal.hidden = false;
    document.getElementById("submitForm").reset();
    ["urlErr", "titleErr", "schoolErr"].forEach(function (id) { document.getElementById(id).hidden = true; });
    document.getElementById("ytPreview").hidden = true;
    document.getElementById("titleCount").textContent = "0";
    document.getElementById("fGrade").value = "Grade 7";
    setTimeout(function () { if (!state.fbOn) document.getElementById("fUrl").focus(); }, 30);
  }
  function closeSubmit() { submitModal.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  document.getElementById("submitClose").addEventListener("click", closeSubmit);
  document.getElementById("submitCancel").addEventListener("click", closeSubmit);
  submitModal.addEventListener("click", function (e) { if (e.target === submitModal && !state.fbOn) closeSubmit(); });
  function showErr(id, text) { var e = document.getElementById(id); e.textContent = text; e.hidden = !text; }
  function updatePreview() {
    var val = document.getElementById("fUrl").value;
    var id = parseYouTubeId(val);
    var prev = document.getElementById("ytPreview");
    if (id) {
      document.getElementById("ytPreviewImg").src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
      prev.hidden = false; showErr("urlErr", ""); document.getElementById("fUrl").classList.remove("invalid");
    } else {
      prev.hidden = true;
      if (val.trim()) { showErr("urlErr", "Not a YouTube link. Try https://youtu.be/…"); document.getElementById("fUrl").classList.add("invalid"); }
      else { showErr("urlErr", ""); document.getElementById("fUrl").classList.remove("invalid"); }
    }
    return id;
  }
  document.getElementById("fUrl").addEventListener("input", updatePreview);
  document.getElementById("fUrl").addEventListener("change", updatePreview);
  document.getElementById("fTitle").addEventListener("input", function (e) { document.getElementById("titleCount").textContent = String(e.target.value.length); });
  document.getElementById("submitForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var id = updatePreview();
    var title = document.getElementById("fTitle").value.trim().slice(0, 60);
    var school = document.getElementById("fSchool").value.trim().slice(0, 80);
    var prov = document.getElementById("fProv").value;
    var grade = document.getElementById("fGrade").value;
    var ok = true;
    if (!id) { showErr("urlErr", "Paste a YouTube link first."); document.getElementById("fUrl").classList.add("invalid"); ok = false; }
    if (!title) { showErr("titleErr", "Please add a pitch title."); ok = false; } else showErr("titleErr", "");
    if (!school) { showErr("schoolErr", "Please add the school name."); ok = false; } else showErr("schoolErr", "");
    if (!PROV_NAMES[prov]) prov = "ON";
    if (["Grade 6", "Grade 7", "Grade 8"].indexOf(grade) < 0) grade = "Grade 7";
    if (!ok) return;
    var pitch = { id: "yt-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6), kind: "youtube", videoId: id, title: title, school: school, prov: prov, provName: PROV_NAMES[prov], region: regionOf(prov), grade: grade, duration: "", createdAt: new Date().toISOString() };
    state.userPitches.unshift(pitch);
    LS.set("bsxUserPitches", state.userPitches);
    closeSubmit();
    state.chip = "All Pitches"; state.search = "";
    if (state.view !== "home") go("home"); else { refreshChips(); refreshGrid(); }
    toast("“" + title + "” was added to the pitch grid.");
  });
  function removeUserPitch(id) {
    state.userPitches = state.userPitches.filter(function (p) { return p.id !== id; });
    LS.set("bsxUserPitches", state.userPitches);
    var bi = state.ballot.indexOf(id); if (bi >= 0) { state.ballot.splice(bi, 1); saveBallot(); }
    if (state.view === "watch" && state.watchId === id) go("home"); else { refreshGrid(); renderBallotBar(); }
    toast("Demo submission removed.");
  }

  /* ---------------- feedback mode ---------------- */
  var reviewBar = document.getElementById("reviewBar");
  var drawer = document.getElementById("fbDrawer");
  var pinsLayer = document.getElementById("pinsLayer");
  function enterFeedback() {
    state.fbOn = true; render();
    // Desktop: open the side drawer right away. Mobile: keep the bottom sheet closed so the page stays tappable; it opens when a pin is dropped.
    if (isMobile()) closeDrawer(); else openDrawer(false);
  }
  function exitFeedback() { state.fbOn = false; discardPending(); closeDrawer(); render(); }
  document.getElementById("exitFb").addEventListener("click", exitFeedback);
  document.getElementById("rbCount").addEventListener("click", function () { if (drawerOpen) closeDrawer(); else openDrawer(false); });
  document.getElementById("rbCount").setAttribute("role", "button");
  document.getElementById("rbCount").setAttribute("tabindex", "0");
  document.getElementById("rbCount").setAttribute("title", "Show all notes");
  function renderReviewBar() {
    reviewBar.hidden = !state.fbOn;
    if (state.fbOn) {
      // place right after the top bar if present, otherwise at top of body
      var top = app.querySelector(".top");
      if (top && top.parentNode) top.parentNode.insertBefore(reviewBar, top.nextSibling);
      else app.insertBefore(reviewBar, app.firstChild);
    }
    document.getElementById("rbCount").textContent = state.notes.length + (state.notes.length === 1 ? " Note" : " Notes");
  }
  function pageView() {
    if (state.view === "splash") return "splash";
    if (state.view === "intro") return "intro";
    if (state.view === "rules") return state.popoverOpen ? "ballot" : "rules";
    if (state.view === "watch") return "watch:" + state.watchId;
    if (!submitModal.hidden) return "submit-modal";
    if (state.popoverOpen) return "ballot";
    return "home";
  }
  function syncPlayerCapture() {
    var player = document.getElementById("player");
    if (!player) return;
    var cap = player.querySelector(".fb-capture");
    if (state.fbOn && !cap) {
      cap = el("div", { class: "fb-capture", "data-fb-id": "watch-player", "data-fb-label": "Pitch Video Player", "aria-hidden": "true" });
      player.appendChild(cap);
    } else if (!state.fbOn && cap) cap.remove();
  }
  function syncFeedbackUI() {
    syncPlayerCapture();
    drawer.hidden = !(state.fbOn && drawerOpen);
    document.body.classList.toggle("fb-drawer-open", state.fbOn && drawerOpen && !isMobile());
  }
  var drawerOpen = false;
  function openDrawer(focusText) { drawerOpen = true; syncFeedbackUI(); renderNotesList(); syncReviewerPills(); if (focusText) setTimeout(function () { document.getElementById("fbText").focus({ preventScroll: true }); }, 50); }
  function closeDrawer() { drawerOpen = false; syncFeedbackUI(); }
  document.getElementById("fbClose").addEventListener("click", function () { discardPending(); closeDrawer(); });

  function labelFor(target) {
    var t = target && target.closest ? target.closest("[data-fb-id]") : null;
    if (t) return { id: t.getAttribute("data-fb-id"), label: t.getAttribute("data-fb-label") || t.getAttribute("data-fb-id"), node: t };
    if (!target || target === document.body || target === document.documentElement) return { id: "page", label: "Page Background", node: null };
    var tag = target.tagName ? target.tagName.toLowerCase() : "element";
    var txt = (target.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return { id: tag, label: (txt ? txt : tag), node: target };
  }
  function isUiTarget(t) {
    if (!t || !t.closest) return false;
    return !!(t.closest("[data-fb-ui]") || t.closest("#toast"));
  }
  document.addEventListener("click", function (e) {
    if (!state.fbOn) return;
    if (!e.isTrusted) return; // programmatic clicks (e.g. export download link) pass through
    if (isUiTarget(e.target)) return;
    // find the real element under the point (skip pins)
    var target = e.target;
    e.preventDefault(); e.stopPropagation();
    if (target.classList && target.classList.contains("pin")) return;
    dropPin(e.clientX, e.clientY, target);
  }, true);
  // prevent form submits / navigation via keyboard while in feedback mode? leave keyboard alone.
  var ringNode = null;
  function clearRing() { if (ringNode) { ringNode.classList.remove("fb-ring"); ringNode = null; } }
  function dropPin(cx, cy, target) {
    if (state.pendingPin) discardPending();
    var info = labelFor(target);
    var docW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, 1);
    var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, 1);
    var x = cx + window.scrollX, y = cy + window.scrollY;
    state.pendingPin = {
      xPercent: Math.round(x / docW * 1000) / 10,
      yPercent: Math.round(y / docH * 1000) / 10,
      pageX: x, pageY: y,
      elementSelector: info.node && info.node.hasAttribute("data-fb-id") ? "[data-fb-id='" + info.id + "']" : info.id,
      elementLabel: info.label,
      pageView: pageView()
    };
    state.editingId = null;
    clearRing();
    if (info.node) { info.node.classList.add("fb-ring"); ringNode = info.node; }
    document.getElementById("fbText").value = "";
    document.getElementById("fbMsg").hidden = true;
    openDrawer(true);
    updatePinnedTo();
    renderPins();
  }
  function discardPending() { if (state.pendingPin) { state.pendingPin = null; clearRing(); renderPins(); updatePinnedTo(); } state.editingId = null; }
  function updatePinnedTo() {
    var t = document.getElementById("pinnedToText");
    if (state.editingId) { var n = state.notes.filter(function (x) { return x.pinId === state.editingId; })[0]; t.textContent = "Editing · Pinned to: " + (n ? n.elementLabel : ""); }
    else if (state.pendingPin) t.textContent = "Pinned to: " + state.pendingPin.elementLabel;
    else t.textContent = "Click anywhere to drop a pin";
  }
  function renderPins() {
    pinsLayer.textContent = "";
    var pv = pageView();
    var docW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, 1);
    var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, 1);
    state.notes.forEach(function (n, i) {
      if (!state.fbOn && false) return;
      if (n.pageView !== pv && !(pv === "submit-modal" && n.pageView === "home")) return;
      var pin = el("div", { class: "pin", "data-pin-id": n.pinId, title: n.elementLabel, role: "button", tabindex: "0", "aria-label": "Note " + (i + 1) + " pinned to " + n.elementLabel }, [el("span", { text: String(i + 1) })]);
      pin.style.left = (n.xPercent / 100 * docW) + "px";
      pin.style.top = (n.yPercent / 100 * docH) + "px";
      pin.addEventListener("click", function (e) { e.stopPropagation(); if (!state.fbOn) { state.fbOn = true; render(); } openDrawer(false); highlightPin(n.pinId); });
      pinsLayer.appendChild(pin);
    });
    if (state.pendingPin) {
      var pp = el("div", { class: "pin unsaved", "aria-hidden": "true" }, [el("span", { text: String(state.notes.length + 1) })]);
      pp.style.left = state.pendingPin.pageX + "px"; pp.style.top = state.pendingPin.pageY + "px";
      pinsLayer.appendChild(pp);
    }
    pinsLayer.style.display = (state.fbOn || state.notes.length) ? "block" : "none";
    if (!state.fbOn) pinsLayer.style.display = "none";
  }
  window.addEventListener("resize", function () { renderPins(); if (state.view === "intro" && isMobile()) scrollIntroTo(state.introPanel, true); });

  function syncReviewerPills() {
    Array.prototype.forEach.call(document.querySelectorAll("#reviewerPills button"), function (b) { b.setAttribute("aria-checked", b.getAttribute("data-rev") === state.reviewer ? "true" : "false"); });
    var o = document.getElementById("revOtherName"); o.hidden = state.reviewer !== "Other"; o.value = state.reviewerName || "";
  }
  Array.prototype.forEach.call(document.querySelectorAll("#reviewerPills button"), function (b) {
    b.addEventListener("click", function () { state.reviewer = b.getAttribute("data-rev"); LS.set("bsxReviewer", { reviewer: state.reviewer, reviewerName: state.reviewerName }); syncReviewerPills(); });
  });
  document.getElementById("revOtherName").addEventListener("input", function (e) { state.reviewerName = e.target.value.trim().slice(0, 40); LS.set("bsxReviewer", { reviewer: state.reviewer, reviewerName: state.reviewerName }); });

  function isoLocal(d) {
    var off = -d.getTimezoneOffset(); var sign = off >= 0 ? "+" : "-"; off = Math.abs(off);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) + sign + p(Math.floor(off / 60)) + ":" + p(off % 60);
  }
  function makePinId(reviewer) {
    var z = new Date().toISOString().replace(/\.\d+Z$/, "Z").replace(/:/g, "-");
    var seq = String(state.notes.length + 1); while (seq.length < 4) seq = "0" + seq;
    return "fb_" + z + "_" + String(reviewer || "other").toLowerCase().replace(/[^a-z0-9]/g, "") + "_" + seq;
  }
  document.getElementById("fbSave").addEventListener("click", function () {
    var text = document.getElementById("fbText").value.trim().slice(0, 10000);
    var msg = document.getElementById("fbMsg");
    if (!state.pendingPin && !state.editingId) { msg.textContent = "Click anywhere to drop a pin first."; msg.hidden = false; return; }
    if (!text) { msg.textContent = "Please write a note before saving."; msg.hidden = false; return; }
    var now = isoLocal(new Date());
    if (state.editingId) {
      state.notes.forEach(function (n) { if (n.pinId === state.editingId) { n.essayText = text; n.updatedAt = now; n.reviewer = state.reviewer; if (state.reviewer === "Other") n.reviewerName = state.reviewerName; else delete n.reviewerName; } });
      state.editingId = null;
    } else {
      var note = {
        pinId: makePinId(state.reviewer),
        reviewer: state.reviewer,
        pageView: state.pendingPin.pageView,
        elementSelector: state.pendingPin.elementSelector,
        elementLabel: state.pendingPin.elementLabel,
        xPercent: state.pendingPin.xPercent,
        yPercent: state.pendingPin.yPercent,
        essayText: text,
        createdAt: now,
        updatedAt: now,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        device: isMobile() ? "mobile" : "desktop",
        status: "open"
      };
      if (state.reviewer === "Other") note.reviewerName = state.reviewerName;
      state.notes.push(note);
      state.pendingPin = null;
    }
    LS.set("bsxFeedbackNotes", state.notes);
    document.getElementById("fbText").value = "";
    if (isMobile()) closeDrawer(); // free the page so the next pin can be dropped; "N Notes" badge reopens the sheet
    msg.hidden = true;
    clearRing();
    updatePinnedTo();
    renderReviewBar();
    renderPins();
    renderNotesList();
  });
  document.getElementById("fbCancelNote").addEventListener("click", function () { discardPending(); document.getElementById("fbText").value = ""; document.getElementById("fbMsg").hidden = true; renderNotesList(); });

  function canEdit(n) { return n.reviewer === state.reviewer && (state.reviewer !== "Other" || (n.reviewerName || "") === (state.reviewerName || "")); }
  function renderNotesList() {
    var list = document.getElementById("notesList");
    list.textContent = "";
    document.getElementById("allNotesHead").textContent = "All Notes (" + state.notes.length + ")";
    document.getElementById("notesEmpty").hidden = state.notes.length > 0;
    state.notes.forEach(function (n, i) {
      var body = el("div", {}, [
        el("div", { class: "nt" }, [n.elementLabel, el("small", { text: n.reviewer === "Other" && n.reviewerName ? n.reviewerName : n.reviewer })]),
        el("div", { class: "nb", text: n.essayText })
      ]);
      if (canEdit(n)) {
        body.appendChild(el("div", { class: "na" }, [
          el("button", { type: "button", text: "Edit", onclick: function (e) { e.stopPropagation(); state.editingId = n.pinId; state.pendingPin = null; document.getElementById("fbText").value = n.essayText; updatePinnedTo(); openDrawer(true); goToNote(n); } }),
          el("button", { type: "button", text: "Delete", onclick: function (e) { e.stopPropagation(); state.notes = state.notes.filter(function (x) { return x.pinId !== n.pinId; }); LS.set("bsxFeedbackNotes", state.notes); if (state.editingId === n.pinId) state.editingId = null; renderReviewBar(); renderPins(); renderNotesList(); } })
        ]));
      }
      var li = el("li", { class: "note", "data-pin-id": n.pinId, tabindex: "0", onclick: function () { goToNote(n); }, onkeydown: function (e) { if (e.key === "Enter") goToNote(n); } }, [el("span", { class: "nn", text: String(i + 1) }), body]);
      list.appendChild(li);
    });
  }
  function goToNote(n) {
    var navigate = function () {
      var pin = pinsLayer.querySelector('[data-pin-id="' + n.pinId.replace(/"/g, "") + '"]');
      if (pin) { pin.scrollIntoView({ behavior: "smooth", block: "center" }); highlightPin(n.pinId); }
    };
    if (n.pageView !== pageView()) {
      if (n.pageView.indexOf("watch:") === 0) { var id = n.pageView.slice(6); if (findPitch(id)) { go("watch", { id: id }); setTimeout(navigate, 80); return; } }
      else if (n.pageView === "splash") { go("splash"); setTimeout(navigate, 80); return; }
      else if (n.pageView === "intro") { go("intro", { replay: true }); setTimeout(navigate, 80); return; }
      else if (n.pageView === "rules") { go("rules"); setTimeout(navigate, 80); return; }
      else { go("home"); setTimeout(navigate, 80); return; }
    }
    navigate();
  }
  function highlightPin(id) {
    Array.prototype.forEach.call(pinsLayer.querySelectorAll(".pin"), function (p) { p.classList.remove("hl"); });
    var pin = pinsLayer.querySelector('[data-pin-id="' + id.replace(/"/g, "") + '"]');
    if (pin) { void pin.offsetWidth; pin.classList.add("hl"); }
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  document.getElementById("exportJson").addEventListener("click", function () { download("brightsparx-feedback-notes.json", JSON.stringify(state.notes, null, 2), "application/json"); });
  document.getElementById("exportCsv").addEventListener("click", function () {
    var cols = ["pinId", "reviewer", "pageView", "elementLabel", "essayText", "createdAt"];
    function q(v) { v = v === undefined || v === null ? "" : String(v); return '"' + v.replace(/"/g, '""') + '"'; }
    var rows = [cols.join(",")].concat(state.notes.map(function (n) { return cols.map(function (c) { return q(c === "reviewer" && n.reviewer === "Other" && n.reviewerName ? "Other (" + n.reviewerName + ")" : n[c]); }).join(","); }));
    download("brightsparx-feedback-notes.csv", rows.join("\r\n"), "text/csv");
  });

  /* ---------------- keyboard ---------------- */
  document.addEventListener("keydown", function (e) {
    if (!booted) return; // preview gate still locked
    if (e.key === "Escape") {
      if (!submitModal.hidden) { closeSubmit(); return; }
      if (popover) { closePopover(); return; }
      if (state.searchOpen && isMobile()) { closeMobileSearch(); return; }
      if (state.fbOn && drawerOpen) { discardPending(); closeDrawer(); return; }
      if (state.view === "intro" && state.introReplay) { finishIntro(); return; }
      if (state.fbOn) { exitFeedback(); return; }
      return;
    }
    if (state.view === "splash" && (e.key === "Enter" || e.key === " ")) {
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (state.fbOn) return;
      e.preventDefault(); startIntro();
    }
    if (state.view === "intro" && isMobile() && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      if (e.key === "ArrowRight" && state.introPanel < 2) scrollIntroTo(state.introPanel + 1);
      if (e.key === "ArrowLeft" && state.introPanel > 0) scrollIntroTo(state.introPanel - 1);
    }
  });
  function closeMobileSearch() {
    state.searchOpen = false;
    var sb = document.getElementById("searchBox"); if (sb) sb.classList.remove("open");
  }
  // mobile search panel: tap outside it (and not on the search icon) closes it
  document.addEventListener("pointerdown", function (e) {
    if (!state.searchOpen || !isMobile()) return;
    var t = e.target;
    if (t.closest && (t.closest("#searchBox") || t.closest("#mSearchBtn"))) return;
    closeMobileSearch();
  }, true);
  document.addEventListener("click", function (e) {
    var path = e.composedPath ? e.composedPath() : [];
    var inside = popover && (popover.contains(e.target) || path.indexOf(popover) >= 0);
    if (popover && !inside && !(e.target.closest && (e.target.closest("#ballotPill") || e.target.closest("#ballotBar") || e.target.closest("#ballotOverlay") || e.target.closest("#mVoteBtn") || e.target.closest(".navlink")))) closePopover();
  });
  window.addEventListener("resize", function () { if (popover) positionPopover(document.getElementById("ballotPill") || document.querySelector("#ballotBar .btn-gold")); syncFeedbackUI(); });


  /* ---------------- preview access gate ---------------- */
  var GATE_SALT = "bsx-preview-2026";
  var GATE_HASH = "378f18e493cd8a1a5971cf33165468dd5afcb98bcf385b2c20589861ca3a3cea";
  var GATE_KEY = "bsxPreviewUnlocked";
  var gate = document.getElementById("previewGate");
  var booted = false;
  function boot() { if (booted) return; booted = true; decorateFancies(); initialRoute(); }
  function unlockPreview() {
    SS.set(GATE_KEY, "1");
    document.body.classList.remove("gate-locked");
    if (gate) gate.hidden = true;
    boot();
  }
  function sha256Hex(str) {
    var bytes = new TextEncoder().encode(str);
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest("SHA-256", bytes).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    }
    return Promise.resolve(sha256Fallback(bytes));
  }
  function sha256Fallback(bytes) {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = bytes.length, bitLen = l * 8;
    var withPad = new Uint8Array(((l + 9 + 63) >> 6) << 6);
    withPad.set(bytes); withPad[l] = 0x80;
    var dv = new DataView(withPad.buffer);
    dv.setUint32(withPad.length - 4, bitLen >>> 0); dv.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));
    var W = new Array(64);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < withPad.length; off += 64) {
      for (var i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rr(W[i-15],7) ^ rr(W[i-15],18) ^ (W[i-15] >>> 3);
        var s1 = rr(W[i-2],17) ^ rr(W[i-2],19) ^ (W[i-2] >>> 10);
        W[i] = (W[i-16] + s0 + W[i-7] + s1) | 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25), ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        var S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22), mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) | 0;
        h=g; g=f; f=e; e=(d + t1)|0; d=c; c=b; b=a; a=(t1 + t2)|0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0; H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    return H.map(function (x) { return ("0000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
  }
  if (!gate || SS.get(GATE_KEY) === "1") {
    if (gate) gate.hidden = true;
    boot();
  } else {
    document.body.classList.add("gate-locked");
    var gateForm = document.getElementById("gateForm");
    var gatePw = document.getElementById("gatePw");
    var gateErr = document.getElementById("gateErr");
    setTimeout(function () { gatePw.focus({ preventScroll: true }); }, 0);
    gateForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var entered = gatePw.value;
      sha256Hex(GATE_SALT + entered).then(function (hex) {
        if (hex === GATE_HASH) { gatePw.value = ""; unlockPreview(); }
        else {
          gateErr.hidden = false;
          gatePw.setAttribute("aria-invalid", "true");
          gatePw.select();
        }
      });
    });
    gatePw.addEventListener("input", function () { gateErr.hidden = true; gatePw.removeAttribute("aria-invalid"); });
  }
})();
