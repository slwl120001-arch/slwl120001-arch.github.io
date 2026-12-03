# Verification — Seoul Pick Lab (2026-12-03, UX v2)

**Live:** https://slwl120001-arch.github.io/seoul-pick-lab/

## What this build adds (UX v2)

1. **Plural fix** — the routine header counts `1 match` / `N matches` (was `9 matchs`); a closest-pick
   fallback reads `1 closest pick` / `N closest picks`.
2. **Sticky quick jump** — `[ 01 Routine Finder ]` / `[ 02 Ingredient Check ]` tabs sit in the header and
   are on the first screen at 390×844 (header bottom = 76 px). One tap lands the checker at 134 px with
   the tab marked current; the tab flips back to Finder at the top of the page.
3. **1-tap presets** — `🔥 Viral Glass Skin`, `🫧 Pore Reset`, `🛡️ Barrier SOS` set skin × concern × budget
   and show a curated 3-step routine (one pick per step, defined in `CONFIG["presets"][i]["top"]`).
   A preset never adds anything to the $60 bundle.
4. **Card-level actions** — routine cards and grid cards carry `Details` (record), `Buy ↗` (Amazon US search,
   new tab) and a `+` free-ship toggle; the card image also opens the record. No modal needed to add or buy.
5. **Sticky buy bar** — inside the record sheet, `Check on Amazon US` / `Shop Olive Young Global` stay pinned
   to the bottom (top = 787, bottom = 844 in an 844 px viewport) before and during scrolling.
6. **Today's lab pick** (added by the second instruction) — `TODAY'S LAB PICK · 2026-12-03`, the product name,
   and the record's price at the right edge above `Open ↗`; one tap opens the record. `CONFIG["featuredId"]` in
   `tools/products.py` is the only knob; blank it and the bar rotates through the shelf by day of year. The
   date label follows `priceChecked` (the date the prices were read).
7. **One-line facts** (third instruction) — every product fact is ≤ 14 words and renders on a single line at
   390 px: texture, each of the three how-to steps, common mistake, Seoul method, who should skip. `feel`
   is no longer shown in the record (it duplicated the texture line). The record's meta copy (YouTube credit,
   price note) is shortened to one or two short lines.

## Static build

```
$ python3 tools/build.py
built: 14 products
$ python3 tools/validate.py
combinations: 60, with exact matches: 55
cheapest 3-step set: $36.99
checks: 811 · errors: 0
```

811 checks: asset/link existence, alt text, canonical, description length, JSON-LD parse, per-product data
(3 how-to steps, 11-char video id, hero + OG image, price range), **copy rule** (one line, 3–14 words for
texture/feel/mistake/Seoul method/skip/fact and every how-to step), **featured** id resolves to a product,
**presets** (3 of them, valid tags, rendered once, curated top covers steps 1-2-3 inside skin + budget with at
least one pick on the concern), quick-jump and sticky-bar markup, affiliate config, and all 60 filter
combinations (only `Lip & Overnight × Under $15` has no exact match — the UI says so).

## Browser pass — `tools/verify.py` (0 failures, local) and `--live` (0 failures, production)

Mobile **390×844**, desktop **1440×900**:

- console errors 0 · failed requests 0 · broken images 0 · horizontal overflow 0
- count: `9 matches · Under $25` on load, `1 match` for Lip × Under $25 (no `matchs` anywhere)
- routine: 3 steps render; first step top = **583 px** in an 844 px viewport
- jump tabs: header bottom 76 px; tap `02` → checker top 134 px, tab `aria-current="true"`
- presets: chip state, count, 3 steps, `#bundle data-open="0"` (never auto-added); Pore Reset → 3 matches,
  Barrier SOS → 9 matches; editing a chip clears the preset state
- record: `Details` from a grid card opens/closes the record; card image opens it; card `Buy` href is
  `https://www.amazon.com/s?k=…` with `target=_blank rel="noopener nofollow"`
- record copy: no fact block wraps at 390 px (text-node line count check, all 14 products)
- sticky bar: labels `CHECK ON AMAZON US` / `SHOP OLIVE YOUNG GLOBAL`, pinned at top and mid-scroll
- YouTube: `youtube-nocookie.com/embed/<id>` iframe created on click, visible
- ingredient checker: acid + retinol → ⚠ Barrier warning; acid + HA → ✓ synergy; vitamin C + SPF → ✓;
  niacinamide + vitamin C → "not a conflict"
