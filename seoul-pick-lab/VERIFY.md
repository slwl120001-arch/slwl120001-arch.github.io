# Verification — Seoul Pick Lab (2026-12-03)

## Build & static checks

```
$ python3 tools/validate.py
combinations: 60, with exact matches: 55
cheapest 3-step set: $36.99
checks: 569 · errors: 0
```

- 569 checks: local asset/link existence, image alt, canonical, title/description length, JSON-LD parse,
  per-product data (3 how-to steps, mistake/method/skip copy length, 11-char video id, image + OG file,
  price range), affiliate config, and every filter combination (only `Lip & Overnight × Under $15` has no
  exact match — no lip product that cheap — and the UI states that instead of failing).

## Browser pass (390×844 mobile, 1440×900 desktop)

`tools/verify.py` → **0 failures**:

- console errors 0, failed requests 0, broken images 0, horizontal overflow 0
- 3 routine steps render; first card top = 456 px of an 844 px viewport (routine visible without scrolling)
- filters: All/Oily/Dry/Sensitive/Acne-Prone × 4 concerns × 3 budgets; pressed state, counts, fallback note
- modal: What's in it / How to use — Seoul method / Common mistake vs Seoul method / Who should skip /
  See the texture / buy buttons (Amazon + Olive Young search, `_blank` + `noopener`)
- YouTube embed created on click (`youtube-nocookie.com/embed/<id>`), visible
- ingredient checker: acid + retinol → ⚠ Barrier warning (alternate nights); acid + HA serum → ✓ Seoul glow
  synergy; vitamin C + SPF → ✓ synergy + niacinamide "not a conflict" note; two taps settle in ~150–180 ms
- bundle bar: opens, sums, "$44 to free shipping", persists after reload
- deep link `#p=<slug>` opens the record
- all 14 product pages: console clean, hero image loaded, no overflow, JSON-LD Product+FAQPage, video embeds

Screens: `spl_mobile_top.png`, `spl_checker_warn.png`, `spl_checker_synergy.png`, `spl_mobile_modal_top.png`,
`spl_mobile_video.png`, `spl_mobile_bundle.png`, `spl_desktop_top.png`, `spl_desktop_modal.png`,
`spl_product_medicube.png` (in `/workspace/browser/`).

## Live

See the final report for the deployed URL, HTTP status and live-browser screenshots.
