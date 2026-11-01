/* The browser edition lists only entries with a direct playable media URL. */
(function () {
  var catalog = window.XUPERTV_CATALOG;
  if (catalog && Array.isArray(catalog.items)) {
    catalog.items = catalog.items.filter(function (item) {
      return item && typeof item.streamUrl === "string" && /^https?:\/\//i.test(item.streamUrl);
    });
  }
})();
