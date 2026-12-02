# Verification — Seoul Pick Lab (2026-12-03)

**Live:** https://slwl120001-arch.github.io/seoul-pick-lab/ (HTTP 200)

## Static build

```
$ python3 tools/validate.py
combinations: 60, with exact matches: 55
cheapest 3-step set: $36.99
checks: 569 · errors: 0
```

569 checks: local asset/link existence, alt text, canonical, description length, JSON-LD parse, per-product
data (3 how-to steps, mistake/method/skip copy, 11-char video id, hero + OG image, price range), affiliate
config, and all 60 filter combinations (only `Lip & Overnight × Under $15` has no exact match — no lip product
that cheap — and the UI says so with the nearest picks instead of failing).

## Browser pass — `tools/verify.py` (0 failures, local) and `--live` (0 failures, production)

Mobile **390×844**, desktop **1440×900**:

- console errors 0 · failed requests 0 · broken images 0 · horizontal overflow 0
- routine: 3 steps render; first step card top = 456 px in an 844 px viewport (routine visible without scrolling)
- filters: 5 skin types × 4 concerns × 3 budgets, pressed state, counts, fallback note
- modal: What's in it / How to use — Seoul method / Common mistake vs Seoul method / Who should skip /
  See the texture / buy buttons (Amazon + Olive Young search, `target=_blank`, `rel="noopener nofollow"`)
- YouTube: `youtube-nocookie.com/embed/<id>` iframe created on click and visible; 14/14 ids return oEmbed 200
- ingredient checker: acid + retinol → ⚠ Barrier warning ("alternate nights"); acid + HA serum → ✓ Seoul glow
  synergy; vitamin C + SPF → ✓ synergy; niacinamide + vitamin C → "not a conflict" note. Two taps settle in
  **137–180 ms**.
- bundle bar: opens, sums, "$14 to free ship · 3 items", "Free shipping unlocked" at $65, persists after reload
- deep link `#p=<slug>` opens the record; `#check=<slug>` preselects the checker
- all 14 product pages: console clean, hero image loaded, no overflow, JSON-LD Product+FAQPage+Breadcrumb,
  video embeds, related-pick links live

## Live link checks

- `https://global.oliveyoung.com/` → "Free shipping on orders over USD 60" (the bundle threshold)
- Amazon search for the medicube pad loads 122 results, first hit "Zero Pore Pad 2.0 … 4.5% AHA Lactic Acid,
  0.45% BHA Salicylic Acid", $18.90 (our card shows the official-store estimate of $24)

## Screenshots (`/workspace/browser/`)

| File | What |
|---|---|
| `spl_390_1_first_screen.png` | 390×844 first screen: hero + 3 filter rows + 3-step routine |
| `spl_390_2_routine_grid.png` | routine + tool teaser + match grid |
| `spl_390_3_checker_empty.png` / `spl_390_4_checker_warning.png` | checker before picks / retinol × pad verdict |
| `spl_390_5_bundle.png` | free-ship bar at $65 |
| `spl_390_6_modal.png`, `spl_390_7_modal_video.png` | product record sheet, texture video block |
| `final_desktop_full.png` | full desktop page |

## Not confirmed from here

- Actual playback inside the YouTube iframe: YouTube served "Sign in to confirm you're not a bot" to this
  datacenter IP on every embed. Video IDs are public (oEmbed 200) and the player loads; a fallback
  "Watch on YouTube ↗" link sits beside every embed.
