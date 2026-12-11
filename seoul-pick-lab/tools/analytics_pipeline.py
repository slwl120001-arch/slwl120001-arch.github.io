#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Seoul Pick Lab — GA4 + outbound buy tracking + Olive Young US link pipeline.

Idempotent: run it after any web sync that adds pages, it only fills what is
missing or out of date.

    python3 tools/analytics_pipeline.py            # rewrite pages
    python3 tools/analytics_pipeline.py --check    # verify only, exit 1 on drift

1. GA4 (gtag.js, G-QFG7D10EYK — stream "Seoul Pick Lab") goes into every page head.
2. assets/js/spl-track.js is loaded before </body> (fires select_item +
   outbound_click on every buy click).
3. Olive Young links point at us.oliveyoung.com product pages from
   tools/oy-us-links.json, or at that store's search when the product is not
   sold there; both retailer links carry the data-* attributes the tracker reads.
4. The free-ship bar follows the OY US threshold in the same JSON ($35).
"""
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GA_ID = "G-QFG7D10EYK"
TRACK_VER = "202612062300"

HEAD_BLOCK = """<!-- ga4:start -->
<script async src="https://www.googletagmanager.com/gtag/js?id=%s"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '%s');
</script>
<!-- ga4:end -->
""" % (GA_ID, GA_ID)

DRIFT = []


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, s):
    with open(path, "w", encoding="utf-8") as f:
        f.write(s)


def load_links():
    return json.loads(read(os.path.join(ROOT, "tools/oy-us-links.json")))


def page_files():
    # 404.html has no <head> and carries no analytics on purpose.
    pages = [os.path.join(ROOT, "index.html"), os.path.join(ROOT, "about.html")]
    for sub in ("product", "guides"):
        d = os.path.join(ROOT, sub)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if name.endswith(".html"):
                pages.append(os.path.join(d, name))
    return [p for p in pages if os.path.exists(p)]


def inject_head(path, s):
    """GA4 block right after <head>."""
    if "<!-- ga4:start -->" in s:
        return s
    if "<head>" not in s:
        DRIFT.append("%s: no <head>" % os.path.basename(path))
        return s
    return s.replace("<head>", "<head>\n" + HEAD_BLOCK, 1)


def inject_tracker(path, s):
    """spl-track.js before </body>, path relative to the page."""
    rel = os.path.relpath(os.path.join(ROOT, "assets/js/spl-track.js"), os.path.dirname(path))
    tag = '<script src="%s?v=%s" defer></script>' % (rel, TRACK_VER)
    if "spl-track.js" in s:
        s = re.sub(r'<script src="[^"]*spl-track\.js[^"]*"[^>]*></script>', tag, s)
        return s
    if "</body>" not in s:
        DRIFT.append("%s: no </body>" % os.path.basename(path))
        return s
    return s.replace("</body>", tag + "\n</body>", 1)


def oy_target(slug, links):
    rec = links["products"].get(slug)
    if not rec:
        return None
    if rec.get("id"):
        return "https://us.oliveyoung.com/products/%s" % rec["id"], "product"
    q = rec.get("search") or slug.replace("-", " ")
    return "https://us.oliveyoung.com/search?q=" + q.replace(" ", "+"), "search"


def set_attrs(tag_html, updates):
    """Replace/append attributes inside a single <a ...> opening tag."""
    m = re.match(r"^<a(\s[^>]*)>", tag_html)
    if not m:
        return tag_html
    attrs_txt = m.group(1)
    order = re.findall(r'([\w:-]+)="([^"]*)"', attrs_txt)
    seen = set()
    out = []
    for k, v in order:
        if k in updates:
            out.append((k, updates[k]))
            seen.add(k)
        else:
            out.append((k, v))
    for k, v in updates.items():
        if k not in seen:
            out.append((k, v))
    rebuilt = "".join(' %s="%s"' % (k, v) for k, v in out)
    return "<a" + rebuilt + ">" + tag_html[m.end():]


def buy_label(retailer, kind):
    if retailer == "oy":
        return ("Search Olive Young US <small>search</small>"
                if kind == "search" else "Shop Olive Young US <small>product</small>")
    return "Check on Amazon US <small>search</small>"


def rewrite_buy_anchors(path, s, product, oy):
    """Product record pages: static buy anchors."""
    if not product or not oy:
        return s
    url, kind = oy
    slug = product["id"]
    common = {
        "data-item": html.escape(slug, quote=True),
        "data-item-name": html.escape("%s %s" % (product["brand"], product["name"]), quote=True),
        "data-brand": html.escape(product["brand"], quote=True),
        "data-price": ("%g" % float(product["price"])),
        "data-page-type": "record",
    }

    def sub(m):
        frag = m.group(0)
        if "amazon.com" in frag and "data-buy" not in frag:
            return set_attrs(frag, dict(common, **{"data-buy": "amazon"}))
        if "oliveyoung.com" in frag:
            new = set_attrs(frag, dict(common, **{"data-buy": "olive_young", "href": url}))
            new = re.sub(r"(<a [^>]*>)(?:(?!</a>|<a ).)*(</a>)", lambda mm: mm.group(1) + buy_label("oy", kind) + mm.group(2), new, flags=re.S)
            return new
        return frag

    # one anchor only: never let the match run past the next </a> or into another <a
    pat = r'<a [^>]*?href="[^"]*(?:amazon\.com|oliveyoung\.com)[^"]*"[^>]*?>(?:(?!</a>|<a ).)*</a>'
    return re.sub(pat, sub, s, flags=re.S)


def update_index(s, products, links):
    """Product JSON: OY link per product; SPL_CONFIG: OY US free-ship threshold."""
    m = re.search(r"window\.SPL_PRODUCTS=(\[.*?\]);window\.SPL_CONFIG=(\{.*?\});</script>", s, flags=re.S)
    if not m:
        DRIFT.append("index.html: SPL_PRODUCTS/SPL_CONFIG block not found")
        return s
    data = json.loads(m.group(1))
    cfg = json.loads(m.group(2))
    for p in data:
        tgt = oy_target(p["id"], links)
        if tgt:
            p["oy"] = tgt[0]
    cfg.setdefault("bundle", {})
    cfg["bundle"]["threshold"] = links["store"]["freeShippingThreshold"]
    cfg["bundle"]["store"] = "Olive Young US"
    cfg["bundle"]["shipping"] = "Free shipping over US$%d" % links["store"]["freeShippingThreshold"]
    block = (
        "window.SPL_PRODUCTS=" + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        + ";window.SPL_CONFIG=" + json.dumps(cfg, ensure_ascii=False, separators=(",", ":"))
        + ";</script>"
    )
    s = s[:m.start()] + block + s[m.end():]

    # static buy bar defaults + copy
    s = s.replace(
        '<a id="mBarOy" class="alt" href="https://global.oliveyoung.com/" target="_blank" rel="noopener nofollow">Shop Olive Young Global</a>',
        '<a id="mBarOy" class="alt" href="https://us.oliveyoung.com/" target="_blank" rel="noopener nofollow">Shop Olive Young US</a>')
    s = s.replace("Olive Young Global ships free over US$60.", "Olive Young US ships free over US$35.")
    s = s.replace("$60 Free-Ship Set", "$%d Free-Ship Set" % links["store"]["freeShippingThreshold"])
    s = re.sub(r"app\.js\?v=\d+", "app.js?v=" + TRACK_VER, s)
    s = re.sub(r"checker\.js\?v=\d+", "checker.js?v=" + TRACK_VER, s)
    return s


def check_page(path, s):
    name = os.path.relpath(path, ROOT)
    if "<!-- ga4:start -->" not in s:
        DRIFT.append("%s: GA4 block missing" % name)
    elif GA_ID not in s:
        DRIFT.append("%s: GA4 id missing" % name)
    if "spl-track.js" not in s:
        DRIFT.append("%s: tracker script missing" % name)


def main():
    apply = "--check" not in sys.argv
    links = load_links()
    index_path = os.path.join(ROOT, "index.html")
    s = read(index_path)
    products = {}
    m = re.search(r"window\.SPL_PRODUCTS=(\[.*?\]);window\.SPL_CONFIG=", s, flags=re.S)
    if m:
        for p in json.loads(m.group(1)):
            products[p["id"]] = p

    for path in page_files():
        original = read(path)
        page = inject_head(path, original)
        page = inject_tracker(path, page)
        rel = os.path.relpath(path, ROOT)
        if rel == "index.html":
            page = update_index(page, products, links)
        elif rel.startswith("product" + os.sep):
            slug = os.path.splitext(os.path.basename(path))[0]
            page = rewrite_buy_anchors(path, page, products.get(slug), oy_target(slug, links))
        if apply:
            write(path, page)
            check_page(path, page)
        else:
            # --check reports what is on disk, not what would be written
            check_page(path, original)

    if DRIFT:
        print("DRIFT (%d):" % len(DRIFT))
        for d in DRIFT:
            print("  -", d)
        return 1
    print("OK — %d pages wired to GA4 %s" % (len(page_files()), GA_ID))
    return 0


if __name__ == "__main__":
    sys.exit(main())
