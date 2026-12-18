/* GhostTrace · entrada.js — mando (Gamepad API), teclado y mando de la tele, unificados en acciones.
 * Juego: stick o cruceta mueven (el stick es proporcional), A/RB/RT disparan, B/LB cortafuegos, X/Y escaneo (bomba).
 * Menús: arriba/abajo/izq/der, ok, atras.
 * Si está el traductor de GhostJuegos (/GhostJuegos/js/mando.js), cualquier mando USB configurado allí funciona igual.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GT = window.GT = window.GT || {};
  var ACCIONES = ['izq', 'der', 'arriba', 'abajo', 'fuego', 'escudo', 'bomba', 'ok', 'atras', 'pausa', 'salir'];
  var POR_TECLA = {
    ArrowLeft: ['izq'], a: ['izq'], A: ['izq'], ArrowRight: ['der'], d: ['der'], D: ['der'],
    ArrowUp: ['arriba'], w: ['arriba'], W: ['arriba'], ArrowDown: ['abajo'], s: ['abajo'], S: ['abajo'],
    ' ': ['fuego', 'ok'], z: ['fuego', 'ok'], Z: ['fuego', 'ok'], j: ['fuego'], J: ['fuego'],
    Enter: ['ok'], x: ['escudo', 'atras'], X: ['escudo', 'atras'], k: ['escudo'], K: ['escudo'],
    c: ['bomba'], C: ['bomba'], l: ['bomba'], L: ['bomba'], Shift: ['bomba'],
    p: ['pausa'], P: ['pausa'], Escape: ['pausa', 'atras'], Backspace: ['salir', 'atras']
  };
  // mando de la tele LG: flechas, OK (13) dispara, Atrás (461) pausa, rojo (403) escaneo, verde (404) cortafuegos
  var POR_CODIGO = { 37: ['izq'], 38: ['arriba'], 39: ['der'], 40: ['abajo'], 13: ['ok', 'fuego'], 461: ['pausa', 'atras'], 403: ['bomba'], 404: ['escudo'], 27: ['pausa', 'atras'] };

  var teclas = {}, actual = {}, previo = {}, vx = 0, vy = 0;
  if (window.GJMando) { window.GJMando.instala(window); }

  function accionesDe(e) { return POR_TECLA[e.key] || POR_CODIGO[e.keyCode]; }
  window.addEventListener('keydown', function (e) {
    var l = accionesDe(e);
    if (GT.Sonido) { GT.Sonido.desbloquea(); }
    if (l) { l.forEach(function (a) { teclas[a] = true; }); e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) {
    var l = accionesDe(e);
    if (l) { l.forEach(function (a) { teclas[a] = false; }); e.preventDefault(); }
  });
  window.addEventListener('blur', function () { teclas = {}; });
  window.addEventListener('pointerdown', function () { if (GT.Sonido) { GT.Sonido.desbloquea(); } });

  function zona(v) { var a = Math.abs(v); return a < 0.2 ? 0 : (v > 0 ? 1 : -1) * Math.min(1, (a - 0.2) / 0.7); }
  function leePad() {
    var l = navigator.getGamepads ? navigator.getGamepads() : [], e = { ax: 0, ay: 0 };
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (!p) { continue; }
      var b = function (n) { var x = p.buttons[n]; return !!(x && (x.pressed || x.value > 0.4)); };
      var ax = zona(p.axes[0] || 0), ay = zona(p.axes[1] || 0);
      if (ax || ay) { e.ax = ax; e.ay = ay; }
      e.izq = e.izq || b(14) || ax < -0.5;
      e.der = e.der || b(15) || ax > 0.5;
      e.arriba = e.arriba || b(12) || ay < -0.5;
      e.abajo = e.abajo || b(13) || ay > 0.5;
      e.dIzq = e.dIzq || b(14); e.dDer = e.dDer || b(15); e.dArr = e.dArr || b(12); e.dAba = e.dAba || b(13);
      e.fuego = e.fuego || b(0) || b(5) || b(7);
      e.escudo = e.escudo || b(1) || b(4) || b(6);
      e.bomba = e.bomba || b(2) || b(3);
      e.ok = e.ok || b(0) || b(9);
      e.atras = e.atras || b(1);
      e.pausa = e.pausa || b(9);
      e.salir = e.salir || b(8);
    }
    return e;
  }

  function actualiza() {
    previo = actual;
    var p = leePad(), algo = false;
    actual = {};
    ACCIONES.forEach(function (k) {
      actual[k] = !!(teclas[k] || p[k]);
      if (p[k]) { algo = true; }
    });
    // movimiento: el stick es proporcional; cruceta, flechas y mando de la tele, todo o nada
    var tx = (teclas.izq || p.dIzq ? -1 : 0) + (teclas.der || p.dDer ? 1 : 0);
    var ty = (teclas.arriba || p.dArr ? -1 : 0) + (teclas.abajo || p.dAba ? 1 : 0);
    if (tx || ty) { vx = tx; vy = ty; if (tx && ty) { vx *= 0.7071; vy *= 0.7071; } }
    else { vx = p.ax; vy = p.ay; var m = Math.sqrt(vx * vx + vy * vy); if (m > 1) { vx /= m; vy /= m; } }
    if ((algo || vx || vy) && GT.Sonido) { GT.Sonido.desbloquea(); }
  }

  GT.Entrada = {
    actualiza: actualiza,
    pulsa: function (k) { return !!actual[k]; },
    recien: function (k) { return !!actual[k] && !previo[k]; },
    vector: function () { return { x: vx, y: vy }; }
  };
})();
