/* OsmTV script loader for legacy Samsung Tizen Chromium 56. No remote update mechanism. */
(function () {
  'use strict';
  var scripts = window.__OSMTV_SCRIPTS || [];
  var index = 0;

  // Resolve package assets against this loader's actual URL, not document.baseURI.
  // Some WGT hosts (including browser-based emulators) inject a <base> element or
  // serve index.html from a nested route, which otherwise sends every relative
  // script request to the emulator shell instead of the extracted widget folder.
  var current = document.currentScript;
  if (!current || !current.src) {
    var candidates = document.getElementsByTagName('script');
    for (var i = candidates.length - 1; i >= 0; i--) {
      if (candidates[i].src && /(?:^|\/)osmtv-loader\.js(?:[?#]|$)/.test(candidates[i].src)) {
        current = candidates[i];
        break;
      }
    }
  }
  var packageRoot = '';
  if (current && current.src) {
    packageRoot = current.src.replace(/js\/osmtv-loader\.js(?:[?#].*)?$/, '');
    if (packageRoot && packageRoot.charAt(packageRoot.length - 1) !== '/') packageRoot += '/';
  }

  function resolveAsset(src) {
    if (/^(?:[a-z]+:)?\/\//i.test(src) || src.charAt(0) === '/') return src;
    return packageRoot ? packageRoot + src : src;
  }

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
    script.src = resolveAsset(src);
    script.onload = next;
    script.onerror = function () {
      if (window.console && console.warn) console.warn('[OsmTV] No se pudo cargar:', src, '→', script.src);
      next();
    };
    document.body.appendChild(script);
    progress();
  }
  next();
}());
