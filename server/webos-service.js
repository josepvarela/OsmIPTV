"use strict";
// Sustituto de "webos-service" para ejecutar index.js fuera de una TV LG.
// Cada metodo registrado queda disponible por HTTP: GET/POST /<metodo>?clave=valor
// y devuelve el mismo JSON que daba el bus de webOS.
var http = require("http");
var url = require("url");
var crypto = require("crypto");
var proxy = require("./proxy");

function Service(name) {
  this.name = name;
  this.methods = {};
  Service.last = this;
}
Service.prototype.register = function (method, fn) {
  this.methods[method] = fn;
};

Service.listen = function (port, host, ready) {
  var svc = Service.last;
  var server = http.createServer(function (req, res) {
    var cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
    };
    if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
    var u = url.parse(req.url, true);
    if (u.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({ ok: true, service: "osmtv-backend" }));
    }
    var isMediaAsset = /^\\/media\\/[a-f0-9]{24}(?:\\/|$)/.test(u.pathname) || /^\\/sub\\/[a-f0-9]{24}\\.srt$/.test(u.pathname);
    if (!isMediaAsset && process.env.NODE_ENV === "production" && !process.env.XUPER_API_TOKEN) {
      res.writeHead(503, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ returnValue: false, errorText: "Backend no configurado: falta XUPER_API_TOKEN" }));
    }
    if (!isMediaAsset && process.env.XUPER_API_TOKEN) {
      var supplied = String(req.headers["x-xuper-token"] || "");
      var expected = Buffer.from(process.env.XUPER_API_TOKEN);
      var actual = Buffer.from(supplied);
      if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
        res.writeHead(401, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ returnValue: false, errorText: "No autorizado" }));
      }
    }
    if (process.env.XUPER_PROXY_PATH === "1" && (/^\\/(media|sub)\\//.test(u.pathname))) {
      return proxy.handler(req, res);
    }
    var method = u.pathname.replace(/^\/+/, "");
    var fn = svc && svc.methods[method];
    if (!fn) {
      res.writeHead(404, Object.assign({ "Content-Type": "application/json" }, cors));
      return res.end(JSON.stringify({ returnValue: false, errorText: "metodo desconocido: " + method }));
    }

    if (req.method !== "GET" && req.method !== "POST") {
      res.writeHead(405, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ returnValue: false, errorText: "Método no permitido" }));
    }
    var chunks = [], bodySize = 0;
    req.on("data", function (c) {
      bodySize += c.length;
      if (bodySize > 1024 * 1024) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ returnValue: false, errorText: "Solicitud demasiado grande" }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", function () {
      var payload = {};
      Object.keys(u.query).forEach(function (k) { payload[k] = u.query[k]; });
      if (chunks.length) {
        try {
          var body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          Object.keys(body).forEach(function (k) { payload[k] = body[k]; });
        } catch (e) { /* cuerpo no JSON: se ignora */ }
      }
      var done = false;
      fn({
        payload: payload,
        isSubscription: false,
        respond: function (data) {
          if (done) return;
          done = true;
          res.writeHead(200, Object.assign({ "Content-Type": "application/json; charset=utf-8" }, cors));
          res.end(JSON.stringify(data));
        }
      });
    });
  });
  server.listen(port, host, ready);
  return server;
};

module.exports = Service;
