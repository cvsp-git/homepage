/* Infinite scroll (Publications, Gallery) + reveal animation (those and the home feed).
   cvspReach(el, fn): call fn() every time `el` (the "Load more" button) comes near the bottom of the screen;
   the button stays as a fallback and is hidden by fn when nothing is left.
   cvspAnimate(el): `el` fades up (very lightly) at the moment it enters the viewport; cvspShow(el) un-hides it first. */
window.cvspAnimate = (function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return function () {};
  var io = new IntersectionObserver(function (es) {
    var k = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; io.unobserve(el);
      el.style.animationDelay = Math.min(k++, 8) * 45 + "ms";   // items entering together: a small stagger
      el.classList.remove("fx-wait"); el.classList.add("fx-in");
    });
  }, { threshold: 0.08 });
  return function (el) {                     // stays invisible until it scrolls into the viewport, then fades up
    el.classList.remove("fx-in"); el.classList.add("fx-wait"); io.observe(el);
  };
})();
window.cvspShow = function (el) { el.hidden = false; window.cvspAnimate(el); };
window.cvspReach = function (el, fn) {
  if (!el || !("IntersectionObserver" in window)) return;
  var busy = false;
  var pump = function () {
    busy = false;
    if (el.hidden || !el.getClientRects().length) return;
    if (el.getBoundingClientRect().top < window.innerHeight + 300) { fn(); busy = true; requestAnimationFrame(pump); }
  };
  new IntersectionObserver(function (es) { if (es[0].isIntersecting && !busy) pump(); }, { rootMargin: "0px 0px 300px 0px" }).observe(el);
};

