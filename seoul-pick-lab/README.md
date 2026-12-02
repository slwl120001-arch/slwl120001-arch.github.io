# Seoul Pick Lab

A K-beauty routine finder for US/English readers, built in the "Clinical Archive" tone:
skin type × concern × budget → a 3-step routine in seconds, with the Korean application
method, the common American mistake, who should skip, and an application video.

Live: https://slwl120001-arch.github.io/seoul-pick-lab/

## What is in it

| Piece | Detail |
|---|---|
| Finder | 3 chip rows (skin type · concern · budget) → 3-step routine (PREP → TREAT → SEAL) + all matches. No page reload, no fetch: product data is inlined. |
| 14 product records | `product/{slug}.html` with Product + FAQPage + BreadcrumbList JSON-LD, texture, actives, Seoul method, mistake/Seoul comparison, honest skip verdict, YouTube embed, two buy buttons. |
| Ingredient checker | Pick any two products/actives → Barrier warning and/or Seoul glow synergy, with a "use it like this" schedule. Two taps, ~150 ms. |
| Bundle builder | Free-ship set bar: running total against the US$60 Olive Young Global free-shipping threshold, saved in localStorage. |
| Affiliate switch | `tools/products.py` → `CONFIG["affiliateTags"]` (`amazon_us`, `olive_young_global`, `yesstyle`). Empty = plain links. |

## Build

```bash
python3 tools/build.py       # index, 14 product pages, OG images, sitemap, robots
python3 tools/validate.py    # 569 structural/data checks
LD_LIBRARY_PATH=/workspace/.browserlibs/usr/lib/x86_64-linux-gnu \
FONTCONFIG_FILE=/workspace/.fonts/fonts.conf python3 tools/verify.py   # 390x844 + 1440x900 browser pass
```

Add `--live` to `verify.py` to run the same pass against the deployed URL.

## Data rules

- Actives/percentages come from brand product pages and official storefront listings (read 2026-12-03).
- Prices are **estimates** in USD; the UI says so and the retailer's live price applies.
- Product images are brand-owned packshots used for identification; each record names the source.
- Checker rules follow standard dermatology guidance on these actives (conflicts: acid×retinol,
  acid×vitamin C, retinol×vitamin C, BPO with retinol/vitamin C, patch over actives; synergies:
  acid→HA/panthenol/centella, retinoid→ceramides/HA, vitamin C→SPF, HA→occlusive).
