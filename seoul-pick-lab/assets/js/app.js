/* Seoul Pick Lab — finder, routine builder, bundle bar, record modal */
(function () {
  "use strict";

  var PRODUCTS = window.SPL_PRODUCTS || [];
  var CONFIG = window.SPL_CONFIG || { bundle: { threshold: 60 }, currency: "USD" };
  var THRESHOLD = (CONFIG.bundle && CONFIG.bundle.threshold) || 60;
  var PRESETS = CONFIG.presets || [];
  var activePreset = null;

  var SKIN_LABEL = { all: "All skin", oily: "Oily & pore", dry: "Dry", sensitive: "Sensitive", acne: "Acne-prone" };
  var CONCERN_LABEL = { glass: "Glass skin", pores: "Pores & exfoliation", barrier: "Barrier & hydration", lip: "Lip & overnight" };
  var BUDGET_LABEL = { under15: "Under $15", under25: "Under $25", set60: "Free-ship set" };
  var STEP_LABEL = { 0: ["00", "CLEANSE"], 1: ["01", "PREP"], 2: ["02", "TREAT"], 3: ["03", "SEAL"] };

  var state = { skin: "all", concern: "glass", budget: "under25" };
  var bundle = [];

  try {
    var saved = JSON.parse(localStorage.getItem("spl.bundle") || "[]");
    if (Array.isArray(saved)) bundle = saved.filter(function (id) { return byId(id); });
  } catch (e) {}

  function byId(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function money(v) { return "$" + (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, ""); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  /* GA4 buy tracking hook (assets/js/spl-track.js reads these). */
  function buyData(p, retailer, pageType) {
    return ' data-buy="' + retailer + '" data-item="' + esc(p.id) + '" data-item-name="' + esc(p.brand + " " + p.name) + '" data-brand="' + esc(p.brand) + '" data-price="' + p.price + '" data-page-type="' + pageType + '"';
  }
  function oyLabel(p) { return /\/search/.test(p.oy || "") ? "Search Olive Young US" : "Shop Olive Young US"; }

  function skinOk(p) { return state.skin === "all" || p.skins.indexOf(state.skin) >= 0 || p.skins.indexOf("all") >= 0; }
  function concernOk(p) { return p.concerns.indexOf(state.concern) >= 0; }
  function budgetOk(p) { return p.bands.indexOf(state.budget) >= 0; }

  function score(p) {
    var s = 0;
    if (state.skin !== "all" && (p.skins.indexOf(state.skin) >= 0 || p.skins.indexOf("all") >= 0)) s += 3;
    if (p.concerns.indexOf(state.concern) >= 0) s += 3;
    if (p.bands.indexOf(state.budget) >= 0) s += 1;
    return s;
  }

  function pick() {
    var strict = PRODUCTS.filter(function (p) { return skinOk(p) && concernOk(p) && budgetOk(p); });
    var relaxed = null, note = "";
    if (!strict.length) {
      relaxed = PRODUCTS.filter(function (p) { return skinOk(p) && concernOk(p); });
      note = "Nothing matches all three exactly. Showing the closest: " + SKIN_LABEL[state.skin] + " · " + CONCERN_LABEL[state.concern] + " (budget relaxed).";
      if (!relaxed.length) {
        relaxed = PRODUCTS.filter(function (p) { return concernOk(p); });
        note = "No " + SKIN_LABEL[state.skin] + " pick for this concern yet. Showing every " + CONCERN_LABEL[state.concern] + " option instead.";
      }
      if (!relaxed.length) {
        relaxed = PRODUCTS.slice();
        note = "No exact match. Showing the full shelf.";
      }
    }
    var list = (strict.length ? strict : relaxed).slice().sort(function (a, b) {
      return score(b) - score(a) || a.price - b.price;
    });
    return { list: list, exact: !!strict.length, note: note };
  }

  function routineFor(list) {
    var out = [];
    [1, 2, 3].forEach(function (step) {
      var pool = list.filter(function (p) { return p.step === step; });
      var fallback = false;
      if (!pool.length) {
        pool = PRODUCTS.filter(function (p) { return p.step === step && concernOk(p) && budgetOk(p); });
        fallback = true;
      }
      if (!pool.length) {
        pool = PRODUCTS.filter(function (p) { return p.step === step; });
        fallback = true;
      }
      pool.sort(function (a, b) { return score(b) - score(a) || a.price - b.price; });
      if (pool.length) out.push({ p: pool[0], fallback: fallback });
    });
    return out;
  }

  /* ---------- render: routine ---------- */
  function render() {
    var res = pick();
    var pr = activePreset ? presetById(activePreset) : null;
    var routine = [];
    if (pr && pr.top && pr.top.length) {
      routine = pr.top.map(function (id) { return { p: byId(id), fallback: false }; })
        .filter(function (r) { return r.p; });
    }
    if (routine.length !== 3) routine = routineFor(res.list);
    var rEl = document.getElementById("routine");
    var wrap = document.getElementById("fallbackNote");
    var count = document.getElementById("matchCount");

    var n = res.list.length;
    var noun = res.exact ? (n === 1 ? "match" : "matches") : (n === 1 ? "closest pick" : "closest picks");
    count.textContent = n + " " + noun + (pr ? "" : " · " + BUDGET_LABEL[state.budget] + (res.exact ? "" : " (relaxed)"));
    var tag = document.getElementById("routineTag");
    if (tag) {
      tag.textContent = pr ? (pr.emoji + " " + pr.label) : "";
      tag.setAttribute("data-on", pr ? "1" : "0");
    }

    rEl.innerHTML = routine.map(function (r) {
      var p = r.p, st = STEP_LABEL[p.step];
      var why = r.fallback ? "Closest " + st[1].toLowerCase() + " pick" : (CONCERN_LABEL[state.concern] + (state.skin !== "all" ? " · " + SKIN_LABEL[state.skin] : ""));
      var inSet = bundle.indexOf(p.id) >= 0;
      return '<div class="step" data-record="' + p.id + '">' +
        '<span class="step__no"><b>' + st[0] + '</b>' + st[1] + '</span>' +
        '<span class="step__img"><img src="' + p.image + '" alt="' + esc(p.brand + " " + p.name) + '" width="120" height="120" loading="eager"></span>' +
        '<span class="step__body">' +
          '<span class="step__brand">' + esc(p.brand) + '</span>' +
          '<span class="step__name">' + esc(p.name) + '</span>' +
          '<span class="step__meta"><span class="p">' + money(p.price) + '</span><span>' + esc(p.sub) + '</span>' + (r.fallback ? '<span class="step__flag">closest ' + st[1].toLowerCase() + '</span>' : '') + '</span>' +
          '<span class="step__why">' + esc(p.seoul) + (r.fallback ? '' : ' — ' + esc(why)) + '</span>' +
          '<span class="step__acts">' +
            '<button class="mini" type="button" data-record="' + p.id + '" aria-label="Details for ' + esc(p.brand + " " + p.name) + '">Details</button>' +
            '<a class="mini mini--buy" href="' + p.amazon + '"' + buyData(p, "amazon", "routine") + ' target="_blank" rel="noopener nofollow" aria-label="Buy ' + esc(p.brand + " " + p.name) + ' — opens an Amazon US search">Buy ↗</a>' +
            '<button class="step__add" type="button" data-add="' + p.id + '" aria-label="' + (inSet ? "Remove " : "Add ") + esc(p.name) + (inSet ? " from" : " to") + ' the free-ship set" aria-pressed="' + (inSet ? "true" : "false") + '" data-on="' + (inSet ? 1 : 0) + '">' + (inSet ? "✓" : "+") + '</button>' +
          '</span>' +
        '</span>' +
      '</div>';
    }).join("");

    wrap.innerHTML = res.note ? '<p class="fallback-note">' + esc(res.note) + '</p>' : "";

    var g = document.getElementById("grid");
    document.getElementById("gridCount").textContent = res.list.length + " of " + PRODUCTS.length;
    g.innerHTML = res.list.map(function (p) {
      var st = STEP_LABEL[p.step];
      var inSet = bundle.indexOf(p.id) >= 0;
      return '<article class="card">' +
        '<span class="card__step">' + st[0] + ' ' + st[1] + '</span>' +
        '<div class="card__img" data-record="' + p.id + '\" role="button" tabindex="0" aria-label="Open the record for ' + esc(p.brand + " " + p.name) + '"><img src="' + p.image + '" alt="' + esc(p.brand + " " + p.name) + '" width="300" height="300" loading="lazy"></div>' +
        '<div class="card__body">' +
          '<span class="card__brand">' + esc(p.brand) + '</span>' +
          '<a class="card__name" href="#p=' + encodeURIComponent(p.id) + '" data-record="' + p.id + '">' + esc(p.name) + '</a>' +
          '<span class="card__sub">' + esc(p.seoul) + '</span>' +
          '<span class="card__row"><span class="card__price">' + money(p.price) + '</span>' +
          '<button class="card__add" type="button" data-add="' + p.id + '" aria-label="' + (inSet ? "Remove " : "Add ") + esc(p.name) + (inSet ? " from" : " to") + ' the free-ship set" aria-pressed="' + (inSet ? "true" : "false") + '" data-on="' + (inSet ? 1 : 0) + '">' + (inSet ? "✓ In set" : "+ Set") + '</button></span>' +
          '<span class="card__acts">' +
            '<button class="card__det" type="button" data-record="' + p.id + '" aria-label="Details for ' + esc(p.brand + " " + p.name) + '">Details</button>' +
            '<a class="card__buy" href="' + p.amazon + '"' + buyData(p, "amazon", "grid") + ' target="_blank" rel="noopener nofollow" aria-label="Buy ' + esc(p.brand + " " + p.name) + ' — opens an Amazon US search">Buy ↗</a>' +
          '</span>' +
        '</div></article>';
    }).join("");
  }

  /* ---------- bundle ---------- */
  function saveBundle() { try { localStorage.setItem("spl.bundle", JSON.stringify(bundle)); } catch (e) {} }

  function renderBundle() {
    var sum = bundle.reduce(function (t, id) { var p = byId(id); return t + (p ? p.price : 0); }, 0);
    var bar = document.getElementById("bundle");
    var sumEl = document.getElementById("bundleSum");
    var msg = document.getElementById("bundleMsg");
    var fill = document.getElementById("bundleBar");
    sumEl.innerHTML = money(sum) + ' <small>/ $' + THRESHOLD + '</small>';
    var pct = Math.min(100, sum / THRESHOLD * 100);
    fill.style.width = pct + "%";
    if (!bundle.length) {
      msg.textContent = "Add picks for free shipping";
    } else if (sum >= THRESHOLD) {
      msg.textContent = "Free shipping unlocked · " + bundle.length;
    } else {
      msg.textContent = money(THRESHOLD - sum) + " to free ship · " + bundle.length + " item" + (bundle.length === 1 ? "" : "s");
    }
    bar.setAttribute("data-open", bundle.length ? "1" : "0");
  }

  function toggleBundle(id) {
    var i = bundle.indexOf(id);
    if (i >= 0) bundle.splice(i, 1); else bundle.push(id);
    saveBundle();
    render();
    renderBundle();
    var mAdd = document.querySelector('#mContent [data-add="' + id + '"]');
    if (mAdd) { var on = bundle.indexOf(id) >= 0; mAdd.setAttribute("data-on", on ? "1" : "0"); mAdd.textContent = on ? "✓ In your free-ship set" : "+ Add to the free-ship set"; }
  }

  /* ---------- modal ---------- */
  var lastFocus = null;

  function openModal(id, push) {
    var p = byId(id); if (!p) return;
    var st = STEP_LABEL[p.step];
    lastFocus = document.activeElement;
    document.getElementById("mStep").textContent = "Step " + st[0] + " · " + st[1];
    document.getElementById("mRole").textContent = p.role;
    var inSet = bundle.indexOf(p.id) >= 0;
    document.getElementById("mContent").innerHTML =
      '<div class="mhead">' +
        '<div class="mhead__img"><img src="' + p.image + '" alt="' + esc(p.brand + " " + p.name) + '" width="200" height="200"></div>' +
        '<div><div class="pp__brand">' + esc(p.brand) + '</div>' +
        '<h3 id="mTitle">' + esc(p.name) + '</h3>' +
        '<div class="sub">' + esc(p.sub) + '</div>' +
        '<div class="price">' + money(p.price) + ' <small>est. US price</small></div></div>' +
      '</div>' +
      '<div class="mbody">' +
        '<div class="sect"><div class="sect__h"><span>What\'s in it</span><i></i></div>' +
          '<table class="actives">' + p.actives.map(function (a) { return '<tr><th>' + esc(a.k) + '</th><td>' + esc(a.v) + '</td></tr>'; }).join("") + '</table>' +
          '<p class="note"><b>Texture:</b> ' + esc(p.texture) + '</p>' +
        '</div>' +
        '<div class="sect"><div class="sect__h"><span>How to use it — Seoul method</span><i></i></div>' +
          '<ol class="how">' + p.howto.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' +
        '</div>' +
        '<div class="sect"><div class="sect__h"><span>Common mistake vs Seoul method</span><i></i></div>' +
          '<div class="versus">' +
            '<div class="vs no"><b>✕ Common mistake</b>' + esc(p.mistake) + '</div>' +
            '<div class="vs yes"><b>✓ Seoul method</b><span class="tag">' + esc(p.seoul) + '</span>' + esc(p.seoul_detail) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="sect"><div class="sect__h"><span>Who should skip it</span><i></i></div>' +
          '<div class="skipbox"><b>Honest verdict</b>' + esc(p.skip) + '</div>' +
        '</div>' +
        '<div class="sect"><div class="sect__h"><span>See the texture</span><i></i></div>' +
          '<div class="video" data-id="' + esc(p.video.id) + '" data-title="' + esc(p.video.title) + '">' +
            '<img src="https://i.ytimg.com/vi/' + esc(p.video.id) + '/hqdefault.jpg" alt="' + esc(p.video.title) + '" loading="lazy" width="480" height="360">' +
            '<button type="button" data-play="1" aria-label="Play video: ' + esc(p.video.title) + '"><span class="play">▶</span><span class="cap">▶ ' + esc(p.video.channel) + '</span></button>' +
          '</div>' +
          '<p class="note">' + esc(p.video.channel) + ' · loaded only when you press play. <a href="https://www.youtube.com/watch?v=' + esc(p.video.id) + '" target="_blank" rel="noopener">Watch on YouTube ↗</a></p>' +
        '</div>' +
        '<p class="note">' + esc(p.fact) + '</p>' +
        '<p class="note">Estimate only; the retailer\'s live price applies. Links are unaffiliated.</p>' +
        '<div class="mfoot">' +
          '<button type="button" data-add="' + p.id + '" data-on="' + (inSet ? 1 : 0) + '">' + (inSet ? "✓ In your free-ship set" : "+ Add to the free-ship set") + '</button>' +
          '<a href="' + p.url + '" style="text-decoration:none"><button type="button">Full record →</button></a>' +
        '</div>' +
        '<p class="note">' + esc(p.image_note || "") + '</p>' +
      '</div>';

    var barAm = document.getElementById("mBarAm"), barOy = document.getElementById("mBarOy");
    barAm.href = p.amazon; barOy.href = p.oy;
    barAm.setAttribute("data-buy", "amazon");
    barOy.setAttribute("data-buy", "olive_young");
    [barAm, barOy].forEach(function (b) {
      b.setAttribute("data-item", p.id);
      b.setAttribute("data-item-name", p.brand + " " + p.name);
      b.setAttribute("data-brand", p.brand);
      b.setAttribute("data-price", p.price);
      b.setAttribute("data-page-type", "sheet");
    });
    barAm.setAttribute("aria-label", "Check " + p.brand + " " + p.name + " on Amazon US — opens a search");
    barOy.setAttribute("aria-label", oyLabel(p) + " — " + p.brand + " " + p.name + " at Olive Young US");
    barOy.textContent = oyLabel(p);

    document.getElementById("modal").setAttribute("data-open", "1");
    document.body.style.overflow = "hidden";
    document.getElementById("sheet").scrollTop = 0;
    var close = document.querySelector(".modal__close"); if (close) close.focus();
    if (push !== false && history.replaceState) history.replaceState(null, "", "#p=" + encodeURIComponent(id));
  }

  function closeModal() {
    document.getElementById("modal").setAttribute("data-open", "0");
    document.body.style.overflow = "";
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add) { e.preventDefault(); e.stopPropagation(); toggleBundle(add.getAttribute("data-add")); return; }

    var link = e.target.closest("a[href]");
    var open = e.target.closest("[data-record]");
    if (open && (!link || link.hasAttribute("data-record"))) { e.preventDefault(); openModal(open.getAttribute("data-record")); return; }

    if (e.target.closest("[data-close]")) { closeModal(); return; }

    var play = e.target.closest("[data-play]");
    if (play) {
      var box = play.closest(".video");
      var id = box.getAttribute("data-id");
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
      f.title = box.getAttribute("data-title") || "Product video";
      f.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture");
      f.setAttribute("allowfullscreen", "");
      f.referrerPolicy = "strict-origin-when-cross-origin";
      box.innerHTML = ""; box.appendChild(f);
      return;
    }

    var preset = e.target.closest("[data-preset]");
    if (preset) { applyPreset(preset.getAttribute("data-preset")); return; }

    var chip = e.target.closest(".chip");
    if (chip) {
      if (chip.hasAttribute("data-skin")) state.skin = chip.getAttribute("data-skin");
      if (chip.hasAttribute("data-concern")) state.concern = chip.getAttribute("data-concern");
      if (chip.hasAttribute("data-budget")) state.budget = chip.getAttribute("data-budget");
      syncChips(); syncPresetFromState(); render();
      return;
    }

    if (e.target.id === "bundleClear") {
      bundle = []; saveBundle(); render(); renderBundle(); return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.getElementById("modal").getAttribute("data-open") === "1") closeModal();
    if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("data-record") &&
        !e.target.closest("button, a")) {
      e.preventDefault(); openModal(e.target.getAttribute("data-record"));
    }
  });

  function syncChips() {
    document.querySelectorAll("#skinChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-skin") === state.skin ? "true" : "false"); });
    document.querySelectorAll("#concernChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-concern") === state.concern ? "true" : "false"); });
    document.querySelectorAll("#budgetChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-budget") === state.budget ? "true" : "false"); });
  }

  /* ---------- 1-tap presets ---------- */
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function renderPresets() {
    document.querySelectorAll("[data-preset]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-preset") === activePreset ? "true" : "false");
    });
  }

  function syncPresetFromState() {
    activePreset = null;
    PRESETS.forEach(function (pr) {
      if (pr.skin === state.skin && pr.concern === state.concern && pr.budget === state.budget) activePreset = pr.id;
    });
    renderPresets();
  }

  function applyPreset(id) {
    var pr = presetById(id);
    if (!pr) return;
    state.skin = pr.skin; state.concern = pr.concern; state.budget = pr.budget;
    activePreset = pr.id;
    syncChips(); renderPresets(); render();
    // A preset never adds anything to the free-ship set — the visitor picks.
    var head = document.querySelector(".rhead");
    if (head && head.getBoundingClientRect().top > window.innerHeight - 150) {
      head.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* ---------- today's lab pick ---------- */
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function renderFeatured() {
    var btn = document.getElementById("featBtn");
    if (!btn) return;
    var p = CONFIG.featuredId ? byId(CONFIG.featuredId) : null;
    if (!p) {
      var d = new Date();
      var doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
      p = PRODUCTS[doy % PRODUCTS.length];
    }
    if (!p) return;
    btn.setAttribute("data-record", p.id);
    btn.setAttribute("aria-label", "Today's lab pick: " + p.brand + " " + p.name + " — open the record");
    var img = btn.querySelector(".feat__img img");
    img.src = p.image; img.alt = p.brand + " " + p.name;
    document.getElementById("featName").innerHTML = esc(p.brand + " " + p.name);
    document.getElementById("featPrice").textContent = money(p.price);
    var t = document.getElementById("featDate");
    var iso = todayISO();
    t.textContent = iso; t.setAttribute("datetime", iso);
  }

  /* ---------- quick jump tabs ---------- */
  function setJump(name) {
    document.querySelectorAll("[data-jump]").forEach(function (a) {
      if (a.getAttribute("data-jump") === name) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  var jumpTick = false;
  function trackJump() {
    var c = document.getElementById("checker");
    if (!c) return;
    setJump(c.getBoundingClientRect().top <= 150 ? "checker" : "finder");
  }

  window.addEventListener("scroll", function () {
    if (jumpTick) return;
    jumpTick = true;
    requestAnimationFrame(function () { jumpTick = false; trackJump(); });
  }, { passive: true });

  render();
  renderBundle();
  renderFeatured();
  renderPresets();
  trackJump();

  var m = location.hash.match(/^#p=(.+)$/);
  if (m) openModal(decodeURIComponent(m[1]), false);
})();