/* CVSP Lab site script: mobile menu, publication filters, gallery filter, hero Gaussian field. */
(function () {
  "use strict";

  /* ---------- mobile menu ---------- */
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.querySelectorAll(".site-nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        document.body.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- publications ---------- */
  var pubs = document.querySelector("[data-pubs]");
  if (pubs) {
    var state = { scope: "intl", type: "all", q: "" };
    var tabs = pubs.querySelectorAll("[data-scope]");
    var chips = pubs.querySelectorAll(".chip[data-type]");
    var search = pubs.querySelector("#pub-search");
    var empty = pubs.querySelector(".pub-empty");

    /* 처음에는 FIRST편만 보이고, 아래로 스크롤해 끝에 닿으면 MORE편씩 더 나옵니다 (검색·분류를 바꾸면 다시 처음부터). */
    var FIRST = 10, MORE = 8, limit = FIRST;
    var pmore = pubs.querySelector("[data-pub-more]");
    var apply = function () {
      var shown = 0;
      pubs.querySelectorAll("[data-scope-panel]").forEach(function (panel) {
        var active = panel.getAttribute("data-scope-panel") === state.scope;
        panel.hidden = !active;
        if (!active) return;
        panel.querySelectorAll(".pub-year").forEach(function (sec) {
          var visible = 0, loaded = 0;
          sec.querySelectorAll(".pub").forEach(function (li) {
            var ok = (state.type === "all" || li.dataset.type === state.type) &&
                     (!state.q || li.dataset.search.indexOf(state.q) !== -1);
            var on = ok && shown + visible < limit;
            if (on && !li._on) window.cvspShow(li); else li.hidden = !on;
            li._on = on;
            if (ok) visible++;
            if (on) loaded++;
          });
          sec.hidden = loaded === 0;
          var c = sec.querySelector(".year-label .count");
          if (c) c.textContent = visible;
          shown += visible;
        });
      });
      if (empty) empty.hidden = shown !== 0;
      if (pmore) pmore.hidden = shown <= limit;
    };
    var reset = function () { limit = FIRST; apply(); };
    var grow = function () { limit += MORE; apply(); };
    if (pmore) { pmore.addEventListener("click", grow); window.cvspReach(pmore, grow); }
    /* 연도 버튼(#intl-2021 등): 그 연도까지는 한 번에 불러옵니다. */
    window.cvspPubEnsure = function (id) {
      var sec = document.getElementById(id), n = 0, need = 0;
      if (!sec || !pubs.contains(sec)) return;
      var panel = sec.closest("[data-scope-panel]");
      if (panel.hidden) return;
      panel.querySelectorAll(".pub").forEach(function (li) {
        var ok = (state.type === "all" || li.dataset.type === state.type) && (!state.q || li.dataset.search.indexOf(state.q) !== -1);
        if (ok) { n++; if (sec.contains(li)) need = n; }
      });
      if (need + 2 > limit) { limit = need + 2; apply(); }
    };

    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        state.scope = t.dataset.scope;
        tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); });
        reset();
      });
    });
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        state.type = c.dataset.type;
        chips.forEach(function (x) { x.classList.toggle("is-on", x === c); });
        reset();
      });
    });
    if (search) search.addEventListener("input", function () { state.q = search.value.trim().toLowerCase(); reset(); });
    apply();
  }

  /* ---------- gallery ---------- */
  var gf = document.querySelector("[data-gallery-filter]");
  if (gf) {
    /* 갤러리: 분류마다 처음에는 STEP장만 보이고, "Load more"를 누를 때마다 GMORE장씩 더 나옵니다 (분류를 바꾸면 다시 처음부터). */
    var STEP = 8, GMORE = 8, gcat = "gallery", shown = STEP;
    var gchips = gf.querySelectorAll(".chip"), gcards = document.querySelectorAll("[data-gallery-cards] .bcard");
    var gmain = document.querySelector("[data-gallery-cards]"), gbday = document.querySelector("[data-bday]");
    var gmore = document.querySelector("[data-gallery-more]");
    // Birthday Party calendar: one block per year (newest first), twelve small month calendars in it;
    // a day with a birthday post shows the post's photo and opens the post
    var calDone = false, buildCal = function () {
      if (calDone || !gbday) return; calDone = true;
      var src = document.querySelector("[data-bday-list]"), list = [];
      try { list = JSON.parse(src.textContent); } catch (e) { list = []; }
      var byDay = {}, years = {};
      list.forEach(function (b) { (byDay[b.d] = byDay[b.d] || []).push(b); years[b.d.slice(0, 4)] = (years[b.d.slice(0, 4)] || 0) + 1; });
      var MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
      var html = "";
      Object.keys(years).sort().reverse().forEach(function (y) {
        html += '<section class="bd-year"><h2>' + y + ' <span>' + years[y] + (years[y] > 1 ? " parties" : " party") + '</span></h2><div class="bd-months">';
        for (var m = 0; m < 12; m++) {
          var first = new Date(+y, m, 1).getDay(), days = new Date(+y, m + 1, 0).getDate(), mm = ("0" + (m + 1)).slice(-2), cnt = 0, cells = "";
          for (var e = 0; e < first; e++) cells += "<span></span>";
          for (var d = 1; d <= days; d++) {
            var key = y + "-" + mm + "-" + ("0" + d).slice(-2), ev = byDay[key];
            if (ev) {
              cnt += ev.length;
              cells += '<a class="bd-day is-on" href="' + ev[0].u + '" title="' + esc(ev.map(function (x) { return x.t; }).join(" / ")) + '"' +
                (ev[0].i ? ' style="background-image:url(\'' + ev[0].i + '\')"' : "") + '><b>' + d + '</b>' + (ev.length > 1 ? '<i>' + ev.length + '</i>' : "") + "</a>";
            } else cells += '<span class="bd-day">' + d + "</span>";
          }
          html += '<div class="bd-month' + (cnt ? " has" : "") + '"><h3>' + MON[m] + '</h3><div class="bd-grid"><span class="bd-wd">S</span><span class="bd-wd">M</span><span class="bd-wd">T</span><span class="bd-wd">W</span><span class="bd-wd">T</span><span class="bd-wd">F</span><span class="bd-wd">S</span>' + cells + "</div></div>";
        }
        html += "</div></section>";
      });
      gbday.innerHTML = html || "<p>No birthday posts yet.</p>";
    };
    var gapply = function () {
      // Birthday Party: every birthday post at once, grouped by month (no Load more)
      var bd = gcat === "birthday" && gbday;
      if (gbday) { gbday.hidden = !bd; gbday.style.display = bd ? "" : "none"; }
      if (gmain) gmain.style.display = bd ? "none" : "";   // .board-grid sets display, so hidden alone is not enough
      if (bd) { if (gmore) gmore.hidden = true; buildCal(); return; }
      var k = 0;
      gcards.forEach(function (t) {
        var match = gcat === "all" || t.classList.contains("bcard-" + gcat);
        var on = match && k++ < shown;
        if (on && !t._on) window.cvspShow(t); else t.hidden = !on;
        t._on = on;
      });
      if (gmore) gmore.hidden = k <= shown;
    };
    gchips.forEach(function (c) {
      c.addEventListener("click", function () {
        gcat = c.dataset.cat; shown = STEP;
        gchips.forEach(function (x) { x.classList.toggle("is-on", x === c); });
        gapply();
      });
    });
    var gmoreFn = function () { shown += GMORE; gapply(); };
    if (gmore) gmore.addEventListener("click", gmoreFn);
    gapply();
    /* gallery.html#conference 처럼 주소 끝에 분류를 붙이면 그 분류만 보여 줍니다. */
    var h = (location.hash || "").slice(1).toLowerCase();
    gchips.forEach(function (c) { if (h && c.dataset.cat === h) c.click(); });
  }

  /* ---------- home photo slider ---------- */
  document.querySelectorAll("[data-slider]").forEach(function (sl) {
    var slides = sl.querySelectorAll(".slide"), dots = sl.querySelectorAll(".slider-dots button");
    if (slides.length < 2) return;
    var i = 0, timer = null;
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var show = function (n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("is-active", k === i); s.setAttribute("aria-hidden", k === i ? "false" : "true"); });
      dots.forEach(function (d, k) { if (k === i) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    };
    var play = function () { if (!still) { clearInterval(timer); timer = setInterval(function () { show(i + 1); }, 5000); } };
    var stop = function () { clearInterval(timer); };
    sl.querySelector("[data-prev]").addEventListener("click", function () { show(i - 1); play(); });
    sl.querySelector("[data-next]").addEventListener("click", function () { show(i + 1); play(); });
    dots.forEach(function (d, k) { d.addEventListener("click", function () { show(k); play(); }); });
    sl.addEventListener("mouseenter", stop); sl.addEventListener("mouseleave", play);
    sl.addEventListener("focusin", stop); sl.addEventListener("focusout", play);
    show(0); play();
  });

  /* ---------- hero: a living 4D Gaussian field ---------- */
  var canvas = document.getElementById("splat-canvas");
  if (!canvas || !canvas.getContext) return;
  // the gaussian characters are drawn with WebGL (one draw call for all of them, smooth even on laptops);
  // without WebGL the same picture is drawn with the 2D canvas, one sprite per gaussian (slower)
  var gl = null, glx = null;
  if (canvas.hasAttribute("data-mascot")) {
    try {
      gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
      glx = gl && gl.getExtension("ANGLE_instanced_arrays");
      if (!glx) gl = null;
    } catch (err) { gl = null; }
  }
  var ctx = gl ? null : canvas.getContext("2d");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var countEl = document.getElementById("splat-count");
  var timeEl = document.getElementById("splat-time");

  // soft gaussian sprites, one per palette color
  var palette = [[47, 123, 255], [63, 211, 224], [150, 190, 255], [255, 255, 255]];
  var sprites = palette.map(function (c) {
    var s = document.createElement("canvas"); s.width = s.height = 64;
    var g = s.getContext("2d");
    var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(" + c + ",1)");
    grad.addColorStop(0.35, "rgba(" + c + ",0.45)");
    grad.addColorStop(1, "rgba(" + c + ",0)");
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return s;
  });

  // scene: a rippling terrain (the "world") plus a floating object cluster (the "thing in it")
  var pts = [];
  var GRID = canvas.hasAttribute("data-mascot") ? 0 : 34; // with a mascot, only the mascot is drawn
  for (var i = 0; i < GRID; i++) {
    for (var j = 0; j < GRID; j++) {
      var u = i / (GRID - 1) * 2 - 1, v = j / (GRID - 1) * 2 - 1;
      if (u * u + v * v > 1.05) continue; // round patch
      pts.push({ kind: 0, x: u + (Math.random() - .5) * .04, z: v + (Math.random() - .5) * .04, y: 0, s: .9 + Math.random() * .5 });
    }
  }
  // optional mascot: <canvas data-mascot="..."> turns a picture into gaussians standing on the field.
  // Without it, a floating torus is drawn instead.
  var mascotSrc = canvas.getAttribute("data-mascot");
  var mascotMode = false, assembleT = 0;
  var colorSprites = {};
  var spriteFor = function (r, g, b) {
    var key = (r >> 3) + "," + (g >> 3) + "," + (b >> 3);
    if (colorSprites[key]) return colorSprites[key];
    var c = [(r >> 3) << 3, (g >> 3) << 3, (b >> 3) << 3];
    var s = document.createElement("canvas"); s.width = s.height = 48;
    var gx = s.getContext("2d");
    var grad = gx.createRadialGradient(24, 24, 0, 24, 24, 24);
    // gaussian-like falloff
    grad.addColorStop(0, "rgba(" + c + ",1)");
    grad.addColorStop(0.25, "rgba(" + c + ",0.93)");
    grad.addColorStop(0.5, "rgba(" + c + ",0.62)");
    grad.addColorStop(0.75, "rgba(" + c + ",0.22)");
    grad.addColorStop(1, "rgba(" + c + ",0)");
    gx.fillStyle = grad; gx.fillRect(0, 0, 48, 48);
    colorSprites[key] = s;
    return s;
  };
  // true gaussian sprite: exp(-r^2/2) out to 3 sigma (used by trained gaussians)
  var gaussSprites = {};
  var gaussSprite = function (r, g, b) {
    var key = (r >> 2) + "," + (g >> 2) + "," + (b >> 2);
    if (gaussSprites[key]) return gaussSprites[key];
    var c = [(r >> 2) << 2, (g >> 2) << 2, (b >> 2) << 2];
    var s = document.createElement("canvas"); s.width = s.height = 64;
    var gx = s.getContext("2d");
    var grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (var i = 0; i <= 12; i++) { var t = i / 12; grad.addColorStop(t, "rgba(" + c + "," + Math.exp(-0.5 * 9 * t * t).toFixed(4) + ")"); }
    gx.fillStyle = grad; gx.fillRect(0, 0, 64, 64);
    gaussSprites[key] = s;
    return s;
  };
  var addTorus = function () {
    for (var k = 0; k < 260; k++) {
      var a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2;
      var R = .34, r = .12 + Math.random() * .03;
      pts.push({ kind: 1, a: a, b: b, R: R, r: r, s: .7 + Math.random() * .6, c: Math.random() < 0.06 ? 3 : 1 });
    }
  };
  // Sanjini as a 3D gaussian cloud: points come from assets/js/mascot-data.js
  // (trained by tools/train_mascot_gaussians.py; older point formats still render)
  // characters standing in a row: Sanjini in the middle, the Sanjini Friends (assets/js/friends-data.js) beside him.
  // ox = place along the row, s = size (guidebook proportions, a bit enlarged), ph = turn offset (0 = all face the same way)
  // evenly spaced: the same gap (0.6) between every two characters, the row centred on the page
  // name = the small label under each character
  var groups = [{ key: "CVSP_MASCOT", ox: -0.47, s: 1, ph: 0, name: "Sanjini" },
                { key: "CVSP_FRIEND_DAENY", ox: -1.85, s: 0.72, ph: 0, name: "Daeny" },
                { key: "CVSP_FRIEND_TORY", ox: 0.85, s: 0.6, ph: 0, name: "Tory" },
                { key: "CVSP_FRIEND_BUDDY", ox: 1.94, s: 0.5, ph: 0, name: "Buddy" }];
  var addMascotFromData = function (m, gi) {
    if (!m || !m.data) return false;
    var bin = atob(m.data), dv = new DataView(new ArrayBuffer(bin.length));
    for (var q = 0; q < bin.length; q++) dv.setUint8(q, bin.charCodeAt(q));
    if (m.fmt === "gs3") {
      // trained 3D gaussians (tools/train_mascot_gaussians.py): position, rgb, opacity, 3 scales, rotation
      for (var g = 0; g < m.n; g++) {
        var o3 = g * 17, L = m.lmax - m.lmin;
        var sc = [Math.exp(m.lmin + dv.getUint8(o3 + 10) / 255 * L), Math.exp(m.lmin + dv.getUint8(o3 + 11) / 255 * L), Math.exp(m.lmin + dv.getUint8(o3 + 12) / 255 * L)];
        var qw = dv.getInt8(o3 + 13) / 127, qx = dv.getInt8(o3 + 14) / 127, qy = dv.getInt8(o3 + 15) / 127, qz = dv.getInt8(o3 + 16) / 127;
        var qn = Math.hypot(qw, qx, qy, qz) || 1; qw /= qn; qx /= qn; qy /= qn; qz /= qn;
        // rotation matrix columns scaled by the axis lengths -> M (row-major 3x3)
        var R = [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qw * qz), 2 * (qx * qz + qw * qy),
                 2 * (qx * qy + qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qw * qx),
                 2 * (qx * qz - qw * qy), 2 * (qy * qz + qw * qx), 1 - 2 * (qx * qx + qy * qy)];
        var M = [];
        for (var r3 = 0; r3 < 3; r3++) for (var c3 = 0; c3 < 3; c3++) M.push(R[r3 * 3 + c3] * sc[c3]);
        var gx0 = dv.getInt16(o3, true) / 10000, gy0 = dv.getInt16(o3 + 2, true) / 10000, gz0 = dv.getInt16(o3 + 4, true) / 10000;
        pts.push({
          kind: 2, g: gi, tx: gx0, ty: gy0, tz: gz0,
          sx0: (Math.random() - .5) * 2.4, sy0: Math.random() * 1.6 - .2, sz0: (Math.random() - .5) * 2.4,
          spr: gl ? null : gaussSprite(dv.getUint8(o3 + 6), dv.getUint8(o3 + 7), dv.getUint8(o3 + 8)),
          rgb: [dv.getUint8(o3 + 6) / 255, dv.getUint8(o3 + 7) / 255, dv.getUint8(o3 + 8) / 255],
          s: 1, delay: Math.random() * .6, op: dv.getUint8(o3 + 9) / 255, M: M, ax: null,
          ux: Math.random(), uy: Math.random(), uz: Math.random(), uw: Math.random()
        });
      }
      return m.n > 0;
    }
    var thin = 1, stride = m.stride || 9, AX = m.ax || 3000;
    for (var k = 0; k < m.n; k += thin) {
      var o = k * stride;
      var tx = dv.getInt16(o, true) / 10000, ty = dv.getInt16(o + 2, true) / 10000, tz = -dv.getInt16(o + 4, true) / 10000; // +z is away from the camera
      pts.push({
        kind: 2, g: gi, tx: tx, ty: ty, tz: tz,
        sx0: (Math.random() - .5) * 2.4, sy0: Math.random() * 1.6 - .2, sz0: (Math.random() - .5) * 2.4,
        spr: spriteFor(dv.getUint8(o + 6), dv.getUint8(o + 7), dv.getUint8(o + 8)),
        s: (thin > 1 ? 1.35 : 1) * (.95 + Math.random() * .1), delay: Math.random() * .6, op: 0.78 + Math.random() * 0.2,
        // ellipsoid axes (z flipped like the position); absent in old data = round splat
        ax: stride >= 15 ? [dv.getInt8(o + 9) / AX, dv.getInt8(o + 10) / AX, -dv.getInt8(o + 11) / AX,
                            dv.getInt8(o + 12) / AX, dv.getInt8(o + 13) / AX, -dv.getInt8(o + 14) / AX] : null
      });
    }
    return m.n > 0;
  };
  var startMascot = function () {
    mascotMode = true; assembleT = reduce ? 10 : 0; yaw = 0; pitch = 0;   // eye level: the characters look straight ahead
    groups.forEach(function (G) { if (G) { G.at = assembleT; G.bt = -1; G.sc = false; } });
  };
  var setCount = function () { if (countEl) countEl.textContent = pts.length.toLocaleString("en-US"); };
  var useMascot = !!mascotSrc && addMascotFromData(window.CVSP_MASCOT, 0);
  // the friends only join when Sanjini stands above the photo carousel
  if (useMascot && canvas.parentNode.classList.contains("has-slides")) groups.forEach(function (G, gi) { if (gi) G.on = addMascotFromData(window[G.key], gi); });
  groups[0].on = useMascot;
  groups = groups.map(function (G) { return G.on ? G : null; });
  if (!useMascot) addTorus();
  setCount();

  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1, burstR = 0.6, burstY = 0.5, bandTop = 10, bandBot = 120;
  var resize = function () {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0); else gl.viewport(0, 0, canvas.width, canvas.height);
    var wide = W > 900;
    if (canvas.hasAttribute("data-mascot") && canvas.parentNode.classList.contains("has-slides")) {
      // Sanjini stands centred just above the photo carousel, in the room left by --mascot-room
      var inner2 = canvas.parentNode.querySelector(".hero-inner");
      var room = parseFloat(getComputedStyle(canvas.parentNode).getPropertyValue("--mascot-room")) || 110;
      // the row of characters fills most of the band above the photos
      scale = (W < 760 ? Math.min(W * 0.3, 150) : Math.min(W * 0.3, 240)) / 1.7;
      cx = W * 0.5;
      // the burst is a round cloud that fills the empty band above the photos (photoTop = top edge of the photos)
      var photoTop = (inner2 ? inner2.offsetTop : 0) + room;
      var slidesEl = canvas.parentNode.querySelector(".hero-slides");
      if (slidesEl) { var st0 = slidesEl.getBoundingClientRect().top - canvas.getBoundingClientRect().top; if (st0 > 40) photoTop = st0; }
      // feet just above the photos (a little lower than the middle of the band)
      // the lowest point (feet) of each character, so each name sits right under its own feet
      groups.forEach(function (G, gi) {
        if (!G || G.foot !== undefined) return;
        var lo = 1e9; for (var n = 0; n < pts.length; n++) if (pts[n].kind === 2 && pts[n].g === gi && pts[n].ty < lo) lo = pts[n].ty;
        G.foot = lo < 1e8 ? lo * G.s : 0;
      });
      var labelH = !groups.some(function (G) { return G && G.label; }) ? 0 : (W < 760 ? 13 : 15), footMin = 0;
      groups.forEach(function (G) { if (G && G.foot > footMin) footMin = G.foot; });
      // feet just above the names, the names just above the photos
      cy = photoTop - 6 - labelH - 3 + Math.min.apply(null, groups.filter(Boolean).map(function (G) { return G.foot; })) * scale;
      groups.forEach(function (G) {
        if (!G || !G.label) return;
        G.label.style.left = (cx + G.ox * scale) + "px"; G.label.style.top = (photoTop - 6 - labelH) + "px";   // all names on one line
      });
      burstR = Math.max(30, photoTop * 0.5 - 8) / scale; burstY = (cy - photoTop * 0.5) / scale;
      bandTop = 12; bandBot = Math.max(bandTop + 40, photoTop - 12);
      // phones: the button sits in the top corner so it never covers the characters
      if (gatherBtn) gatherBtn.style.top = (W < 760 ? 6 : Math.max(8, photoTop - 40)) + "px";
      if (typeof toBand === "function") groups.forEach(function (G, gi) { if (G && G.sc) toBand(gi); });
      return;
    }
    if (canvas.hasAttribute("data-mascot")) {
      // centered stage at the top of the hero; the lab name sits below it
      var stage = parseFloat(getComputedStyle(canvas.parentNode).getPropertyValue("--stage")) || 400;
      cx = W * 0.5;
      scale = Math.min(W * 0.5, 343) / 3;
      var inner = canvas.parentNode.querySelector(".hero-inner");
      cy = (inner ? inner.offsetTop : 0) + stage * 0.5 + scale * 0.5 + 10;
      return;
    }
    cx = wide ? W * 0.70 : W * 0.5;
    cy = wide ? H * 0.50 : H * 0.86;
    scale = Math.min(wide ? W * 0.30 : W * 0.42, H * 0.62);
  };

  var yaw = 0.6, pitch = 0.42, drag = null, spin = 0.12;
  // click (or tap) on the mascot: the gaussians burst apart and fly back
  var scattered = false;   // true while any character is burst (kept for older code paths)
  // which character is under the pointer (index into groups) or -1
  var mascotAt = function (e) {
    if (!mascotMode) return -1;
    var r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    for (var gi = 0; gi < groups.length; gi++) {
      var G = groups[gi]; if (!G) continue;
      var gx = cx + G.ox * scale, hw = scale * 0.45 * G.s, top = cy - scale * 1.0 * G.s;
      if (G.sc && overlay) continue;
      if (G.sc) { hw = burstR * scale; top = cy - (burstY + burstR) * scale; }
      if (Math.abs(mx - gx) < hw && my > top && my < cy + scale * 0.05) return gi;
    }
    return -1;
  };
  var onMascot = function (e) { return mascotAt(e) >= 0; };
  // the scattered look: every gaussian of a character gets its own spot anywhere in the blue band above the photos
  var toBand = function (gi) {
    var cp0 = Math.cos(pitch) || 1;
    for (var n = 0; n < pts.length; n++) {
      var p = pts[n]; if (p.kind !== 2 || p.g !== gi) continue;
      var bx = p.ux * W, by = bandTop + p.uy * (bandBot - bandTop);
      p.sx0 = (bx - cx) / scale; p.sy0 = (cy - by) / (scale * cp0); p.sz0 = 0;
    }
  };
  // click a character: its gaussians burst into a round cloud around it; click again and it gathers back
  var burst = function (gi) {
    var G = groups[gi]; if (!G) return;
    if (G.bt >= 0 && G.bt < 0.55) return;
    if (G.sc) {
      for (var k = 0; k < pts.length; k++) if (pts[k].kind === 2 && pts[k].g === gi) pts[k].delay = Math.random() * .25;
      G.sc = false; G.at = 0; G.bt = -1;
    } else {
      var R = burstR * (0.55 + 0.45 * G.s);
      for (var n = 0; n < pts.length; n++) {
        var p = pts[n];
        if (p.kind !== 2 || p.g !== gi) continue;
        if (overlay) {
          continue;   // spots in the band are set by toBand below
        } else {
          // fly outward from the body center, with some randomness
          var dx = p.tx + (Math.random() - .5) * .3, dy = p.ty - 0.45 + (Math.random() - .5) * .3, dz = p.tz + (Math.random() - .5) * .3;
          var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, dist = 0.3 + Math.random() * 0.5;
          p.sx0 = p.tx + dx / len * dist; p.sy0 = p.ty + dy / len * dist; p.sz0 = p.tz + dz / len * dist;
        }
        p.delay = Math.random() * .35;
      }
      if (overlay) toBand(gi);
      G.bt = 0; G.sc = true;
    }
    scattered = groups.some(function (H) { return H && H.sc; });
    if (gatherBtn) setGatherLabel();
    groups.forEach(function (H) { if (H && H.label) H.label.classList.toggle("is-away", !!H.sc); });
  };
  // Sanjini & Friends start scattered over the blue background; the button gathers them (and scatters them again)
  var gatherBtn = null;
  var setGatherLabel = function () {
    var anyOut = groups.some(function (H) { return H && H.sc; });
    gatherBtn.textContent = anyOut ? "✦ Gather Sanjini & Friends" : "✦ Scatter";
    gatherBtn.setAttribute("aria-pressed", anyOut ? "false" : "true");
  };
  var gatherAll = function () {
    var anyOut = groups.some(function (H) { return H && H.sc; });
    groups.forEach(function (G, gi) { if (G && G.sc === anyOut) burst(gi); });
  };
  // with the photo carousel the canvas is drawn on top (so the burst is not hidden behind the photos)
  // and lets clicks through; the hero listens instead and only reacts on Sanjini or the empty background
  var overlay = canvas.parentNode.classList.contains("has-slides"), hit = overlay ? canvas.parentNode : canvas;
  var freeSpot = function (e) { return !overlay || onMascot(e) || !(e.target.closest && e.target.closest(".hero-slides, a, button, p, h1")); };
  hit.addEventListener("pointerdown", function (e) { if (!freeSpot(e)) return; drag = { x: e.clientX, y: e.clientY, yaw: yaw, pitch: pitch, moved: false }; canvas.classList.add("dragging"); });
  window.addEventListener("pointerup", function (e) {
    if (drag && !drag.moved) {
      var gi = mascotAt(e);
      if (gi >= 0) burst(gi);
      else if (overlay && groups.some(function (H) { return H && H.sc; })) {
        // a click on the scattered dots (the blue band above the photos) gathers Sanjini & Friends
        var rr = canvas.getBoundingClientRect();
        if (e.clientY - rr.top < bandBot + 12) gatherAll();
      }
    }
    drag = null; canvas.classList.remove("dragging");
  });
  var onBand = function (e) { return overlay && groups.some(function (H) { return H && H.sc; }) && e.clientY - canvas.getBoundingClientRect().top < bandBot + 12; };
  hit.addEventListener("pointermove", function (e) { if (!drag) hit.style.cursor = onMascot(e) || (onBand(e) && freeSpot(e)) ? "pointer" : ""; });
  window.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.006;
    pitch = Math.max(mascotMode ? 0 : 0.1, Math.min(1.1, drag.pitch + (e.clientY - drag.y) * 0.004));
  });

  var buf = [];
  // ---- WebGL: every gaussian is an instanced quad; the shader draws exp(-r^2/2) out to 3 sigma, like the sprite
  var glProg = null, glBuf = null, glData = null, glLoc = null;
  var glInit = function () {
    var vs = "attribute vec2 q; attribute vec2 c; attribute vec3 l; attribute vec4 col; uniform vec2 vp; varying vec2 uv; varying vec4 vc;" +
      "void main(){ vec2 p = c + vec2(l.x*q.x, l.y*q.x + l.z*q.y); uv = q; vc = col;" +
      " gl_Position = vec4(p.x/vp.x*2.0-1.0, 1.0-p.y/vp.y*2.0, 0.0, 1.0); }";
    var fs = "precision mediump float; varying vec2 uv; varying vec4 vc;" +
      "void main(){ float r2 = dot(uv,uv); if (r2 > 1.0) discard; float a = vc.a * exp(-4.5*r2); gl_FragColor = vec4(vc.rgb*a, a); }";
    var mk = function (type, src) { var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
    glProg = gl.createProgram();
    gl.attachShader(glProg, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(glProg, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(glProg);
    if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) return false;
    gl.useProgram(glProg);
    glLoc = { q: gl.getAttribLocation(glProg, "q"), c: gl.getAttribLocation(glProg, "c"), l: gl.getAttribLocation(glProg, "l"),
              col: gl.getAttribLocation(glProg, "col"), vp: gl.getUniformLocation(glProg, "vp") };
    var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(glLoc.q); gl.vertexAttribPointer(glLoc.q, 2, gl.FLOAT, false, 0, 0);
    glBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
    var st = 9 * 4;
    [[glLoc.c, 2, 0], [glLoc.l, 3, 8], [glLoc.col, 4, 20]].forEach(function (a) {
      gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, st, a[2]); glx.vertexAttribDivisorANGLE(a[0], 1);
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  };
  if (gl && !glInit()) {
    // WebGL refused the shaders: draw with the 2D canvas instead (needs a fresh canvas, a canvas keeps its first context)
    var c2 = canvas.cloneNode(false); canvas.parentNode.replaceChild(c2, canvas); canvas = c2;
    gl = null; ctx = canvas.getContext("2d");
    pts.forEach(function (p) { if (p.rgb && !p.spr) p.spr = gaussSprite(p.rgb[0] * 255, p.rgb[1] * 255, p.rgb[2] * 255); });
    resize();
  }
  var drawGL = function () {
    var n = 0;
    if (!glData || glData.length < buf.length * 9) glData = new Float32Array(buf.length * 9);
    for (var q = 0; q < buf.length; q++) {
      var b = buf[q];
      if (b.k !== 2 || !b.g || b.op < 0.02) continue;
      var o = n * 9;
      glData[o] = b.sx; glData[o + 1] = b.sy; glData[o + 2] = b.g[0]; glData[o + 3] = b.g[1]; glData[o + 4] = b.g[2];
      glData[o + 5] = b.rgb[0]; glData[o + 6] = b.rgb[1]; glData[o + 7] = b.rgb[2]; glData[o + 8] = b.op;
      n++;
    }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(glLoc.vp, W, H);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
    gl.bufferData(gl.ARRAY_BUFFER, glData.subarray(0, n * 9), gl.DYNAMIC_DRAW);
    glx.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n);
  };

  var draw = function (t) {
    if (ctx) { ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = "lighter"; }
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // each character turns around its own centre (yaw + its phase); the row itself is not rotated
    for (var gq = 0; gq < groups.length; gq++) { var Gq = groups[gq]; if (Gq) { Gq.c = Math.cos(yaw + Gq.ph); Gq.sn = Math.sin(yaw + Gq.ph); } }
    buf.length = 0;
    for (var n = 0; n < pts.length; n++) {
      var p = pts[n], x, y, z, col, shrink = 1;
      if (p.kind === 0) {
        x = p.x; z = p.z;
        if (mascotMode) { x *= 0.85; z *= 0.85; }
        y = Math.sin(x * 3.1 + t * 0.9) * Math.cos(z * 2.6 - t * 0.7) * 0.12 + Math.sin((x + z) * 5 + t * 1.6) * 0.025;
        col = y > 0.06 ? 1 : (y > -0.02 ? 2 : 0);
      } else if (p.kind === 2) {
        var e, G = groups[p.g];
        if (G.sc) {
          // burst phase: from the shape out to the scattered positions, then stay there
          var u2 = Math.min(1, G.bt / 0.55); e = 1 - (1 - Math.pow(1 - u2, 3));
        } else {
          e = Math.min(1, Math.max(0, (G.at - p.delay) / 1.8));
        }
        e = 1 - Math.pow(1 - e, 3);
        var wob = Math.sin(t * 1.4 + p.tx * 6) * 0.004;
        // assembled place: the character's own turn and size, then its spot in the row
        var lx = p.tx * G.s, lz = p.tz * G.s;
        var ax0 = G.ox + lx * G.c - lz * G.sn, az0 = lx * G.sn + lz * G.c;
        var ay0 = (p.ty + wob + Math.sin(t * 1.1 + G.ph) * 0.012) * G.s;
        var bx0 = p.sx0, by0 = p.sy0;
        if (overlay && p.ux !== undefined) {
          // scattered gaussians float gently in place
          // (each drift uses the other coordinate's random number, so the dots never bunch into stripes)
          bx0 += Math.sin(t * 0.35 + p.uz * 40) * 0.05; by0 += Math.cos(t * 0.3 + p.uw * 53) * 0.04;
        }
        x = bx0 + (ax0 - bx0) * e;
        y = by0 + (ay0 - by0) * e;
        z = p.sz0 + (az0 - p.sz0) * e;
        col = -1; shrink = e;
      } else {
        var bb = p.b + t * 0.6;
        var rx = (p.R + p.r * Math.cos(bb)) * Math.cos(p.a), ry = p.r * Math.sin(bb), rz = (p.R + p.r * Math.cos(bb)) * Math.sin(p.a);
        // tilt and bob the torus
        var tilt = 0.9 + Math.sin(t * 0.5) * 0.15;
        var y2 = ry * Math.cos(tilt) - rz * Math.sin(tilt), z2 = ry * Math.sin(tilt) + rz * Math.cos(tilt);
        x = rx; y = y2 + 0.52 + Math.sin(t * 0.8) * 0.04; z = z2;
        col = p.c;
      }
      // rotate yaw (around y), then pitch (around x); characters are already turned (see above)
      var ry0 = p.kind === 2 ? 1 : cyw, rs0 = p.kind === 2 ? 0 : syw;
      var X = x * ry0 - z * rs0, Z = x * rs0 + z * ry0;
      var Y = y * cp - Z * sp, Z2 = y * sp + Z * cp;
      var persp = 2.6 / (2.6 + Z2);
      // each character gets its own camera straight in front of it (so the ones at the sides show their faces, not their flanks)
      var oxg = p.kind === 2 ? groups[p.g].ox * (e === undefined ? 1 : e) : 0, Xl = X - oxg;
      var it = { sx: cx + (oxg + Xl * persp) * scale, sy: cy - Y * scale * persp, d: Z2, r: p.s * persp, c: col, k: p.kind, spr: p.spr, a: null, op: p.op, rgb: p.rgb };
      if (p.M) {
        // full 3D gaussian: project the covariance with the perspective jacobian (as in 3DGS)
        var Mm = p.M, fz = scale * persp, dz = 2.6 + Z2, a2 = 0.3, b2 = 0, c2 = 0.3;
        var Gm = groups[p.g], gc = Gm.c * Gm.s, gs = Gm.sn * Gm.s, gsz = Gm.s;
        for (var ci = 0; ci < 3; ci++) {
          var vx = Mm[ci], vy = Mm[3 + ci] * gsz, vz = Mm[6 + ci];
          var rx = vx * gc - vz * gs, rzt = vx * gs + vz * gc;
          var ry = vy * cp - rzt * sp, rz = vy * sp + rzt * cp;
          var ux = fz * (rx - Xl * rz / dz), uy = -fz * (ry - Y * rz / dz);
          a2 += ux * ux; b2 += ux * uy; c2 += uy * uy;
        }
        var l11 = Math.sqrt(a2), l21 = b2 / l11, l22 = Math.sqrt(Math.max(c2 - l21 * l21, 1e-4));
        // trained size; solid gaussians get a little more opacity (closes pinholes), faint ones stay faint so edges stay crisp
        it.g = [3 * l11, 3 * l21, 3 * l22];
        it.op = p.op < 0.25 ? p.op * 0.6 : 1 - Math.pow(1 - p.op, 1.4);
        if (shrink < 1 && p.ux !== undefined) {
          // while scattered each gaussian is a small round dot (sizes vary a little), it grows back into shape on the way home
          var r0 = 1.2 + 2.6 * ((p.uy * 7.31) % 1), w0 = shrink * shrink;
          it.g = [it.g[0] * w0 + r0 * (1 - w0), it.g[1] * w0, it.g[2] * w0 + r0 * (1 - w0)];
          // the cloud fades out softly at its edges instead of ending in a hard line
          var fx = Math.min(1, p.ux * 8, (1 - p.ux) * 8), fy = Math.min(1, p.uy * 3.5, (1 - p.uy) * 3.5), fd = fx * fy;
          it.op = p.op * (0.7 + 0.3 * shrink) * (fd + (1 - fd) * shrink);
        }
      } else if (p.ax) {
        // project both ellipsoid axes to the screen (same rotation as the position, no translation)
        var A = p.ax, k2 = scale * persp;
        var ax1 = A[0] * cyw - A[2] * syw, az1 = A[0] * syw + A[2] * cyw, ay1 = A[1] * cp - az1 * sp;
        var ax2 = A[3] * cyw - A[5] * syw, az2 = A[3] * syw + A[5] * cyw, ay2 = A[4] * cp - az2 * sp;
        it.a = [ax1 * k2, -ay1 * k2, ax2 * k2, -ay2 * k2];
      }
      buf.push(it);
    }
    // in mascot mode the field is drawn first and the mascot on top, so it stays readable
    buf.sort(function (m, n2) { if (mascotMode && (m.k === 2) !== (n2.k === 2)) return m.k === 2 ? 1 : -1; return n2.d - m.d; });
    if (gl) { drawGL(); return; }
    for (var q = 0; q < buf.length; q++) {
      var b = buf[q];
      if (b.k === 2) {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = b.op || 0.95;
        if (b.g) {
          if (b.op < 0.02) { ctx.globalCompositeOperation = "lighter"; continue; }
          ctx.setTransform(dpr * b.g[0], dpr * b.g[1], 0, dpr * b.g[2], dpr * b.sx, dpr * b.sy);
          ctx.drawImage(b.spr, -1, -1, 2, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else if (b.a) {
          // anisotropic gaussian: map the round sprite onto the projected ellipse
          var e4 = b.a, minA = 0.6;
          // keep a hair of thickness when an ellipse is seen edge-on
          var det = e4[0] * e4[3] - e4[1] * e4[2], l2 = Math.hypot(e4[2], e4[3]);
          var bx = e4[2], by = e4[3];
          if (Math.abs(det) < minA * Math.hypot(e4[0], e4[1])) { var l1 = Math.hypot(e4[0], e4[1]) || 1; bx = -e4[1] / l1 * minA; by = e4[0] / l1 * minA; }
          ctx.setTransform(dpr * e4[0], dpr * e4[1], dpr * bx, dpr * by, dpr * b.sx, dpr * b.sy);
          ctx.drawImage(b.spr, -1.5, -1.5, 3, 3);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else {
          var ms = 9 * b.r * (scale / 320);
          ctx.drawImage(b.spr, b.sx - ms / 2, b.sy - ms / 2, ms, ms);
        }
        ctx.globalCompositeOperation = "lighter";
        continue;
      }
      var size = (b.k === 1 ? 16 : 22) * b.r * (scale / 320);
      ctx.globalAlpha = Math.max(0.05, Math.min(mascotMode ? 0.3 : 0.55, (mascotMode ? 0.24 : 0.42) - b.d * 0.18));
      ctx.drawImage(sprites[b.c], b.sx - size / 2, b.sy - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (timeEl) timeEl.textContent = t.toFixed(2);
  };

  var visible = true, t0 = performance.now(), last = t0, simT = 0;
  var loop = function (now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible && !document.hidden) {
      simT += dt;
      if (mascotMode) {
        assembleT += dt;
        groups.forEach(function (G) { if (!G) return; G.at += dt; if (G.bt >= 0) G.bt = Math.min(0.55, G.bt + dt); });
        // no auto-turn: the characters face front; after a drag they ease back to the front
        if (!drag) { var yf = Math.round(yaw / 6.2832) * 6.2832; yaw += (yf - yaw) * Math.min(1, 2.5 * dt); }
      }
      else if (!drag) yaw += spin * dt;
      draw(simT);
    }
    requestAnimationFrame(loop);
  };

  if (useMascot) startMascot();
  var SHOW_NAMES = false;   // true: small names under the characters
  if (useMascot && overlay && SHOW_NAMES) groups.forEach(function (G) {
    if (!G) return;
    G.label = document.createElement("span"); G.label.className = "hero-name"; G.label.textContent = G.name;
    G.label.setAttribute("aria-hidden", "true"); canvas.parentNode.appendChild(G.label);
  });
  resize();

  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(canvas);
  }
  if (reduce) { draw(1.5); } else { requestAnimationFrame(loop); }
})();

/* Demos: 화면에 보일 때만 자동 재생(소리 없음), 벗어나면 멈춤 → 처음 로딩이 가볍습니다. */
(function () {
  var vids = document.querySelectorAll(".demo-video");
  if (!vids.length) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { if (v.preload === "none") v.preload = "auto"; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else if (!v.paused) v.pause();
    });
  }, { threshold: 0.35 });
  vids.forEach(function (v) { io.observe(v); });
})();

