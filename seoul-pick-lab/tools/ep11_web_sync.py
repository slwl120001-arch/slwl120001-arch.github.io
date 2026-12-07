#!/usr/bin/env python3
# EP.11 web sync: featured pick = ROUND LAB Birch Juice UVLOCK set, price fixed to today's OY US price.
import json, re, io, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDX = os.path.join(ROOT, "index.html")
PRD = os.path.join(ROOT, "product/round-lab-birch-juice-sunscreen.html")

def read(p):
    with open(p, encoding="utf-8") as f: return f.read()
def write(p, s):
    with open(p, "w", encoding="utf-8") as f: f.write(s)

# ---------- index.html ----------
s = read(IDX)
m = re.search(r"window\.SPL_PRODUCTS=(\[.*?\]);window\.SPL_CONFIG=(\{.*?\});</script>", s, flags=re.S)
assert m, "block not found"
products = json.loads(m.group(1)); cfg = json.loads(m.group(2))

for p in products:
    if p["id"] == "round-lab-birch-juice-sunscreen":
        p["sub"] = "50 ml set (+ 20 ml cleanser) · SPF50+ PA++++"
        p["price"] = 16.24
        p["howto"] = [
            "After moisturizer, wait two minutes.",
            "Two finger-lengths for face and neck — about 1.25 ml.",
            "Outside, reapply every 2 hours (AAD).",
        ]
        p["mistake"] = "One thin layer, no reapply: at a quarter of the test dose, SPF 50 tests near SPF 17."
        p["seoul"] = "Two fingers, then reapply"
        p["seoul_detail"] = "SPF is tested at 2 mg/cm². Two fingers (crease to tips) is about 1 tsp — 1.25 ml for face and neck, so a 50 ml tube lasts 40 days."
        p["fact"] = "$16.24 / 50 ml set, 35% off $24.99 · 4.4★ from 22 reviews (Olive Young US, 8 Dec 2026). SPF is tested at 2 mg/cm²; real-world application is usually a quarter of that."

cfg["featuredId"] = "round-lab-birch-juice-sunscreen"
cfg["priceChecked"] = "2026-12-08"

block = ("window.SPL_PRODUCTS=" + json.dumps(products, ensure_ascii=False, separators=(",", ":"))
         + ";window.SPL_CONFIG=" + json.dumps(cfg, ensure_ascii=False, separators=(",", ":"))
         + ";</script>")
s = s[:m.start()] + block + s[m.end():]

old_feat = """    <button class="feat__btn" type="button" id="featBtn" data-record="cosrx-retinol-0-1-cream" aria-label="Today's lab pick: COSRX The Retinol 0.1 Cream — open the record">
      <span class="feat__img"><img src="assets/products/cosrx-retinol.webp" alt="COSRX The Retinol 0.1 Cream" width="92" height="92"></span>
      <span>
        <span class="feat__k">Today's lab pick · <time id="featDate" datetime="2026-12-07">2026-12-07</time></span>
        <span class="feat__n" id="featName">COSRX The Retinol 0.1 Cream</span>
      </span>
      <span class="feat__side">
        <span class="feat__price" id="featPrice">$23.50</span>"""
new_feat = """    <button class="feat__btn" type="button" id="featBtn" data-record="round-lab-birch-juice-sunscreen" aria-label="Today's lab pick: ROUND LAB Birch Juice Moisturizing Sunscreen — open the record">
      <span class="feat__img"><img src="assets/products/roundlab.webp" alt="ROUND LAB Birch Juice Moisturizing Sunscreen" width="92" height="92"></span>
      <span>
        <span class="feat__k">Today's lab pick · <time id="featDate" datetime="2026-12-08">2026-12-08</time></span>
        <span class="feat__n" id="featName">ROUND LAB Birch Juice Moisturizing Sunscreen</span>
      </span>
      <span class="feat__side">
        <span class="feat__price" id="featPrice">$16.24</span>"""
assert old_feat in s, "featured block mismatch"
s = s.replace(old_feat, new_feat, 1)
write(IDX, s)
print("index.html patched")

# ---------- product page ----------
t = read(PRD)
reps = [
    ('<div class="pp__price">$22 <small>est. US price · 2026-12-03</small></div>',
     '<div class="pp__price">$16.24 <small>Olive Young US · 2026-12-08 · 35% off $24.99</small></div>'),
    ('"price": "22.00"', '"price": "16.24"'),
    ('<p class="note">Estimated US price, checked 2026-12-03 — retailers change prices; the live price applies. Links are unaffiliated while no affiliate tag is configured.</p>',
     '<p class="note">Olive Young US price, checked 2026-12-08 ($16.24 was 35% off the $24.99 list) — sales end; the live price applies. Links are unaffiliated while no affiliate tag is configured.</p>'),
    ('<p class="mono">Prices are estimates in USD, checked 2026-12-03. Not medical advice. Product images belong to each brand.</p>',
     '<p class="mono">Prices are in USD, checked 2026-12-08. Not medical advice. Product images belong to each brand.</p>'),
    ('<div class="pp__sub">50 ml · SPF50+ PA++++ · Hydrating sunscreen</div>',
     '<div class="pp__sub">50 ml set (+ 20 ml cleanser) · SPF50+ PA++++ · Hydrating sunscreen</div>'),
    ('<ol class="how"><li>After moisturizer, wait two minutes.</li><li>Two finger-lengths over face and neck.</li><li>Midday, reapply with a stick or cushion.</li></ol>',
     '<ol class="how"><li>After moisturizer, wait two minutes.</li><li>Two finger-lengths for face and neck — about 1.25 ml, the AAD dose for face and neck.</li><li>Outside, reapply every 2 hours, or after swimming or sweating.</li></ol>'),
    ('<div class="vs no"><b>✕ Common mistake</b>Skipping moisturizer, then blaming it for pilling.</div>',
     '<div class="vs no"><b>✕ Common mistake</b>One thin layer, no reapply: at a quarter of the test dose, SPF 50 tests near SPF 17.</div>'),
    ('<span class="tag">Moisturizer, wait, then two fingers</span>The 1–2 minute wait prevents balling up.',
     '<span class="tag">Two fingers, then reapply</span>SPF is tested at 2 mg/cm². Two fingers (crease to tips) is about 1 tsp — 1.25 ml, so a 50 ml tube lasts 40 days.'),
    ('<p class="fact">SPF50+ PA++++, birch sap, two hyaluronic forms.</p>',
     '<p class="fact">$16.24 / 50 ml set, 35% off $24.99 · 4.4★ from 22 reviews (Olive Young US, 8 Dec 2026). SPF is tested at 2 mg/cm²; real-world application is usually a quarter of that.</p>'),
]
for a, b in reps:
    assert a in t, "missing: " + a[:60]
    t = t.replace(a, b, 1)
write(PRD, t)
print("product page patched")

# ---------- oy-us-links.json ----------
LNK = os.path.join(ROOT, "tools/oy-us-links.json")
d = json.loads(read(LNK))
rec = d["products"]["round-lab-birch-juice-sunscreen"]
rec["name"] = "ROUND LAB Birch Juice Moisturizing UVLOCK Set 1.69 fl. oz.(50ml) (+ Cleanser 0.67 fl. oz.(20ml) + OUWR Scrunchie Set)"
rec["price"] = 16.24
rec["note"] = "Sale 35% off list $24.99 (checked 2026-12-08). Set = 50 ml sunscreen + 20 ml cleanser + scrunchie."
d["_checked"] = "2026-12-08"
write(LNK, json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print("oy-us-links.json patched")
