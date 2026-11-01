/* Browser HLS adapter. Keeps native HLS on Safari/webOS and uses hls.js elsewhere. */
(function () {
  "use strict";
  if (!window.HTMLMediaElement) return;
  var proto = window.HTMLMediaElement.prototype;
  var originalLoad = proto.load;
  var originalPlay = proto.play;
  proto.load = function () {
    var el = this;
    if (el.tagName !== "VIDEO" || !window.Hls || !window.Hls.isSupported()) return originalLoad.apply(el, arguments);
    var source = el.getAttribute("src") || "";
    if (!source) {
      var child = el.querySelector("source");
      source = child ? child.src || child.getAttribute("src") || "" : "";
    }
    if (!/\.m3u8(?:$|[?#])/i.test(source) || el.canPlayType("application/vnd.apple.mpegurl")) {
      if (el.__osmtvHls) { try { el.__osmtvHls.destroy(); } catch (e) {} el.__osmtvHls = null; }
      el.__osmtvHlsLoading = false;
      el.__osmtvHlsReady = false;
      return originalLoad.apply(el, arguments);
    }
    if (el.__osmtvHls) { try { el.__osmtvHls.destroy(); } catch (e) {} }
    var hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
    el.__osmtvHls = hls;
    el.__osmtvHlsLoading = true;
    el.__osmtvHlsReady = false;
    el.__osmtvHlsPlayPending = false;
    hls.on(window.Hls.Events.MEDIA_ATTACHED, function () { hls.loadSource(source); });
    hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
      el.__osmtvHlsLoading = false;
      el.__osmtvHlsReady = true;
      if (el.__osmtvHlsPlayPending) {
        el.__osmtvHlsPlayPending = false;
        var p = originalPlay.call(el);
        if (p && p.catch) p.catch(function () {});
      }
    });
    hls.on(window.Hls.Events.ERROR, function (event, data) {
      if (data && data.fatal) {
        el.__osmtvHlsLoading = false;
        try { hls.destroy(); } catch (e) {}
        el.__osmtvHls = null;
        el.dispatchEvent(new Event("error"));
      }
    });
    hls.attachMedia(el);
  };
  proto.play = function () {
    if (this.__osmtvHlsLoading && !this.__osmtvHlsReady) {
      this.__osmtvHlsPlayPending = true;
      return Promise.resolve();
    }
    return originalPlay.apply(this, arguments);
  };
  window.addEventListener("pagehide", function () {
    var videos = document.querySelectorAll("video");
    for (var i = 0; i < videos.length; i++) {
      if (videos[i].__osmtvHls) {
        try { videos[i].__osmtvHls.destroy(); } catch (e) {}
        videos[i].__osmtvHls = null;
      }
    }
  });
})();