/* 홈 Conferences & Events / LAB Life: 카드 2줄만 보여 주고, 전체는 Gallery 페이지에서 봅니다. 카드는 화면에 들어올 때 살짝 떠오릅니다. */
(function () {
  document.querySelectorAll("[data-feed] .bcard").forEach(function (c) { window.cvspAnimate(c); });
  document.querySelectorAll(".project-grid .project, .pj-table tbody tr").forEach(function (c) { window.cvspAnimate(c); });   /* Projects pages */
})();

/* home hero photo carousel (Notion main page "oopy:slide"): the current photo in the middle,
   neighbours peeking in at the sides; slides sideways every 4.5 s, endless loop; arrows, dots, swipe */
(function () {
  var box = document.querySelector("[data-hero-slides]");
  if (!box) return;
  var orig = Array.prototype.slice.call(box.querySelectorAll("img")), n = orig.length;
  if (!n) return;
  var K = Math.min(2, n), track = document.createElement("div"); track.className = "hero-slides-track";
  orig.forEach(function (im) { im.classList.remove("is-on"); im.loading = "eager"; });
  var head = orig.slice(-K).map(function (im) { var c = im.cloneNode(); c.setAttribute("aria-hidden", "true"); return c; });
  var tail = orig.slice(0, K).map(function (im) { var c = im.cloneNode(); c.setAttribute("aria-hidden", "true"); return c; });
  head.concat(orig, tail).forEach(function (im) { track.appendChild(im); });
  box.appendChild(track);
  var all = track.children, pos = K, timer = null, busy = false;
  var place = function (anim) {
    var sw = all[0].getBoundingClientRect().width, gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.classList.toggle("is-moving", !!anim);
    track.style.transform = "translateX(" + (box.clientWidth / 2 - sw / 2 - pos * (sw + gap)) + "px)";
    for (var i = 0; i < all.length; i++) all[i].classList.toggle("is-on", i === pos);
    var cur = ((pos - K) % n + n) % n;
    for (var j = 0; j < dots.children.length; j++) dots.children[j].classList.toggle("is-on", j === cur);
  };
  var dots = document.createElement("div"); dots.className = "hero-slides-dots";
  var go = function (to) {
    if (busy || n < 2) return;
    busy = true; pos = to; place(true);
    setTimeout(function () {
      // stepped onto a copy at either end: jump to the real photo without animation
      if (pos >= K + n) { pos -= n; place(false); }
      else if (pos < K) { pos += n; place(false); }
      busy = false;
    }, 820);
  };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var restart = function () { clearInterval(timer); if (!reduce && n > 1) timer = setInterval(function () { go(pos + 1); }, 4500); };
  if (n > 1) {
    for (var i = 0; i < n; i++) (function (i) {
      var d = document.createElement("button"); d.type = "button"; d.setAttribute("aria-label", "Photo " + (i + 1));
      d.addEventListener("click", function () { go(K + i); restart(); }); dots.appendChild(d);
    })(i);
    box.appendChild(dots);
    [["prev", -1, "Previous photo", "\u2039"], ["next", 1, "Next photo", "\u203A"]].forEach(function (x) {
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "hero-slides-arrow is-" + x[0];
      btn.setAttribute("aria-label", x[2]); btn.textContent = x[3];
      btn.addEventListener("click", function () { go(pos + x[1]); restart(); }); box.appendChild(btn);
    });
    var sx = null;
    box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40) { go(pos + (dx < 0 ? 1 : -1)); restart(); }
    });
    // click a peeking neighbour to bring it to the middle
    for (var k = 0; k < all.length; k++) (function (k) {
      all[k].addEventListener("click", function () { if (k !== pos) { go(k); restart(); } });
    })(k);
  }
  place(false);
  window.addEventListener("resize", function () { place(false); });
  restart();
})();

