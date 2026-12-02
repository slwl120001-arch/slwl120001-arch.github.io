/* Seoul Pick Lab — ingredient conflict & synergy checker.
   Rules follow standard dermatology guidance on these actives (not brand claims). */
(function () {
  "use strict";
  var PRODUCTS = window.SPL_PRODUCTS || [];
  var byId = {};
  PRODUCTS.forEach(function (p) { byId[p.id] = p; });

  var LABEL = {
    acid: "AHA/BHA acids", retinoid: "retinoid", vitc: "vitamin C (L-ascorbic)", bpo: "benzoyl peroxide",
    ha: "hyaluronic acid", panthenol: "panthenol", centella: "centella", barrier: "ceramides & barrier lipids",
    snail: "snail mucin", heartleaf: "heartleaf", niacinamide: "niacinamide", spf: "SPF filters",
    lip: "lip care", occlusive: "occlusives", patch: "hydrocolloid", oil: "plant oils", ferment: "ferments"
  };

  // standalone actives the reader may be using already
  var ACTIVES = [
    { id: "retinol", name: "Retinol 0.5%", sub: "OTC night serum", families: ["retinoid"], kind: "active" },
    { id: "vitc", name: "Vitamin C 15%", sub: "L-ascorbic acid serum", families: ["vitc"], kind: "active" },
    { id: "bpo", name: "Benzoyl peroxide 2.5–5%", sub: "acne spot treatment", families: ["bpo"], kind: "active" },
    { id: "acid", name: "AHA/BHA exfoliant", sub: "glycolic / salicylic", families: ["acid"], kind: "active" },
    { id: "nia", name: "Niacinamide 10%", sub: "brightening serum", families: ["niacinamide"], kind: "active" }
  ];

  var RULES = [
    // ---- conflicts (evidence-based) ----
    { type: "conflict", a: "acid", b: "retinoid", title: "Two exfoliation mechanisms in one night",
      why: "AHA/BHA pads break down dead cells at the surface while a retinoid accelerates turnover underneath. Layered on the same night the irritation adds up (stinging, flaking) before either gives its benefit.",
      how: "Alternate nights: acid pad one night, retinoid the next. On retinoid nights use the pad only on the T-zone, or skip it." },
    { type: "conflict", a: "acid", b: "vitc", title: "Two low-pH layers, one skin",
      why: "L-ascorbic acid is formulated around pH 3 and AHA/BHA below pH 4. Stacking them raises the chance of stinging and redness, and neither absorbs better for it.",
      how: "Split them: vitamin C in the morning, the acid pad at night. Wait a minute between layers if you do use both." },
    { type: "conflict", a: "acid", b: "bpo", title: "Exfoliant plus peroxide = irritation",
      why: "Benzoyl peroxide is already drying and irritating on its own. Used with an acid on the same area it commonly produces peeling and redness.",
      how: "Benzoyl peroxide on the spot only, in the morning. Acid pad at night, and not on the same patch of skin." },
    { type: "conflict", a: "retinoid", b: "vitc", title: "Both want the same slot",
      why: "Vitamin C is happiest in the morning and retinoids at night; used together they raise irritation without a proven extra benefit.",
      how: "Vitamin C AM, retinoid PM. That split is also what most dermatologists recommend for tolerance." },
    { type: "conflict", a: "retinoid", b: "bpo", title: "Peroxide can degrade the retinoid",
      why: "Benzoyl peroxide is a strong oxidiser and degrades tretinoin — the classic reason they are not layered. Adapalene is the exception (BPO + adapalene is a formulated product), but a retinol serum is not.",
      how: "Benzoyl peroxide in the morning on spots; retinol at night. If your skin is sensitive, use them on different days." },
    { type: "conflict", a: "vitc", b: "bpo", title: "Peroxide oxidises vitamin C",
      why: "Benzoyl peroxide oxidises L-ascorbic acid, so the vitamin C you paid for turns into a weaker, yellowing form on the skin.",
      how: "Keep them apart: vitamin C in the morning, benzoyl peroxide at night (or spot-only in the day on a different area)." },
    { type: "conflict", a: "patch", b: "acid", title: "A patch seals the acid in",
      why: "Hydrocolloid holds whatever is under it against the skin. An acid or retinoid trapped under a patch for 8 hours is a recipe for a burn-like irritation.",
      how: "Patch on clean, dry skin with nothing underneath. Do the acid pad on a different area, or skip that night." },
    { type: "conflict", a: "patch", b: "retinoid", title: "Don't seal a retinoid under a patch",
      why: "The patch concentrates the active and blocks air, which increases irritation on an already inflamed spot.",
      how: "Apply the patch on bare skin. Use the retinoid on the rest of the face, away from patches." },
    { type: "conflict", a: "acid", b: "acid", title: "Two exfoliants is one too many",
      why: "Stacking an AHA/BHA product on another acid product doubles the dose without doubling the result.",
      how: "Use one exfoliating step at a time. Alternate products rather than layering them." },

    // ---- synergies ----
    { type: "synergy", a: "acid", b: "ha", title: "Exfoliate, then flood with water",
      why: "After AHA/BHA lifts dead cells, the skin holds water better. A hyaluronic serum straight after is the classic Korean pairing for a glass finish.",
      how: "Pad first, wait 1–2 minutes, then hyaluronic serum on damp skin, then a cream to seal it." },
    { type: "synergy", a: "acid", b: "panthenol", title: "Calm what you just exfoliated",
      why: "Panthenol and allantoin reduce the tight, stingy feeling after exfoliation, so you can keep using the acid without wrecking the barrier.",
      how: "Acid pad, then a panthenol or centella layer, then moisturizer." },
    { type: "synergy", a: "acid", b: "centella", title: "A buffer under the acid",
      why: "Centella is the quiet layer Korean routines put under actives: it calms redness while the exfoliant works.",
      how: "Centella ampoule first on damp skin, acid pad after it dries (or on alternate nights if you are sensitive)." },
    { type: "synergy", a: "acid", b: "heartleaf", title: "Soothing prep for a strong step",
      why: "Heartleaf is used as a calming first layer; it makes an acid step easier to tolerate on reactive skin.",
      how: "2–3 layers of heartleaf toner, then the pad, then moisturizer." },
    { type: "synergy", a: "retinoid", b: "barrier", title: "The barrier sandwich",
      why: "Ceramides and cholesterol refill what a retinoid strips out. This is the standard way to keep retinoid dryness manageable.",
      how: "Moisturizer, retinoid, moisturizer again (thin layers) — or retinoid first on dry skin, cream on top." },
    { type: "synergy", a: "retinoid", b: "ha", title: "Water first, retinoid second",
      why: "Hydration reduces the tightness that makes people quit retinoids in week two.",
      how: "Hyaluronic serum on damp skin, wait until dry, then the retinoid, then cream." },
    { type: "synergy", a: "retinoid", b: "panthenol", title: "Soothe around the retinoid",
      why: "Panthenol softens the sting and flaking that come with the first weeks of a retinoid.",
      how: "Use the panthenol/centella layer on retinoid nights, and a thicker cream on the off nights." },
    { type: "synergy", a: "retinoid", b: "centella", title: "Calm the retinoid nights",
      why: "Centella is used to reduce visible redness while the skin adapts to a retinoid.",
      how: "Centella ampoule before the retinoid on dry skin, or on the nights you skip the retinoid." },
    { type: "synergy", a: "vitc", b: "spf", title: "Antioxidant plus UV filter",
      why: "Vitamin C is depleted by UV exposure; pairing it with a broad-spectrum sunscreen is the best-supported antioxidant/SPF combination.",
      how: "Vitamin C serum first, then sunscreen as the last step. Reapply the sunscreen, not the vitamin C." },
    { type: "synergy", a: "ha", b: "barrier", title: "Humectant under an occlusive",
      why: "Hyaluronic acid pulls water in; ceramides and oils keep it from evaporating. Together they hold moisture far longer than either alone.",
      how: "Hyaluronic serum on damp skin, then the ceramide cream within a minute." },
    { type: "synergy", a: "ha", b: "panthenol", title: "Hydration that also soothes",
      why: "Panthenol holds water and calms; hyaluronic acid adds volume. A gentle pairing for dehydrated, reactive skin.",
      how: "Either order works — keep both under a cream." },
    { type: "synergy", a: "snail", b: "barrier", title: "Repair, then seal",
      why: "Snail mucin is a humectant film; a ceramide cream on top keeps it from drying out.",
      how: "Snail essence on damp skin, cream on top within a minute." },
    { type: "synergy", a: "spf", b: "niacinamide", title: "Tone support under the sunscreen",
      why: "Niacinamide is stable under sunscreen filters and supports the barrier that UV exposure stresses.",
      how: "Niacinamide layer first, sunscreen last." }
  ];

  var MYTHS = [
    { a: "niacinamide", b: "vitc", title: "Niacinamide + vitamin C is not a conflict",
      why: "The old 'flushing' warning came from studies using heat and very high concentrations decades ago. In modern cosmetic formulas the two are routinely combined.",
      how: "Layer them in either order; no waiting needed." },
    { a: "spf", b: "acid", title: "Sunscreen is fine after an acid",
      why: "Sunscreen doesn't cancel an exfoliant — and after AHA/BHA your skin is more photosensitive, so daily SPF matters more.",
      how: "Acid at night, sunscreen every morning." }
  ];

  var picks = { a: null, b: null };
  var slotOpen = null;

  function item(id) {
    if (byId[id]) {
      var p = byId[id];
      return { id: id, name: p.brand + " " + p.name, sub: p.role + " · " + p.sub, families: p.families || [], kind: "product" };
    }
    for (var i = 0; i < ACTIVES.length; i++) if (ACTIVES[i].id === id) return ACTIVES[i];
    return null;
  }
  function famLabel(f) { return LABEL[f] || f; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  function match(it, type) {
    if (!it.a || !it.b) return [];
    var A = it.a.families, B = it.b.families, out = [];
    RULES.forEach(function (r) {
      if (r.type !== type) return;
      var hit = (A.indexOf(r.a) >= 0 && B.indexOf(r.b) >= 0) || (A.indexOf(r.b) >= 0 && B.indexOf(r.a) >= 0);
      if (hit) out.push(r);
    });
    return out;
  }

  function myth(it) {
    if (!it.a || !it.b) return [];
    var A = it.a.families, B = it.b.families;
    return MYTHS.filter(function (r) {
      return (A.indexOf(r.a) >= 0 && B.indexOf(r.b) >= 0) || (A.indexOf(r.b) >= 0 && B.indexOf(r.a) >= 0);
    });
  }

  function renderSlots() {
    ["a", "b"].forEach(function (k) {
      var el = document.querySelector('[data-slot="' + k + '"]');
      var it = picks[k] ? item(picks[k]) : null;
      el.setAttribute("data-filled", it ? "1" : "0");
      el.innerHTML = it
        ? '<span class="slot__k">Pick ' + (k === "a" ? "1" : "2") + '</span><span class="slot__v">' + esc(it.name) + '</span><span class="slot__a">' + esc(it.sub) + '</span>'
        : '<span class="slot__k">Pick ' + (k === "a" ? "1" : "2") + '</span><span class="slot__v slot__empty">Choose a product<br>or an active</span><span class="slot__a">Tap to open the list</span>';
    });
  }

  function renderResult() {
    var box = document.getElementById("checkerResult");
    if (!picks.a || !picks.b) {
      box.innerHTML = '<p class="checker__hint">Pick two. The verdict appears here — what to keep apart, what to layer, and why.</p>';
      return;
    }
    var it = { a: item(picks.a), b: item(picks.b) };
    if (!it.a || !it.b) return;
    if (it.a.id === it.b.id) {
      box.innerHTML = '<div class="verdict"><b class="verdict__h">Same product twice</b><p class="verdict__t">Nothing to check.</p><p class="verdict__how">Pick a different second item.</p></div>';
      return;
    }
    var conf = match(it, "conflict"), syn = match(it, "synergy"), my = myth(it);
    syn = syn.slice(0, conf.length ? 1 : 2);
    var html = '<div class="combo"><span>' + esc(it.a.name) + '</span><i>×</i><span>' + esc(it.b.name) + '</span></div>';
    if (conf.length && syn.length) {
      html += '<p class="combo__note">Both apply. The conflict is about the same slot — separate them in time and the synergy still holds.</p>';
    }
    if (!conf.length) {
      html += '<div class="verdict ok"><b class="verdict__h">✓ No barrier conflict found</b>' +
        '<p class="verdict__t">These two can share a routine.</p></div>';
    }
    conf.forEach(function (r) {
      html += '<div class="verdict warn"><b class="verdict__h">⚠ Barrier warning</b>' +
        '<p class="verdict__t">' + esc(r.title) + '</p>' +
        '<p class="verdict__why">' + esc(r.why) + '</p>' +
        '<p class="verdict__how"><b>Use it like this ·</b> ' + esc(r.how) + '</p></div>';
    });
    syn.forEach(function (r) {
      html += '<div class="verdict ok"><b class="verdict__h">✓ Seoul glow synergy</b>' +
        '<p class="verdict__t">' + esc(r.title) + '</p>' +
        '<p class="verdict__why">' + esc(r.why) + '</p>' +
        '<p class="verdict__how"><b>Layer it like this ·</b> ' + esc(r.how) + '</p></div>';
    });
    my.forEach(function (r) {
      html += '<div class="verdict flat"><b class="verdict__h">≠ Not a conflict</b>' +
        '<p class="verdict__t">' + esc(r.title) + '</p>' +
        '<p class="verdict__why">' + esc(r.why) + '</p>' +
        '<p class="verdict__how"><b>·</b> ' + esc(r.how) + '</p></div>';
    });
    if (!conf.length && !syn.length && !my.length) {
      html += '<div class="verdict flat"><b class="verdict__h">No listed interaction</b>' +
        '<p class="verdict__why">Nothing in the ingredient lists of these two is a known conflict. Layer thinnest to thickest, and finish with sunscreen in the morning.</p></div>';
    }
    html += '<p class="checker__foot">Based on standard dermatology guidance for these actives, not on brand claims. Patch test, and ask a dermatologist if your skin is under treatment.</p>';
    box.innerHTML = html;
  }

  function openChooser(slot) {
    slotOpen = slot;
    document.getElementById("chooserTitle").textContent = slot === "a" ? "Pick the first item" : "Pick the second item";
    var list = document.getElementById("chooserList");
    var html = '<p class="chooser__grp">Actives you may already use</p>';
    ACTIVES.forEach(function (a) {
      html += '<button class="chooser__row" type="button" data-pick="' + a.id + '"><span class="chooser__n">' + esc(a.name) + '</span><span class="chooser__s">' + esc(a.sub) + ' · ' + a.families.map(famLabel).join(", ") + '</span></button>';
    });
    html += '<p class="chooser__grp">Products in this lab</p>';
    PRODUCTS.forEach(function (p) {
      html += '<button class="chooser__row" type="button" data-pick="' + p.id + '"><span class="chooser__n">' + esc(p.brand + " " + p.name) + '</span><span class="chooser__s">' + esc(p.role) + ' · ' + (p.families || []).map(famLabel).join(", ") + '</span></button>';
    });
    list.innerHTML = html;
    var sh = document.getElementById("chooser");
    sh.setAttribute("data-open", "1");
    document.body.style.overflow = "hidden";
    sh.querySelector(".modal__sheet").scrollTop = 0;
  }

  function closeChooser() {
    document.getElementById("chooser").setAttribute("data-open", "0");
    document.body.style.overflow = "";
  }

  function pick(id) {
    picks[slotOpen] = id;
    // if both slots hold the same item, keep it and let the result say so
    closeChooser();
    renderSlots();
    renderResult();
    var res = document.getElementById("checkerResult");
    if (res) res.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function reset() {
    picks = { a: null, b: null };
    renderSlots(); renderResult();
  }

  document.addEventListener("click", function (e) {
    var slot = e.target.closest("[data-slot]");
    if (slot) { openChooser(slot.getAttribute("data-slot")); return; }
    var row = e.target.closest("[data-pick]");
    if (row) { pick(row.getAttribute("data-pick")); return; }
    if (e.target.closest("#chooserClose") || e.target.closest("#chooser [data-close]")) { closeChooser(); return; }
    if (e.target.id === "checkerReset") { reset(); return; }
    var jump = e.target.closest("[data-check-with]");
    if (jump) {
      var m = document.getElementById("modal");
      if (m) { m.setAttribute("data-open", "0"); }
      document.body.style.overflow = "";
      picks.a = jump.getAttribute("data-check-with"); picks.b = null;
      renderSlots(); renderResult();
      document.getElementById("checker").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () { openChooser("b"); }, 350);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.getElementById("chooser").getAttribute("data-open") === "1") closeChooser();
    if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("data-slot")) {
      e.preventDefault(); openChooser(e.target.getAttribute("data-slot"));
    }
  });

  // expose for the product-page modal button and tests
  window.SPL_CHECKER = { open: openChooser, set: function (a, b) { picks.a = a; picks.b = b; renderSlots(); renderResult(); }, item: item, match: match };
  renderSlots();
  renderResult();

  var mc = (location.hash || "").match(/^#check=(.+)$/);
  if (mc) {
    picks.a = decodeURIComponent(mc[1]);
    renderSlots(); renderResult();
    setTimeout(function () {
      var el = document.getElementById("checker");
      if (el) el.scrollIntoView({ block: "start" });
      openChooser("b");
    }, 250);
  }
})();
