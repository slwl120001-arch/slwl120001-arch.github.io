# Seoul Pick Lab

A K-beauty routine finder for US/English readers, built in the "Clinical Archive" tone:
skin type × concern × budget → a 3-step routine in seconds, with the Korean application
method, the common American mistake, who should skip, and an application video.

Live: https://slwl120001-arch.github.io/seoul-pick-lab/

## What is in it

| Piece | Detail |
|---|---|
| Quick jump | Sticky `[ 01 Routine Finder ]` / `[ 02 Ingredient Check ]` tabs, on the first screen at 390 px; the current tab follows the scroll. |
| Today's lab pick | One-line spotlight above the finder, with the record's price at the right edge. `CONFIG["featuredId"]` in `tools/products.py` is the only knob; clicking opens the record. Empty the field and it rotates through the shelf by day of year. |
| 1-tap presets | `🔥 Viral Glass Skin`, `🫧 Pore Reset`, `🛡️ Barrier SOS`: one tap sets skin × concern × budget and shows a curated 3-step routine. They never add to the free-ship set. |
| Finder | 3 chip rows (skin type · concern · budget) → 3-step routine (PREP → TREAT → SEAL) + all matches. No page reload, no fetch: product data is inlined. |
| 14 product records | `product/{slug}.html` with Product + FAQPage + BreadcrumbList JSON-LD, texture, actives, Seoul method, mistake/Seoul comparison, honest skip verdict, YouTube embed, two buy buttons. |
| Instant actions | Every routine card and grid card carries `Details` (opens the record), `Buy ↗` (Amazon search, new tab) and a `+` free-ship toggle — no modal needed. |
| Sticky buy bar | The record sheet keeps `Check on Amazon US` / `Shop Olive Young Global` pinned to the bottom while the body scrolls. |
| Ingredient checker | Pick any two products/actives → Barrier warning and/or Seoul glow synergy, with a "use it like this" schedule. Two taps, ~150 ms. Free, and reachable from the header tab or the teaser above the grid. |
| Bundle builder | Free-ship set bar: running total against the US$60 Olive Young Global free-shipping threshold, saved in localStorage. |
| Affiliate disclosure | A `Disclosure:` bar is the first element in `<body>` on every page (index, 19 records, 404, privacy): 15 px text (equal to body), lime on deep green, fully on the first screen without scrolling — the four Rakuten Network Policies tests. `privacy.html` covers affiliate cookies, GA4, local storage, YouTube embeds and opt-out routes; it is linked from the bar, the top nav and every footer, and listed in `sitemap.xml`. |
| Affiliate switch | Amazon tag is unset (plain links). Olive Young links go to **us.oliveyoung.com** product pages via `tools/oy-us-links.json`; OY US affiliate runs through Rakuten Advertising. See `VERIFY_ANALYTICS.md`. |
| Analytics | GA4 `G-QFG7D10EYK` (stream "Seoul Pick Lab") on every page + `select_item` / `outbound_click` on every buy link (`assets/js/spl-track.js`). Re-run `python3 tools/analytics_pipeline.py` after adding pages. |

## Build

```bash
python3 tools/build.py       # index, 14 product pages, OG images, sitemap, robots
python3 tools/validate.py    # 811 structural/data/copy checks
LD_LIBRARY_PATH=/workspace/.browserlibs/usr/lib/x86_64-linux-gnu \
FONTCONFIG_FILE=/workspace/.fonts/fonts.conf python3 tools/verify.py   # 390x844 + 1440x900 browser pass
```

Add `--live` to `verify.py` to run the same pass against the deployed URL.

## Data rules

- Copy rule (UX v2): every product fact is one line, at most 14 words — texture, each how-to step,
  common mistake, Seoul method, who should skip. No paragraphs; the reader scans and buys.
  `validate.py` enforces the word cap and `verify.py` checks each fact renders on one line at 390 px.
- Actives/percentages come from brand product pages and official storefront listings (read 2026-12-03).
- Prices are **estimates** in USD; the UI says so and the retailer's live price applies. A product may set
  `unit` (e.g. `"70 pads"`) to show a per-unit price on its record page, so the site matches a figure quoted
  in the shorts.
- Product images are brand-owned packshots used for identification; each record names the source.
- Checker rules follow standard dermatology guidance on these actives (conflicts: acid×retinol,
  acid×vitamin C, retinol×vitamin C, BPO with retinol/vitamin C, patch over actives; synergies:
  acid→HA/panthenol/centella, retinoid→ceramides/HA, vitamin C→SPF, HA→occlusive).