/* Notion "oopy:slide" photo slides on board pages */
(function () {
  document.querySelectorAll("[data-slide]").forEach(function (box) {
    var track = box.querySelector(".board-slide-track");
    var n = track.children.length; if (n < 2) return;
    var dots = document.createElement("div"); dots.className = "board-slide-dots";
    for (var i = 0; i < n; i++) (function (i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Slide " + (i + 1));
      b.addEventListener("click", function () { go(i); restart(); }); dots.appendChild(b);
    })(i);
    box.appendChild(dots);
    function cur() { return Math.round(track.scrollLeft / track.clientWidth); }
    function go(i) { track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" }); }
    function mark() { var c = cur(); [].forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === c ? "true" : "false"); }); }
    track.addEventListener("scroll", function () { window.requestAnimationFrame(mark); }); mark();
    var t; function restart() { clearInterval(t); t = setInterval(function () { go((cur() + 1) % n); }, 6000); }
    restart();
  });
})();


// keep the publications year anchors clear of the sticky filter bar
(function () {
  var bar = document.querySelector(".pub-controls");
  if (!bar) return;
  var set = function () { document.documentElement.style.setProperty("--pubbar", bar.offsetHeight + "px"); };
  set(); window.addEventListener("resize", set);
  // year buttons: put the year label right under the sticky filter bar
  var go = function (id, smooth) {
    if (window.cvspPubEnsure) window.cvspPubEnsure(id);
    var sec = document.getElementById(id);
    if (!sec || sec.hidden) return false;
    var label = sec.querySelector(".year-label") || sec;
    var top = label.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(bar).top) || 0) - bar.offsetHeight - 16;
    window.scrollTo({ top: top, behavior: smooth ? "smooth" : "auto" });
    return true;
  };
  document.querySelectorAll(".year-jump a[href^='#']").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href").slice(1);
      if (go(id, false)) {
        e.preventDefault(); history.replaceState(null, "", "#" + id);
        // images above may finish loading and push the year down: correct once more
        setTimeout(function () { go(id, false); }, 250);
        setTimeout(function () { go(id, false); }, 800);
      }
    });
  });
  if (location.hash) window.addEventListener("load", function () { go(location.hash.slice(1), false); });
})();

