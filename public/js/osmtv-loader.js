/* OsmTV script loader for legacy Samsung Tizen Chromium 56. No remote update mechanism. */
(function () {
  'use strict';
  var scripts = window.__OSMTV_SCRIPTS || [];
  var index = 0;
  function progress() {
    var fill = document.querySelector('#osmtv-splash .xs-fill');
    if (fill) fill.style.width = (4 + Math.round((index / Math.max(1, scripts.length)) * 26)) + '%';
  }
  function next() {
    if (index >= scripts.length) {
      var status = document.querySelector('#osmtv-splash .xs-status');
      if (status) status.textContent = 'Iniciando OsmTV…';
      progress();
      return;
    }
    var src = scripts[index++];
    var script = document.createElement('script');
    script.src = src;
    script.onload = next;
    script.onerror = function () {
      if (window.console && console.warn) console.warn('[OsmTV] No se pudo cargar:', src);
      next();
    };
    document.body.appendChild(script);
    progress();
  }
  next();
}());
