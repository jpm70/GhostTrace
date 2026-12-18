/* GhostTrace · saltos.js — los cinco saltos de la ruta del paquete y el generador de oleadas.
 * Cada salto tiene un repertorio de formaciones con su peso; el generador (con semilla fija) las encadena,
 * así cada salto es siempre igual pero no hay que escribir cada oleada a mano.
 * Las IP son de redes privadas o de documentación (RFC 1918 y RFC 5737), no de nadie real.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GT = window.GT;
  var SALTOS = [
    { id: 'casa', nombre: 'Red de casa', ip: '192.168.1.37', ms: '1 ms', musica: 'salto1', color: '#38bdf8', duracion: 3900, hueco: 70,
      tema: { tipo: 'casa', cielo: ['#0b1b3a', '#1e3a8a'], luna: '#fef9c3', semilla: 3, techo: 24 },
      repertorio: { spam: 4, vSpam: 3, troyanos: 3, bots: 2 }, especiales: [[1900, 'cripto']],
      jefe: 'botnet', nombreJefe: 'Router zombi', descJefe: 'Un router infectado que manda a la botnet' },
    { id: 'wifi', nombre: 'Router Wi-Fi', ip: '192.168.1.1', ms: '3 ms', musica: 'salto2', color: '#c084fc', duracion: 4200, hueco: 60,
      tema: { tipo: 'wifi', cielo: ['#12052b', '#4c1d95'], semilla: 7 },
      repertorio: { spam: 2, vSpam: 2, troyanos: 2, bots: 2, phish: 3, gusano: 2 }, especiales: [[1400, 'adware'], [2900, 'cripto']],
      jefe: 'mitm', nombreJefe: 'Intermediario', descJefe: 'Ataque de intermediario: se mete entre tú y el router' },
    { id: 'fibra', nombre: 'Cable submarino', ip: '198.51.100.7', ms: '38 ms', musica: 'salto3', color: '#2dd4bf', duracion: 4500, hueco: 55,
      tema: { tipo: 'fibra', cielo: ['#011c26', '#064e3b'], semilla: 11 },
      repertorio: { gusano: 3, minas: 3, phish: 2, troyanos: 2, spam: 1 }, especiales: [[1300, 'cripto'], [3100, 'cripto']],
      jefe: 'hidra', nombreJefe: 'Hidra DDoS', descJefe: 'Miles de peticiones a la vez para tumbar la red' },
    { id: 'nube', nombre: 'Nube', ip: '203.0.113.20', ms: '45 ms', musica: 'salto4', color: '#f0abfc', duracion: 4500, hueco: 50,
      tema: { tipo: 'nube', cielo: ['#2e1065', '#a21caf'], luna: '#fdf4ff', semilla: 13 },
      repertorio: { adware: 2, phish: 2, troyanos: 3, minas: 2, vSpam: 2, spam: 1 }, especiales: [[2100, 'cripto']],
      jefe: 'cifrador', nombreJefe: 'Cifrador', descJefe: 'Ransomware: cifra los datos y pide un rescate' },
    { id: 'cpd', nombre: 'Centro de datos', ip: '203.0.113.80', ms: '47 ms', musica: 'salto5', color: '#f87171', duracion: 4800, hueco: 45,
      tema: { tipo: 'cpd', cielo: ['#0c0a09', '#450a0a'], semilla: 17, techo: 26 },
      repertorio: { spam: 1, vSpam: 2, troyanos: 2, bots: 2, phish: 2, gusano: 2, minas: 2, adware: 1 }, especiales: [[1200, 'cripto'], [2600, 'adware'], [3700, 'cripto']],
      jefe: 'rootkit', nombreJefe: 'Rootkit', descJefe: 'Se esconde en el núcleo del servidor: el último obstáculo' }
  ];

  // formaciones: devuelven las apariciones (t relativo) y cuánto duran
  var H = 270, YMIN = 34, YMAX = 222;
  var FORMACIONES = {
    spam: function (r) { var y = YMIN + r() * (YMAX - YMIN), l = []; for (var i = 0; i < 6; i++) { l.push({ t: i * 12, tipo: 'spam', y: y, p: { v: 2.2, onda: r() < 0.4 ? 1 : 0 } }); } return { l: l, dur: 100 }; },
    vSpam: function (r) { var y = 70 + r() * 120, l = []; for (var k = -2; k <= 2; k++) { l.push({ t: Math.abs(k) * 10, tipo: 'spam', y: y + k * 18, p: { v: 2.5 } }); } return { l: l, dur: 90 }; },
    troyanos: function (r) { var y = 80 + r() * 100, a = 24 + r() * 24, l = []; for (var i = 0; i < 5; i++) { l.push({ t: i * 24, tipo: 'troyano', y: y, p: { amp: a } }); } return { l: l, dur: 150 }; },
    gusano: function (r) { var y = 80 + r() * 100, a = 40 + r() * 25, l = [{ t: 0, tipo: 'gusano', y: y, p: { amp: a, k: 0 } }]; for (var k = 1; k <= 7; k++) { l.push({ t: 0, tipo: 'gusano', y: y, p: { amp: a, k: k } }); } return { l: l, dur: 240 }; },
    bots: function (r, tema) { var n = 2 + (r() < 0.5 ? 1 : 0), l = []; for (var i = 0; i < n; i++) { l.push({ t: i * 50, tipo: 'bot', y: 0, p: { arriba: !!tema.techo && r() < 0.5 } }); } return { l: l, dur: 60 + n * 50 }; },
    phish: function (r) { var l = []; for (var i = 0; i < 3; i++) { l.push({ t: i * 35, tipo: 'phish', y: YMIN + 10 + r() * (YMAX - YMIN - 20), p: { para: 250 + r() * 90 } }); } return { l: l, dur: 150 }; },
    minas: function (r) { var l = []; for (var i = 0; i < 5; i++) { l.push({ t: i * 26, tipo: 'mina', y: YMIN + r() * (YMAX - YMIN), p: {} }); } return { l: l, dur: 160 }; },
    adware: function (r) { return { l: [{ t: 0, tipo: 'adware', y: 60 + r() * 120, p: { x: 300 + r() * 110 } }], dur: 230 }; },
    cripto: function (r) { return { l: [{ t: 0, tipo: 'cripto', y: 90 + r() * 80, p: {} }], dur: 300 }; }
  };

  function genera(i) {
    var s = SALTOS[i], r = GT.G.semilla(101 + i * 977), t = 150, lista = [], nf = 0, pesos = [], k;
    for (k in s.repertorio) { if (s.repertorio.hasOwnProperty(k)) { pesos.push([k, s.repertorio[k]]); } }
    var total = 0; pesos.forEach(function (p) { total += p[1]; });
    var esp = s.especiales.slice(), anterior = '';
    function pon(nombre, t0) {
      var f = FORMACIONES[nombre](r, s.tema), id = ++nf;
      f.l.forEach(function (a) { lista.push({ t: t0 + a.t, tipo: a.tipo, y: a.y, p: a.p, f: id }); });
      return f.dur;
    }
    while (t < s.duracion) {
      if (esp.length && t >= esp[0][0]) { pon(esp.shift()[1], t); t += 90; continue; }   // los especiales se solapan con lo demás
      var x = r() * total, nombre = pesos[0][0];
      for (k = 0; k < pesos.length; k++) { x -= pesos[k][1]; if (x <= 0) { nombre = pesos[k][0]; break; } }
      if (nombre === anterior && pesos.length > 1 && r() < 0.6) { continue; }
      anterior = nombre;
      t += pon(nombre, t) + s.hueco * (0.6 + r() * 0.8);
    }
    lista.sort(function (a, b) { return a.t - b.t; });
    return { lista: lista, formaciones: nf };
  }

  GT.SALTOS = SALTOS; GT.generaOleadas = genera;
})();