/* home Latest News slider: 4 cards at a time (3 / 1.4 on smaller screens); ‹ › slide one page, dots show the page */
(function () {
  var strip = document.querySelector("[data-news-strip]");
  if (!strip) return;
  var prev = document.querySelector("[data-news-prev]"), next = document.querySelector("[data-news-next]"), dots = document.querySelector("[data-news-dots]");
  var cards = strip.querySelectorAll(".bcard"), page = 0;
  var per = function () { var c = cards[0]; return c ? Math.max(1, Math.round(strip.clientWidth / (c.getBoundingClientRect().width + 16))) : 4; };
  var pages = function () { return Math.max(1, Math.ceil(cards.length / per())); };
  var go = function (k) {
    var n = pages(); page = (k + n) % n;            // wraps around like the hero photos
    var c = cards[Math.min(cards.length - 1, page * per())];
    strip.scrollTo({ left: c ? c.offsetLeft - strip.offsetLeft - 2 : 0, behavior: "smooth" });
    if (dots) { dots.innerHTML = ""; for (var i = 0; i < n; i++) { var d = document.createElement("span"); if (i === page) d.className = "is-on"; dots.appendChild(d); } }
  };
  if (prev) prev.addEventListener("click", function () { go(page - 1); });
  if (next) next.addEventListener("click", function () { go(page + 1); });
  var sx = null;
  strip.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
  strip.addEventListener("touchend", function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(page + (dx < 0 ? 1 : -1)); sx = null; });
  window.addEventListener("resize", function () { go(Math.min(page, pages() - 1)); });
  go(0);
})();

