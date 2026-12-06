/* Seoul Pick Lab — GA4 outbound buy tracking.
 * Every buy link carries data-buy="amazon|olive_young" plus the product it
 * belongs to. A click fires two GA4 events before the new tab opens:
 *   select_item     — item_id / item_name / item_brand / price / currency /
 *                     item_category(=retailer) / item_list_name(=page type)
 *   outbound_click  — retailer / item_id / item_name / link_url / link_domain /
 *                     page_type
 * No affiliate tag is configured, so nothing here changes the destination.
 */
(function () {
  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : undefined;
  }

  function host(url) {
    try { return new URL(url, location.href).hostname; } catch (e) { return ""; }
  }

  function send(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
  }

  function pageType(a) {
    return a.getAttribute("data-page-type") ||
      (/(^|\/)product\//.test(location.pathname) ? "record" : "home");
  }

  function track(a) {
    var d = a.getAttribute("data-buy");
    if (!d) return;
    var retailer = d === "amazon" ? "Amazon US" : "Olive Young US";
    var p = {
      retailer: retailer,
      item_id: a.getAttribute("data-item") || "",
      item_name: a.getAttribute("data-item-name") || "",
      item_brand: a.getAttribute("data-brand") || "",
      price: num(a.getAttribute("data-price")),
      currency: "USD",
      page_type: pageType(a),
      link_url: a.href,
      link_domain: host(a.href)
    };
    send("select_item", {
      item_list_id: "spl_" + p.page_type,
      item_list_name: p.page_type,
      items: [{
        item_id: p.item_id,
        item_name: p.item_name,
        item_brand: p.item_brand,
        price: p.price,
        currency: p.currency,
        item_category: retailer
      }]
    });
    send("outbound_click", p);
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-buy]") : null;
    if (a) track(a);
  }, true);
})();
