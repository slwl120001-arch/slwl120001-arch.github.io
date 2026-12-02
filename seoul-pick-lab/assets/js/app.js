/* Seoul Pick Lab — finder, routine builder, bundle bar, record modal */
(function () {
  "use strict";

  var PRODUCTS = window.SPL_PRODUCTS || [];
  var CONFIG = window.SPL_CONFIG || { bundle: { threshold: 60 }, currency: "USD" };
  var THRESHOLD = (CONFIG.bundle && CONFIG.bundle.threshold) || 60;

  var SKIN_LABEL = { all: "All skin", oily: "Oily & pore", dry: "Dry", sensitive: "Sensitive", acne: "Acne-prone" };
  var CONCERN_LABEL = { glass: "Glass skin", pores: "Pores & exfoliation", barrier: "Barrier & hydration", lip: "Lip & overnight" };
  var BUDGET_LABEL = { under15: "Under $15", under25: "Under $25", set60: "Free-ship set" };
  var STEP_LABEL = { 1: ["01", "PREP"], 2: ["02", "TREAT"], 3: ["03", "SEAL"] };

  var state = { skin: "all", concern: "glass", budget: "under25" };
  var bundle = [];

  try {
    var saved = JSON.parse(localStorage.getItem("spl.bundle") || "[]");
    if (Array.isArray(saved)) bundle = saved.filter(function (id) { return byId(id); });
  } catch (e) {}

  function byId(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function money(v) { return "$" + (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, ""); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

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
    var routine = routineFor(res.list);
    var rEl = document.getElementById("routine");
    var wrap = document.getElementById("fallbackNote");
    var count = document.getElementById("matchCount");

    count.textContent = res.list.length + (res.exact ? " match" : " closest pick") + (res.list.length === 1 ? "" : "s") +
      " · " + BUDGET_LABEL[state.budget] + (res.exact ? "" : " (relaxed)");

    rEl.innerHTML = routine.map(function (r) {
      var p = r.p, st = STEP_LABEL[p.step];
      var why = r.fallback ? "Closest " + st[1].toLowerCase() + " pick" : (CONCERN_LABEL[state.concern] + (state.skin !== "all" ? " · " + SKIN_LABEL[state.skin] : ""));
      return '<div class="step" data-record="' + p.id + '" role="link" tabindex="0" aria-label="' + esc(p.brand + " " + p.name + " — open record") + '">' +
        '<span class="step__no"><b>' + st[0] + '</b>' + st[1] + '</span>' +
        '<span class="step__img"><img src="' + p.image + '" alt="' + esc(p.brand + " " + p.name) + '" width="120" height="120" loading="eager"></span>' +
        '<span class="step__body">' +
          '<span class="step__brand">' + esc(p.brand) + '</span>' +
          '<span class="step__name">' + esc(p.name) + '</span>' +
          '<span class="step__meta"><span class="p">' + money(p.price) + '</span><span>' + esc(p.sub) + '</span>' + (r.fallback ? '<span class="step__flag">closest ' + st[1].toLowerCase() + '</span>' : '') + '</span>' +
          '<span class="step__why">' + esc(p.seoul) + (r.fallback ? '' : ' — ' + esc(why)) + '</span>' +
        '</span>' +
        '<button class="step__add" type="button" data-add="' + p.id + '" aria-label="Add ' + esc(p.name) + ' to the free-ship set" data-on="' + (bundle.indexOf(p.id) >= 0 ? 1 : 0) + '">' + (bundle.indexOf(p.id) >= 0 ? "✓" : "+") + '</button>' +
      '</div>';
    }).join("");

    wrap.innerHTML = res.note ? '<p class="fallback-note">' + esc(res.note) + '</p>' : "";

    var g = document.getElementById("grid");
    document.getElementById("gridCount").textContent = res.list.length + " of " + PRODUCTS.length;
    g.innerHTML = res.list.map(function (p) {
      var st = STEP_LABEL[p.step];
      return '<article class="card">' +
        '<span class="card__step">' + st[0] + ' ' + st[1] + '</span>' +
        '<div class="card__img"><img src="' + p.image + '" alt="' + esc(p.brand + " " + p.name) + '" width="300" height="300" loading="lazy"></div>' +
        '<div class="card__body">' +
          '<span class="card__brand">' + esc(p.brand) + '</span>' +
          '<a class="card__name" href="#p=' + encodeURIComponent(p.id) + '" data-record="' + p.id + '">' + esc(p.name) + '</a>' +
          '<span class="card__sub">' + esc(p.seoul) + '</span>' +
          '<span class="card__row"><span class="card__price">' + money(p.price) + '</span>' +
          '<button class="card__add" type="button" data-add="' + p.id + '" data-on="' + (bundle.indexOf(p.id) >= 0 ? 1 : 0) + '">' + (bundle.indexOf(p.id) >= 0 ? "In set ✓" : "+ Set") + '</button></span>' +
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
      msg.textContent = "Add picks to reach free shipping";
    } else if (sum >= THRESHOLD) {
      msg.textContent = "Free shipping unlocked · " + bundle.length + " item" + (bundle.length === 1 ? "" : "s");
    } else {
      msg.textContent = money(THRESHOLD - sum) + " to free shipping · " + bundle.length + " item" + (bundle.length === 1 ? "" : "s");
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
          '<p class="note"><b>Texture:</b> ' + esc(p.texture) + ' ' + esc(p.feel) + '</p>' +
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
          '<p class="note">' + esc(p.video.title) + ' — ' + esc(p.video.channel) + ' (YouTube, loaded only when you press play). <a href="https://www.youtube.com/watch?v=' + esc(p.video.id) + '" target="_blank" rel="noopener">Watch on YouTube ↗</a></p>' +
        '</div>' +
        '<div class="buy">' +
          '<a href="' + p.amazon + '" target="_blank" rel="noopener nofollow">Check on Amazon US <small>search</small></a>' +
          '<a class="alt" href="' + p.oy + '" target="_blank" rel="noopener nofollow">Shop Olive Young Global <small>search</small></a>' +
        '</div>' +
        '<p class="note">' + esc(p.fact) + ' Prices are estimates; the retailer\'s live price applies. Links are unaffiliated while no affiliate tag is configured.</p>' +
        '<div class="mfoot">' +
          '<button type="button" data-add="' + p.id + '" data-on="' + (inSet ? 1 : 0) + '">' + (inSet ? "✓ In your free-ship set" : "+ Add to the free-ship set") + '</button>' +
          '<a href="' + p.url + '" style="text-decoration:none"><button type="button">Full record →</button></a>' +
        '</div>' +
        '<p class="note">' + esc(p.image_note || "") + '</p>' +
      '</div>';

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

    var open = e.target.closest("[data-record]");
    if (open) { e.preventDefault(); openModal(open.getAttribute("data-record")); return; }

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

    var chip = e.target.closest(".chip");
    if (chip) {
      if (chip.hasAttribute("data-skin")) state.skin = chip.getAttribute("data-skin");
      if (chip.hasAttribute("data-concern")) state.concern = chip.getAttribute("data-concern");
      if (chip.hasAttribute("data-budget")) state.budget = chip.getAttribute("data-budget");
      syncChips(); render();
      return;
    }

    if (e.target.id === "bundleClear") {
      bundle = []; saveBundle(); render(); renderBundle(); return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.getElementById("modal").getAttribute("data-open") === "1") closeModal();
    if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("step")) {
      e.preventDefault(); openModal(e.target.getAttribute("data-record"));
    }
  });

  function syncChips() {
    document.querySelectorAll("#skinChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-skin") === state.skin ? "true" : "false"); });
    document.querySelectorAll("#concernChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-concern") === state.concern ? "true" : "false"); });
    document.querySelectorAll("#budgetChips .chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-budget") === state.budget ? "true" : "false"); });
  }

  render();
  renderBundle();

  var m = location.hash.match(/^#p=(.+)$/);
  if (m) openModal(decodeURIComponent(m[1]), false);
})();