- bundle bar: opens, sums, persists after reload, clears
- deep link `#p=<slug>` opens the record; `#check=<slug>` preselects the checker
- all 14 product pages: console clean, hero image loaded, no overflow, JSON-LD Product+FAQPage+Breadcrumb,
  video embeds

## Screenshots (`/workspace/browser/`)

| File | What |
|---|---|
| `v2_after_top.png` | 390×844 first screen: tabs, today's pick, presets, filters, routine |
| `spl_mobile_preset.png` | Pore Reset pressed, curated routine |
| `spl_mobile_jump_checker.png` | after tapping `02 Ingredient Check` |
| `spl_mobile_modal_top.png` / `spl_mobile_modal_scrolled.png` | record with the pinned buy bar, top / mid-scroll |
| `spl_mobile_fallback.png`, `spl_checker_warn.png`, `spl_checker_synergy.png`, `spl_mobile_bundle.png` | fallback, checker verdicts, bundle bar |
| `spl_desktop_top.png`, `spl_desktop_full.png`, `spl_desktop_modal.png` | desktop |
| `spl_product_medicube.png` | product page with the compressed copy |

## Live checks (2026-12-03, after Pages rebuild, commit 1123288)

- `verify.py --live` → **0 failures**: tabs bottom 76 px, first routine top 583 px, singular `1 match`,
  preset → 3 matches / 3 steps, one-line facts `[]`, buy bar top 787 / bottom 844
- page errors 0; count on load `9 matches · Under $25`; Pore Reset → `3 matches`
- live mobile screenshots: `live_390_1_first_screen.png`, `live_390_2_conflict_check.png`,
  `live_390_3_preset_pores.png`, `live_390_4_cards.png`, `live_390_5_modal_top.png`,
  `live_390_6_modal_mid.png`

## V3.2 alignment — price + CTA (2026-12-03)

Ran for the 1호 shorts V3.2 upload (Amazon US $18.90, 70 pads, $0.27/pad).

| Change | Where | Verified |
|---|---|---|
| medicube price `$24` → `$18.90` | `tools/products.py` `price=18.9` → index card, featured bar, record sheet, product page, JSON-LD `"price": "18.90"` | no `$24` left in the record or the medicube page |
| `70 pads · $0.27 per pad` line | new optional `unit` field → `product/medicube-zero-pore-pad-2-0.html` (`.pp__unit`) | rendered at 390 px, no overflow |
| Featured bar re-layout | `$18.90` moved to the right column above `Open ↗` (it wrapped to a second line in the meta run) | single-line meta at 360 / 390 / 1440 px, overflow 0 |
| Tab label `Conflict Check` → `Ingredient Check` | header quick jump (all pages) | `jump tab labels: ['01Routine Finder', '02Ingredient Check']` |
| `FREE INGREDIENT CHECKER` wording | teaser above the grid + checker eyebrow | teaser on one line at 360 px; CTAs match the shorts' end card |
| New checks | `verify.py`: featured price `== $18.90`, record sheet `$18.90` / no `$24`, medicube page `$18.90` + `$0.27` + `70 pads` | included in the 0-failure pass |

```
$ python3 tools/build.py           → built: 14 products
$ python3 tools/validate.py        → checks: 811 · errors: 0
$ tools/verify.py                  → RESULT: 0 failures (390×844 + 1440×900)
```

Commits `fd6e9b2` (content) + `dec9200` (record-page price note on its own line, shorter date label) in the Pages
repo, both local only. **Live push blocked at the time of writing:** the platform's forward
proxy returned `502` for `api.github.com` and for every `*.git/info/refs` request (`github.com` HTML pages
still 200), so `git push` / `git ls-remote` failed; `GH_TOKEN` also fails `gh auth status` (401). Once GitHub
is reachable again: `git push origin main`, then `tools/verify.py --live`.

## Not confirmed from here

- Actual playback inside the YouTube iframe: YouTube serves "Sign in to confirm you're not a bot" to this
  datacenter IP. Video IDs are public (oEmbed 200) and the player loads; a "Watch on YouTube ↗" link sits
  beside every embed.