/* Home hero: Sanjini & Rocky left of the lab name, Daeny, Tory & Buddy right of it (one row above it on phones).
   At rest they are the official guidebook images, unchanged (images/logo/characters/).
   Each character is also fitted with 2D gaussians (assets/js/characters-2d-data.js, tools/train_2d_gaussians.py):
   on load the gaussians twinkle around them, fly home, take the character's shape, and the official image fades in.
   Click a character: it bursts into twinkling gaussians over the whole navy hero; click it (or the empty navy area) again: it gathers back. */
(function () {
  var box = document.querySelector("[data-hero-chars]"), DATA = window.CVSP_CHARS2D;
  if (!box || !DATA) return;
  var cv = box.querySelector("canvas"), gl = null;
  try { gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) { gl = null; }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var base = box.getAttribute("data-src");
  // Sanjini first, then the friends from tallest to smallest; s = height from the guidebook line-up (p.11), Rocky = 1;
  // big: the small friends right of the title are shown 1.5x (asked for, 2026-12-01), keeping their order of size
  var ROW = [{ k: "sanjini", s: 1 / 1.294, name: "Sanjini" }, { k: "rocky", s: 1, name: "Rocky" }, { k: "daeny", s: .601 / 1.294, big: 1.5, name: "Daeny" },
             { k: "tory", s: .373 / 1.294, big: 1.5, name: "Tory" }, { k: "buddy", s: .287 / 1.294, big: 1.5, name: "Buddy" }];
  var W = 0, H = 0, dpr = 1, chars = [], total = 0, offX = 0, offY = 0;
  var ease = function (t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); };
  ROW.forEach(function (R) {
    var D = DATA[R.k]; if (!D) return;
    var el = document.createElement("img"); el.src = base + R.k + ".png"; el.alt = R.name; el.draggable = false; box.appendChild(el);
    var pts = [], g = D.g;
    for (var i = 0; i < D.n; i++) {
      var o = i * 9;
      pts.push({ u: g[o], v: g[o + 1], ax: g[o + 2], ay: g[o + 3], th: g[o + 4], r: g[o + 5] / 255, g: g[o + 6] / 255, b: g[o + 7] / 255, op: g[o + 8],
        sx: 0, sy: 0, dl: 0, jx: Math.random(), jy: Math.random(), ph: Math.random() * 6.28, sp: .6 + Math.random() * 1.4, dr: Math.random() * 6.28,
        r0: .6 + Math.random() * 1.3, hi: Math.random() < .12, el: 1.4 + Math.random() * 1.4, es: (Math.random() - .5) * .5 });
    }
    var ch = { k: R.k, s: R.s, big: R.big, el: el, pts: pts, ar: D.ar, state: "in", t: reduce ? 9 : 0 };
    total += pts.length;
    el.addEventListener("click", function () { toggle(ch); });
    chars.push(ch);
  });
  if (!chars.length) return;
  // burst: the gaussians spread evenly over the whole navy hero (not over the photo band), then drift and twinkle
  var A = { x0: 0, y0: 0, x1: 1, y1: 1 }, SL = { y0: 0, y1: 0 }, hero = box.closest(".hero"), slidesEl = hero && hero.querySelector(".hero-slides");
  var spots = function (c) {
    c.pts.forEach(function (p) {
      var x, y, n = 0;
      do { x = A.x0 + Math.random() * (A.x1 - A.x0); y = A.y0 + Math.random() * (A.y1 - A.y0); } while (n++ < 40 && y > SL.y0 && y < SL.y1);
      var a = Math.random() * 6.283; p.sx = x; p.sy = y; p.ox = Math.cos(a) * .4; p.oy = Math.sin(a) * .4;
    });
  };
  var title = box.querySelector(".hero-text") || box.querySelector(".hero-title");
  var place = function (c, x, y) {
    c.x = x; c.y = y;
    c.el.style.left = c.x + "px"; c.el.style.top = c.y + "px"; c.el.style.width = c.w + "px"; c.el.style.height = c.h + "px";
  };
  var layout = function () {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    box.style.minHeight = ""; box.style.paddingTop = "";
    W = box.clientWidth;
    // where the text of the lab name and the lede actually is (the blocks span the whole width)
    var bb = box.getBoundingClientRect(), tL = 1e9, tR = -1e9, parts = title.querySelectorAll("h1, p");
    [].forEach.call(parts.length ? parts : [title], function (e) {
      var rg = document.createRange(); rg.selectNodeContents(e); var r = rg.getBoundingClientRect();
      tL = Math.min(tL, r.left - bb.left); tR = Math.max(tR, r.right - bb.left);
    });
    var left = chars.filter(function (c) { return c.k === "sanjini" || c.k === "rocky"; }), right = chars.filter(function (c) { return left.indexOf(c) < 0; });
    var hR = Math.min(Math.max(110, Math.min(190, window.innerHeight * .17)), W * .14)   /* = --char-h in main.css */, gap = Math.max(10, hR * .1), side = Math.max(28, hR * .25), edge = 16;
    var wid = function (g) { return g.reduce(function (a, c) { return a + c.s * hR * (c.big || 1) * c.ar; }, 0) + gap * (g.length - 1); };
    var k = Math.min(1, (tL - side - edge) / wid(left), (W - tR - side - edge) / wid(right));
    if (W >= 760 && k >= .6) {
      // Sanjini & Rocky stand left of the lab name, Daeny, Tory & Buddy right of it, all on one floor line
      var x = tL - side - wid(left) * k;
      hR *= k; gap *= k;
      box.style.minHeight = Math.round(hR + 12) + "px"; H = box.clientHeight;
      // each side is centred on the text group (its tallest character fills the height), standing on one floor line
      bb = box.getBoundingClientRect(); var tb = title.getBoundingClientRect(), mid = (tb.top + tb.bottom) / 2 - bb.top;
      var floor = function (g) { return mid + Math.max.apply(null, g.map(function (c) { return c.h; })) / 2; };
      chars.forEach(function (c) { c.h = c.s * hR * (c.big || 1); c.w = c.h * c.ar; });
      var fl = floor(left); left.forEach(function (c) { place(c, x, fl - c.h); x += c.w + gap; });
      x = tR + side;
      var fr = floor(right); right.forEach(function (c) { place(c, x, fr - c.h); x += c.w + gap; });
    } else {
      // phones and narrow windows: everyone in one row above the lab name
      var rowH = Math.max(84, Math.min(130, W * .28)), hMax = (rowH - 8) * .96, g2 = Math.min(W * .04, 24);
      box.style.paddingTop = rowH + "px";
      var tot = chars.reduce(function (a, c) { return a + c.s * hMax * c.ar; }, 0) + g2 * (chars.length - 1), kk = Math.min(1, (W - 2 * edge) / tot);
      var x2 = (W - tot * kk) / 2;
      chars.forEach(function (c) { c.h = c.s * hMax * kk; c.w = c.h * c.ar; place(c, x2, rowH - 4 - c.h); x2 += c.w + g2 * kk; });
      H = rowH;   // the burst stays in the row band, off the title
    }
    // the canvas covers the whole hero so the burst can reach every part of the navy area (below the header, off the photos)
    if (hero) {
      var b0 = box.getBoundingClientRect(), hr = hero.getBoundingClientRect(), sr = slidesEl ? slidesEl.getBoundingClientRect() : null;
      cv.style.top = (hr.top - b0.top) + "px"; cv.style.left = (hr.left - b0.left) + "px"; cv.style.width = hr.width + "px"; cv.style.height = hr.height + "px";
      A = { x0: hr.left - b0.left + 6, y0: hr.top - b0.top + 70, x1: hr.right - b0.left - 6, y1: hr.bottom - b0.top - 6 };
      if (sr) SL = { y0: sr.top - b0.top - 6, y1: sr.bottom - b0.top + 6 };
    }
    offX = -cv.offsetLeft; offY = -cv.offsetTop;
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); if (gl) gl.viewport(0, 0, cv.width, cv.height);
    chars.forEach(function (c) { if (c.state === "out") spots(c); });
  };
  var toggle = function (c) {
    if (c.state === "in" && c.t < 2) return;
    if (c.state === "out") { c.state = "in"; c.t = 0; c.pts.forEach(function (p) { p.dl = Math.random() * .35; }); }
    else { c.state = "out"; c.t = 0; c.pts.forEach(function (p) { p.dl = Math.random() * .3; p.jx = Math.random(); p.jy = Math.random(); }); spots(c); c.el.classList.remove("float"); }
  };
  // a click on the empty navy area gathers whoever is scattered
  (hero || box).addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(".hero-slides, a, button, img")) return;
    chars.forEach(function (c) { if (c.state === "out") toggle(c); });
  });
  // on load each character gathers from a loose cloud of its own gaussians around where it stands (like the old 3D characters)
  var cloud = function (c) {
    var cx = c.x + c.w / 2, cy = c.y + c.h * .55, rx = Math.max(c.w * 1.1, c.h * .9), ry = Math.max(c.h * .8, H * .35);
    c.pts.forEach(function (p) {
      var a = Math.random() * 6.283, r = Math.sqrt(Math.random());
      p.sx = cx + Math.cos(a) * r * rx; p.sy = Math.max(2, Math.min(H - 2, cy + Math.sin(a) * r * ry)); p.dl = Math.random() * .6;
    });
  };
  layout(); chars.forEach(cloud);
  window.addEventListener("resize", layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);   // the title width changes once the web font is in
  if (!gl) { chars.forEach(function (c) { c.el.style.opacity = 1; c.el.classList.add("float"); }); return; }   // no WebGL: just the images
  // one quad per gaussian: corner in sigma units, two axis vectors in pixels
  var VS = "attribute vec2 aC;attribute vec2 aP;attribute vec4 aAx;attribute vec4 aCol;attribute float aG;uniform vec2 uR;varying vec2 vUV;varying vec4 vCol;varying float vG;" +
    "void main(){float ext=3.0*(1.0+2.0*aG);vec2 p=aP+aC.x*ext*aAx.xy+aC.y*ext*aAx.zw;vUV=aC*ext;vCol=aCol;vG=aG;gl_Position=vec4(p.x/uR.x*2.0-1.0,1.0-p.y/uR.y*2.0,0.0,1.0);}";
  // core gaussian + (while scattered) a soft halo; blended back to front like in training
  var FS = "precision mediump float;varying vec2 vUV;varying vec4 vCol;varying float vG;" +
    "void main(){float r2=dot(vUV,vUV);float a=min(0.99,vCol.a*(exp(-0.5*r2)+vG*0.12*exp(-0.5*r2/9.0)));vec3 c=mix(vCol.rgb,vec3(1.0),0.35*vG);gl_FragColor=vec4(c*a,a);}";
  var sh = function (t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  var prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  var buf = gl.createBuffer(), STR = 13, arr = new Float32Array(total * 6 * STR), uR = gl.getUniformLocation(prog, "uR");
  var attrs = [["aC", 2, 0], ["aP", 2, 2], ["aAx", 4, 4], ["aCol", 4, 8], ["aG", 1, 12]].map(function (a) { return [gl.getAttribLocation(prog, a[0]), a[1], a[2]]; });
  var CORN = [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1], last = performance.now(), T = 0;
  var tick = function (now) {
    var dt = Math.min(.05, (now - last) / 1000), n = 0; last = now; T += dt;
    chars.forEach(function (c) {
      c.t += dt; var FLY = 1.5;
      // gathering: gaussians fly home and take their trained shape, then the official image fades in over them
      var swap = c.state === "in" ? ease((c.t - FLY - .45) / .5) : 0;
      c.el.style.opacity = swap;
      if (swap >= 1) { if (!c.el.classList.contains("float")) c.el.classList.add("float"); return; }
      var fade = 1 - swap;
      for (var pi = c.pts.length - 1; pi >= 0; pi--) {   // training stacks gaussian 0 on top, so draw from the last one
        var p = c.pts[pi], k = ease((c.t - p.dl) / (c.state === "in" ? FLY - .6 : .9));
        if (c.state === "out") k = 1 - k;
        var gw = 1 - k, tx = c.x + p.u * c.w, ty = c.y + p.v * c.h;
        // while scattered each gaussian drifts slowly and twinkles; about one in eight sparkles brighter
        var drift = c.state === "out" ? Math.min(c.t, 12) * 2.2 : 0;   // keeps spreading out slowly, like smoke
        var bx = p.sx + (p.ox || 0) * drift + Math.sin(T * .35 + p.dr * 7) * 10 * gw, by = p.sy + (p.oy || 0) * drift + Math.cos(T * .3 + p.ph * 5) * 6 * gw;
        var x = bx + (tx - bx) * k, y = by + (ty - by) * k, w2 = k * k;
        // scattered, each one stays a stretched 2D gaussian (an ellipse) that turns slowly, not a round dot
        var sa = p.r0 * Math.sqrt(p.el) * 1.5, sb = p.r0 / Math.sqrt(p.el) * 1.5, th = p.th + gw * (T * p.es + p.dr);
        var ax = p.ax * c.h * w2 + sa * (1 - w2), ay = p.ay * c.h * w2 + sb * (1 - w2), cs = Math.cos(th), sn = Math.sin(th);
        var tw = .5 + .5 * Math.sin(T * p.sp * 2.2 + p.ph), so = p.hi ? .25 + .6 * tw * tw : .12 + .16 * tw;
        var op = (p.op * w2 + so * (1 - w2)) * fade, glow = gw * (p.hi ? 1 : .35);
        for (var q = 0; q < 6; q++) {
          var o = n * STR;
          arr[o] = CORN[q * 2]; arr[o + 1] = CORN[q * 2 + 1]; arr[o + 2] = (x + offX) * dpr; arr[o + 3] = (y + offY) * dpr;
          arr[o + 4] = cs * ax * dpr; arr[o + 5] = sn * ax * dpr; arr[o + 6] = -sn * ay * dpr; arr[o + 7] = cs * ay * dpr;
          arr[o + 8] = p.r; arr[o + 9] = p.g; arr[o + 10] = p.b; arr[o + 11] = op; arr[o + 12] = glow; n++;
        }
      }
    });
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, n * STR), gl.DYNAMIC_DRAW);
      attrs.forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, STR * 4, a[2] * 4); });
      gl.uniform2f(uR, cv.width, cv.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* Home page: sections come in as you scroll down (fade up, slide in from the sides, a small stagger inside lists).
   Everything is visible without JavaScript or with "reduce motion"; each part animates once. */
(function () {
  if (!document.body.classList.contains("page-index")) return;
  if (!("IntersectionObserver" in window) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  var add = function (sel, fx, step) {
    document.querySelectorAll(sel).forEach(function (el, i) { el.classList.add("rv", "rv-" + fx); el.style.setProperty("--rv-d", (step ? i * step : 0) + "ms"); });
  };
  add(".home-news .news-head", "up"); add(".home-news .news-strip", "up");
  add("#research .research-hub-head", "up");
  add("#research .fc", "up", 90); add("#research .demos-label", "up");
  add(".recruit-band .recruit-text", "left"); add(".recruit-band .recruit-chars", "right");
  document.querySelectorAll("#research .demo").forEach(function (el, i) { el.classList.add("rv", i === 0 ? "rv-up" : (i % 2 ? "rv-left" : "rv-right")); });
  add(".home-feed .feed-block:first-child", "left"); add(".home-feed .feed-block:last-child", "right");
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("rv-on"); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".rv").forEach(function (el) { io.observe(el); });
})();

/* Recruiting band: a night sky. Small stars twinkle, a few bright ones have a soft cross of light,
   and now and then a shooting star crosses. It only animates while the band is on screen; with "reduce motion" the sky stays still. */
(function () {
  var band = document.querySelector(".recruit-band");
  if (!band) return;
  var cv = document.createElement("canvas"); cv.className = "recruit-sky"; cv.setAttribute("aria-hidden", "true");
  band.insertBefore(cv, band.firstChild);
  var ctx = cv.getContext("2d"); if (!ctx) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, dpr = 1, stars = [], shoot = null, nextShoot = 3, on = false, last = 0, T = 0;
  var COLS = ["255,255,255", "214,236,255", "190,240,246", "255,236,200"];
  var seed = 7, rnd = function () { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  var build = function () {
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = band.clientWidth; H = band.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    seed = 7; stars = [];
    var n = Math.round(W * H / 1700);
    for (var i = 0; i < n; i++) {
      var big = rnd() < .035;
      stars.push({ x: rnd() * W, y: Math.pow(rnd(), 1.35) * H, r: big ? 1.3 + rnd() * .9 : .35 + Math.pow(rnd(), 2) * 1.1, big: big,
        c: COLS[rnd() < .7 ? 0 : 1 + Math.floor(rnd() * 3)], a: .35 + rnd() * .55, sp: .6 + rnd() * 2.2, ph: rnd() * 6.28 });
    }
  };
  var draw = function () {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], tw = reduce ? 1 : .55 + .45 * Math.sin(T * s.sp + s.ph), a = s.a * tw * (1 - .45 * s.y / H);
      ctx.fillStyle = "rgba(" + s.c + "," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      if (s.big) {   // soft glow and a small cross of light
        var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 6);
        g.addColorStop(0, "rgba(" + s.c + "," + (a * .5).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + s.c + ",0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 6, 0, 6.283); ctx.fill();
        ctx.strokeStyle = "rgba(" + s.c + "," + (a * .55).toFixed(3) + ")"; ctx.lineWidth = .7;
        var L = s.r * (5 + 3 * tw);
        ctx.beginPath(); ctx.moveTo(s.x - L, s.y); ctx.lineTo(s.x + L, s.y); ctx.moveTo(s.x, s.y - L); ctx.lineTo(s.x, s.y + L); ctx.stroke();
      }
    }
    if (shoot) {   // a shooting star: a bright head with a fading tail
      var p = shoot.t / shoot.d, x = shoot.x + shoot.vx * shoot.t, y = shoot.y + shoot.vy * shoot.t, fade = Math.sin(Math.PI * Math.min(1, p));
      var tl = ctx.createLinearGradient(x, y, x - shoot.vx * .18, y - shoot.vy * .18);
      tl.addColorStop(0, "rgba(255,255,255," + (.9 * fade).toFixed(3) + ")"); tl.addColorStop(1, "rgba(190,240,246,0)");
      ctx.strokeStyle = tl; ctx.lineWidth = 1.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shoot.vx * .18, y - shoot.vy * .18); ctx.stroke();
    }
  };
  var tick = function (now) {
    if (!on) return;
    var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; T += dt;
    nextShoot -= dt;
    if (!shoot && nextShoot <= 0) {
      var sp = 520 + rnd() * 260, ang = .35 + rnd() * .35;
      shoot = { x: W * (.1 + rnd() * .6), y: H * rnd() * .3, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, d: .9 + rnd() * .5 };
      nextShoot = 5 + rnd() * 7;
    }
    if (shoot) { shoot.t += dt; if (shoot.t > shoot.d) shoot = null; }
    draw(); requestAnimationFrame(tick);
  };
  build(); draw();
  window.addEventListener("resize", function () { build(); draw(); });
  if (reduce || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (es) {
    var vis = es[0].isIntersecting;
    if (vis && !on) { on = true; last = 0; requestAnimationFrame(tick); } else if (!vis) on = false;
  }).observe(band);
})();
