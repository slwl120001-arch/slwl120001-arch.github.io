import re, json
p = 'index.html'
s = open(p, encoding='utf-8').read()
m = re.search(r"window\.SPL_PRODUCTS=(\[.*?\]);window\.SPL_CONFIG=(\{.*?\});</script>", s, flags=re.S)
products = json.loads(m.group(1)); cfg = json.loads(m.group(2))
for x in products:
    if x["id"] == "round-lab-birch-juice-sunscreen":
        x["sub"] = "50 ml set (+ 20 ml cleanser) · SPF 45 broad spectrum (US pack)"
        for a in x["actives"]:
            if a["k"] == "UV filters":
                a["v"] = "avobenzone 2.7%, homosalate 13.5%, octisalate 4.5% (US OTC)"
        x["fact"] = ("$16.24 / 50 ml set, 35% off $24.99 · 4.4★ from 22 reviews (Olive Young US, 8 Dec 2026). "
                     "US pack: SPF 45 broad spectrum (the Korean SKU is labelled SPF50+ PA++++). "
                     "SPF is tested at 2 mg/cm²; real-world application is usually a quarter of that.")
block = ("window.SPL_PRODUCTS=" + json.dumps(products, ensure_ascii=False, separators=(",", ":"))
         + ";window.SPL_CONFIG=" + json.dumps(cfg, ensure_ascii=False, separators=(",", ":")) + ";></script>")
s = s[:m.start()] + block + s[m.end():]
open(p, 'w', encoding='utf-8').write(s)
print("index ok")

q = 'product/round-lab-birch-juice-sunscreen.html'
t = open(q, encoding='utf-8').read()
reps = [
    ('<div class="pp__sub">50 ml set (+ 20 ml cleanser) · SPF50+ PA++++ · Hydrating sunscreen</div>',
     '<div class="pp__sub">50 ml set (+ 20 ml cleanser) · SPF 45 broad spectrum (US pack) · Hydrating sunscreen</div>'),
    ('<tr><th>UV filters</th><td>avobenzone, homosalate, octisalate</td></tr>',
     '<tr><th>UV filters</th><td>avobenzone 2.7%, homosalate 13.5%, octisalate 4.5% (US OTC)</td></tr>'),
    ('"description": "Hydrating sunscreen — Moisturizer, wait, then two fingers. SPF50+ PA++++, birch sap, two hyaluronic forms."',
     '"description": "Hydrating sunscreen — two fingers, then reapply. US pack SPF 45 broad spectrum, birch sap, two hyaluronic forms."'),
    ('<meta name="description" content="Hydrating sunscreen. Moisturizer, wait, then two fingers. The common mistake, who should skip it, real application video, and where to buy. SPF50+ PA++++, birch sap, two hyaluronic forms.">',
     '<meta name="description" content="Hydrating sunscreen. Two fingers for face and neck, then reapply every 2 hours. The common mistake, who should skip it, real application video, and where to buy. US pack SPF 45 broad spectrum, birch sap, two hyaluronic forms.">'),
    ('<p class="fact">$16.24 / 50 ml set, 35% off $24.99 · 4.4★ from 22 reviews (Olive Young US, 8 Dec 2026). SPF is tested at 2 mg/cm²; real-world application is usually a quarter of that.</p>',
     '<p class="fact">$16.24 / 50 ml set, 35% off $24.99 · 4.4★ from 22 reviews (Olive Young US, 8 Dec 2026). US pack: SPF 45 broad spectrum — the Korean SKU is labelled SPF50+ PA++++. SPF is tested at 2 mg/cm²; real-world application is usually a quarter of that.</p>'),
]
for a, b in reps:
    if a in t:
        t = t.replace(a, b, 1)
    else:
        print("MISS:", a[:70])
open(q, 'w', encoding='utf-8').write(t)
print("product ok")
