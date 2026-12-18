/* GhostTrace · graficos.js — nave, malware, jefes, objetos y fondos dibujados en código (pixel art).
 * Todo se pinta una vez al cargar en lienzos pequeños; en la partida solo se copian (barato en la tele).
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GT = window.GT = window.GT || {};

  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(x, col, a, b, w, h) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  function disco(x, cx, cy, r, col) {
    x.fillStyle = col;
    for (var j = Math.floor(cy - r); j <= Math.ceil(cy + r); j++) {
      var dy = j + 0.5 - cy, m = r * r - dy * dy;
      if (m < 0) { continue; }
      var a = Math.sqrt(m);
      x.fillRect(Math.round(cx - a), j, Math.round(cx + a) - Math.round(cx - a), 1);
    }
  }
  function elipse(x, cx, cy, rx, ry, col) {
    x.fillStyle = col;
    for (var j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) {
      var dy = (j + 0.5 - cy) / ry, m = 1 - dy * dy;
      if (m < 0) { continue; }
      var a = rx * Math.sqrt(m);
      x.fillRect(Math.round(cx - a), j, Math.round(cx + a) - Math.round(cx - a), 1);
    }
  }
  function tono(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, t = f > 0 ? 255 : 0, k = Math.abs(f);
    r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function semilla(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // sprite a partir de un mapa de caracteres y una paleta
  function mapa(filas, pal, esc) {
    esc = esc || 1;
    var c = lienzo(filas[0].length * esc, filas.length * esc), x = c.getContext('2d');
    for (var j = 0; j < filas.length; j++) {
      for (var i = 0; i < filas[j].length; i++) {
        var col = pal[filas[j].charAt(i)];
        if (col) { R(x, col, i * esc, j * esc, esc, esc); }
      }
    }
    return c;
  }
  function espejoV(img) { var c = lienzo(img.width, img.height), x = c.getContext('2d'); x.translate(0, img.height); x.scale(1, -1); x.drawImage(img, 0, 0); return c; }
  // versión blanca de un sprite (destello al recibir un impacto)
  function blanco(img) {
    var c = lienzo(img.width, img.height), x = c.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; R(x, '#ffffff', 0, 0, c.width, c.height);
    return c;
  }

  /* ---------- la nave: el fantasma de la casa con un propulsor ---------- */
  var PAL_FANTASMA = { W: '#f8fafc', w: '#cbd5e1', s: '#94a3b8', k: '#0f172a', c: '#22d3ee', p: '#f472b6' };
  var FANTASMA = [
    '.......wwwwww.......',
    '.....wwWWWWWWww.....',
    '....wWWWWWWWWWWw....',
    '...wWWWWWWWWWWWWw...',
    '...WWWWWWWWkkWWkkW..',
    '..wWWWWWWWWkkWWkkW..',
    '..WWWWWWWWWkcWWkcWw.',
    '..WWWWWWWWWWWWWWWWW.',
    '..WWWWWWWWWWWppWWWW.',
    '.wWWWWWWWWWWWWWWWWw.',
    'wWWWWWWWWWWWWWWWWw..',
    'WWWWWWWWWWWWWWWWw...',
    'sWWwWWWwWWWWWWWw....',
    's..wWW.swWWWWs......',
    '....s...sss.........'
  ];
  var nave = mapa(FANTASMA, PAL_FANTASMA);
  var naveBlanca = blanco(nave);
  var llama = [0, 1, 2].map(function (f) {
    var c = lienzo(12, 8), x = c.getContext('2d'), l = 6 + f * 3;
    elipse(x, 12 - l / 2, 4, l / 2, 3, '#f97316'); elipse(x, 12 - l / 3, 4, l / 3, 2, '#fde047'); R(x, '#ffffff', 10, 3, 2, 2);
    return c;
  });
  var escudo = (function () {   // burbuja del cortafuegos
    var c = lienzo(34, 34), x = c.getContext('2d');
    x.strokeStyle = 'rgba(103,232,249,0.9)'; x.lineWidth = 2; x.beginPath(); x.arc(17, 17, 15, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(34,211,238,0.18)'; x.beginPath(); x.arc(17, 17, 15, 0, Math.PI * 2); x.fill();
    for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; R(x, '#cffafe', 17 + Math.cos(a) * 13 - 1, 17 + Math.sin(a) * 13 - 1, 2, 2); }
    return c;
  })();

  /* ---------- disparos ---------- */
  function bala(w, h, borde, centro) { var c = lienzo(w, h), x = c.getContext('2d'); R(x, borde, 0, 0, w, h); R(x, centro, 1, 1, w - 2, h - 2); return c; }
  var TIROS = {
    jugador: bala(10, 4, '#0891b2', '#cffafe'),
    lateral: bala(8, 3, '#7c3aed', '#ede9fe'),
    trasero: bala(8, 3, '#be185d', '#fce7f3'),
    misil: (function () { var c = lienzo(10, 6), x = c.getContext('2d'); R(x, '#facc15', 2, 1, 7, 4); R(x, '#fef9c3', 7, 2, 3, 2); R(x, '#f97316', 0, 2, 2, 2); return c; })()
  };
  function orbe(r, col, nucleo) { var c = lienzo(r * 2 + 2, r * 2 + 2), x = c.getContext('2d'); disco(x, r + 1, r + 1, r + 1, 'rgba(0,0,0,0.5)'); disco(x, r + 1, r + 1, r, col); disco(x, r + 1, r + 1, r * 0.5, nucleo); return c; }
  var BALAS = { rosa: orbe(3, '#f472b6', '#fff1f2'), naranja: orbe(3, '#fb923c', '#fff7ed'), morada: orbe(4, '#a855f7', '#faf5ff'), roja: orbe(5, '#ef4444', '#fee2e2'), verde: orbe(3, '#4ade80', '#f0fdf4') };

  /* ---------- malware enemigo (2 fotogramas cada uno) ---------- */
  function dos(w, h, dibuja) { return [0, 1].map(function (f) { var c = lienzo(w, h), x = c.getContext('2d'); dibuja(x, f); return c; }); }
  var ENEMIGOS = {
    spam: dos(14, 11, function (x, f) {      // sobre de correo con alas
      R(x, '#fde68a', 2, 3, 11, 7); R(x, '#f59e0b', 2, 3, 11, 1); R(x, '#f59e0b', 2, 9, 11, 1);
      for (var i = 0; i < 5; i++) { R(x, '#b45309', 3 + i, 4 + i * 0.6 | 0, 1, 1); R(x, '#b45309', 11 - i, 4 + i * 0.6 | 0, 1, 1); }
      R(x, '#e2e8f0', 6, f ? 0 : 1, 4, 2 + f); R(x, '#ef4444', 0, 5, 2, 2);
    }),
    troyano: dos(18, 13, function (x, f) {    // cápsula con regalo falso
      elipse(x, 9, 6.5, 8.5, 6, '#7c2d12'); elipse(x, 9, 6, 7.5, 5, '#ea580c');
      R(x, '#fde047', 8, 1, 2, 11); R(x, '#fde047', 2, 5, 14, 2);
      R(x, '#0f172a', 4, 3, 2, 2); R(x, f ? '#ef4444' : '#fca5a5', 4, 3, 1, 1);
    }),
    gusano: dos(12, 12, function (x, f) {     // segmento del gusano
      disco(x, 6, 6, 5.5, '#14532d'); disco(x, 6, 6, 4.5, f ? '#22c55e' : '#16a34a'); disco(x, 5, 5, 1.5, '#86efac');
    }),
    cabeza: dos(14, 14, function (x, f) {
      disco(x, 7, 7, 6.5, '#14532d'); disco(x, 7, 7, 5.5, '#22c55e'); R(x, '#ffffff', 2, 4, 3, 3); R(x, '#0f172a', 2, 5, 2, 2);
      R(x, '#052e16', 1, 9, 5, 1 + f);
    }),
    bot: dos(18, 13, function (x, f) {        // torreta de botnet (en el suelo; arriba va reflejada)
      R(x, '#334155', 1, 8, 16, 5); R(x, '#64748b', 1, 8, 16, 1); disco(x, 9, 7, 5.5, '#475569'); disco(x, 9, 7, 4, '#1e293b');
      disco(x, 9, 7, 2, f ? '#ef4444' : '#7f1d1d'); R(x, '#94a3b8', 0, 4, 6, 2);
    }),
    phish: dos(18, 12, function (x, f) {      // pez con anzuelo
      elipse(x, 8, 6, 7, 4.5, '#1d4ed8'); elipse(x, 8, 5.5, 6, 3.5, '#3b82f6'); R(x, '#bfdbfe', 4, 7, 7, 1);
      x.fillStyle = '#1e3a8a'; x.beginPath(); x.moveTo(14, 6); x.lineTo(18, 1 + f * 2); x.lineTo(18, 11 - f * 2); x.fill();
      R(x, '#ffffff', 3, 4, 2, 2); R(x, '#0f172a', 3, 4, 1, 1);
      R(x, '#e5e7eb', 2, 0, 1, 3); R(x, '#facc15', 0, 0, 3, 2);
    }),
    cripto: dos(28, 24, function (x, f) {     // minero de criptomonedas
      disco(x, 14, 12, 11.5, '#713f12'); disco(x, 14, 12, 10, '#ca8a04'); disco(x, 14, 12, 7, '#facc15');
      R(x, '#a16207', 12, 6, 2, 12); R(x, '#a16207', 15, 6, 2, 12); R(x, '#a16207', 10, 8, 8, 2); R(x, '#a16207', 10, 13, 8, 2);
      R(x, f ? '#fef08a' : '#fde047', 4, 4, 3, 3); R(x, '#78350f', 0, 10, 3, 4);
    }),
    mina: dos(15, 15, function (x, f) {       // rootkit: mina con pinchos
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + (f ? 0.39 : 0); R(x, '#c084fc', 7 + Math.cos(a) * 6 | 0, 7 + Math.sin(a) * 6 | 0, 2, 2); }
      disco(x, 7.5, 7.5, 5, '#581c87'); disco(x, 7.5, 7.5, 3.5, '#9333ea'); R(x, f ? '#fef08a' : '#f0abfc', 6, 6, 3, 3);
    }),
    adware: dos(26, 20, function (x, f) {     // ventana emergente
      R(x, '#0f172a', 0, 0, 26, 20); R(x, '#e2e8f0', 1, 1, 24, 18); R(x, '#db2777', 1, 1, 24, 4);
      R(x, '#fde047', 21, 2, 3, 2); R(x, f ? '#f472b6' : '#fb7185', 3, 7, 20, 5); R(x, '#64748b', 3, 14, 12, 2); R(x, '#16a34a', 17, 14, 6, 3);
    })
  };
  var BLANCOS = {};
  for (var k in ENEMIGOS) { if (ENEMIGOS.hasOwnProperty(k)) { BLANCOS[k] = blanco(ENEMIGOS[k][0]); } }
  var botArriba = ENEMIGOS.bot.map(espejoV), botArribaBlanco = espejoV(BLANCOS.bot);

  /* ---------- jefes: piezas sueltas (cada una con su lienzo y su versión blanca) ---------- */
  function pieza(w, h, dibuja) { var c = lienzo(w, h); dibuja(c.getContext('2d')); return { img: c, blanco: blanco(c) }; }
  var JEFES = {
    botnet: {   // un router enorme infectado
      cuerpo: pieza(80, 64, function (x) {
        R(x, '#1e293b', 8, 16, 72, 44); R(x, '#334155', 10, 18, 68, 40); R(x, '#475569', 10, 18, 68, 3);
        for (var i = 0; i < 6; i++) { R(x, i % 2 ? '#22c55e' : '#ef4444', 16 + i * 9, 50, 4, 3); }
        R(x, '#64748b', 14, 0, 3, 18); R(x, '#64748b', 70, 4, 3, 14); R(x, '#94a3b8', 12, 0, 7, 2); R(x, '#94a3b8', 68, 3, 7, 2);
        R(x, '#0f172a', 0, 28, 10, 16); R(x, '#f97316', 2, 31, 6, 4); R(x, '#f97316', 2, 38, 6, 4);
      }),
      nucleo: pieza(24, 24, function (x) { disco(x, 12, 12, 11.5, '#450a0a'); disco(x, 12, 12, 9, '#dc2626'); disco(x, 12, 12, 5, '#fca5a5'); disco(x, 10, 10, 2, '#ffffff'); }),
      canon: pieza(18, 10, function (x) { R(x, '#0f172a', 0, 2, 18, 6); R(x, '#64748b', 4, 0, 14, 10); R(x, '#f59e0b', 0, 3, 4, 4); })
    },
    mitm: {     // intermediario: dos pinzas que se abren y cierran
      pinza: pieza(56, 34, function (x) {
        x.fillStyle = '#4c1d95'; x.beginPath(); x.moveTo(0, 30); x.lineTo(14, 4); x.lineTo(56, 0); x.lineTo(56, 34); x.lineTo(10, 34); x.fill();
        x.fillStyle = '#7c3aed'; x.beginPath(); x.moveTo(4, 30); x.lineTo(16, 7); x.lineTo(53, 4); x.lineTo(53, 30); x.fill();
        for (var i = 0; i < 4; i++) { R(x, '#c4b5fd', 22 + i * 8, 12, 4, 4); }
        R(x, '#f0abfc', 0, 26, 8, 8);
      }),
      nucleo: pieza(26, 26, function (x) {
        disco(x, 13, 13, 12.5, '#1e1b4b'); disco(x, 13, 13, 10, '#a855f7');
        R(x, '#faf5ff', 6, 11, 14, 4); R(x, '#1e1b4b', 11, 9, 4, 8);
      })
    },
    hidra: {    // hidra DDoS: cuerpo con tres cabezas
      cuerpo: pieza(64, 72, function (x) {
        elipse(x, 38, 36, 26, 34, '#134e4a'); elipse(x, 38, 36, 23, 31, '#0f766e');
        for (var i = 0; i < 7; i++) { elipse(x, 46, 8 + i * 9, 7, 3, '#14b8a6'); }
        R(x, '#042f2e', 8, 14, 18, 6); R(x, '#042f2e', 4, 33, 22, 6); R(x, '#042f2e', 8, 52, 18, 6);
      }),
      cabeza: pieza(26, 20, function (x) {
        elipse(x, 14, 10, 12, 9, '#115e59'); elipse(x, 13, 10, 10, 7, '#2dd4bf');
        x.fillStyle = '#042f2e'; x.beginPath(); x.moveTo(0, 10); x.lineTo(10, 7); x.lineTo(10, 13); x.fill();
        R(x, '#fde047', 12, 5, 3, 3); R(x, '#0f172a', 12, 6, 1, 1);
      })
    },
    cifrador: { // ransomware: un candado gigante
      cuerpo: pieza(72, 84, function (x) {
        x.strokeStyle = '#78716c'; x.lineWidth = 9; x.beginPath(); x.arc(36, 30, 22, Math.PI, 0); x.stroke();
        x.strokeStyle = '#a8a29e'; x.lineWidth = 3; x.beginPath(); x.arc(36, 30, 22, Math.PI, 0); x.stroke();
        R(x, '#7c2d12', 2, 30, 68, 54); R(x, '#ea580c', 5, 33, 62, 48); R(x, '#fdba74', 5, 33, 62, 3);
        for (var i = 0; i < 4; i++) { R(x, '#9a3412', 10 + i * 15, 70, 8, 6); }
      }),
      nucleo: pieza(22, 26, function (x) { disco(x, 11, 9, 8.5, '#1c1917'); R(x, '#1c1917', 6, 12, 10, 13); disco(x, 11, 9, 5, '#facc15'); R(x, '#facc15', 9, 12, 4, 10); }),
      llave: pieza(20, 12, function (x) { disco(x, 5, 6, 5.5, '#eab308'); disco(x, 5, 6, 2.5, '#713f12'); R(x, '#eab308', 9, 5, 11, 3); R(x, '#eab308', 15, 8, 2, 3); R(x, '#eab308', 18, 8, 2, 4); })
    },
    rootkit: {  // el núcleo del sistema comprometido
      cuerpo: pieza(96, 96, function (x) {
        R(x, '#18181b', 8, 8, 80, 80); R(x, '#3f3f46', 11, 11, 74, 74);
        for (var i = 0; i < 8; i++) { R(x, '#a1a1aa', 14 + i * 9, 0, 4, 9); R(x, '#a1a1aa', 14 + i * 9, 87, 4, 9); R(x, '#a1a1aa', 0, 14 + i * 9, 9, 4); R(x, '#a1a1aa', 87, 14 + i * 9, 9, 4); }
        R(x, '#7f1d1d', 20, 20, 56, 56); R(x, '#991b1b', 22, 22, 52, 52);
        for (var j = 0; j < 5; j++) { R(x, '#ef4444', 26, 28 + j * 10, 44, 1); }
      }),
      nucleo: pieza(30, 30, function (x) {
        disco(x, 15, 15, 14.5, '#0f0f0f'); disco(x, 15, 15, 12, '#dc2626');
        R(x, '#0f0f0f', 7, 10, 6, 5); R(x, '#0f0f0f', 17, 10, 6, 5); R(x, '#0f0f0f', 9, 19, 12, 3); R(x, '#fca5a5', 9, 11, 2, 2); R(x, '#fca5a5', 19, 11, 2, 2);
      }),
      escudo: pieza(16, 16, function (x) { disco(x, 8, 8, 7.5, '#3f3f46'); disco(x, 8, 8, 6, '#a1a1aa'); R(x, '#e4e4e7', 5, 5, 3, 3); })
    }
  };

  /* ---------- objetos que sueltan los enemigos ---------- */
  function capsula(col, letra) {
    var c = lienzo(14, 14), x = c.getContext('2d');
    disco(x, 7, 7, 7, '#0f172a'); disco(x, 7, 7, 6, col); disco(x, 5, 5, 2, 'rgba(255,255,255,0.6)');
    x.fillStyle = '#0f172a'; x.font = 'bold 9px Verdana, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letra, 7, 7.5);
    return c;
  }
  var OBJETOS = { arma: capsula('#facc15', 'P'), salud: capsula('#4ade80', '+'), bomba: capsula('#c084fc', 'E') };

  /* ---------- explosiones (fotogramas precalculados) ---------- */
  var EXPLOSION = [];
  for (var f = 0; f < 7; f++) {
    var c = lienzo(32, 32), x = c.getContext('2d'), r = 3 + f * 2.2;
    x.globalAlpha = 1 - f / 8;
    if (f < 4) { disco(x, 16, 16, r * 0.9, f < 2 ? '#ffffff' : '#fde047'); }
    x.strokeStyle = f < 3 ? '#fb923c' : '#ef4444'; x.lineWidth = 3 - f * 0.3; x.beginPath(); x.arc(16, 16, r + 2, 0, Math.PI * 2); x.stroke();
    var rr = semilla(7 + f);
    for (var i = 0; i < 8; i++) { var a = rr() * 6.28, d = r + rr() * 4; R(x, '#fde68a', 16 + Math.cos(a) * d, 16 + Math.sin(a) * d, 2, 2); }
    EXPLOSION.push(c);
  }

  /* ---------- fondos: lejano (fijo), medio y cercano (tiras de 480 que se repiten) ---------- */
  function fondos(tema, W, H) {
    var r = semilla(tema.semilla), i, j;
    var lejos = lienzo(W, H), x = lejos.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, tema.cielo[0]); g.addColorStop(1, tema.cielo[1]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (i = 0; i < 110; i++) { R(x, 'rgba(255,255,255,' + (0.2 + r() * 0.6) + ')', r() * W | 0, r() * H * 0.75 | 0, 1, 1); }
    if (tema.luna) { disco(x, W * 0.78, 54, 20, tema.luna); disco(x, W * 0.78 - 6, 50, 17, tema.cielo[0]); }
    var medio = lienzo(W, H), m = medio.getContext('2d');
    var cerca = lienzo(W, H), n = cerca.getContext('2d');
    var t = tema.tipo;
    if (t === 'casa') {
      for (i = 0; i < W; i += 40 + (r() * 20 | 0)) {
        var hh = 40 + r() * 60, ww = 30 + r() * 16, ven = [];
        for (j = 0; j < 6; j++) { if (r() < 0.5) { ven.push([j, r() < 0.7 ? '#fde68a' : '#93c5fd']); } }
        [0, -W].forEach(function (d) {   // la casa que se sale por la derecha reaparece por la izquierda: sin costura
          var xx = i + d;
          R(m, '#172554', xx, H - 16 - hh, ww, hh);
          m.fillStyle = '#172554'; m.beginPath(); m.moveTo(xx - 3, H - 16 - hh); m.lineTo(xx + ww / 2, H - 30 - hh); m.lineTo(xx + ww + 3, H - 16 - hh); m.fill();
          ven.forEach(function (v) { R(m, v[1], xx + 4 + (v[0] % 3) * 9, H - 10 - hh + (v[0] / 3 | 0) * 14 + 8, 5, 6); });
        });
      }
      for (i = 0; i < W; i += 160) { R(m, '#1e3a8a', i + 60, H - 150, 3, 134); for (j = 1; j < 4; j++) { m.strokeStyle = 'rgba(147,197,253,0.35)'; m.beginPath(); m.arc(i + 61, H - 150, j * 8, -2.6, -0.5); m.stroke(); } }
      R(n, '#0b1120', 0, H - 16, W, 16); R(n, '#1e40af', 0, H - 16, W, 1);
      for (i = 0; i < W; i += 24) { R(n, '#1e293b', i, H - 12, 18, 3); R(n, '#38bdf8', i + 2, H - 11, 2, 1); }
      R(n, '#0b1120', 0, 16, W, 6); for (i = 0; i < W; i += 30) { R(n, '#334155', i, 22, 2, 4); }
    } else if (t === 'wifi') {
      for (i = 0; i < W; i += 60) {
        var th = 90 + r() * 80, cx = i + 30;
        m.strokeStyle = '#4c1d95'; m.lineWidth = 2; m.beginPath(); m.moveTo(cx - 14, H); m.lineTo(cx, H - th); m.lineTo(cx + 14, H); m.stroke();
        for (j = 1; j < 6; j++) { m.beginPath(); m.moveTo(cx - 14 + j * 2.6, H - th * (1 - j / 6) + 4); m.lineTo(cx + 14 - j * 2.6, H - th * (1 - j / 6) + 4); m.stroke(); }
        R(m, '#f472b6', cx - 1, H - th - 3, 3, 3);
        m.strokeStyle = 'rgba(244,114,182,0.3)'; for (j = 1; j < 3; j++) { m.beginPath(); m.arc(cx, H - th, j * 10, 0, Math.PI * 2); m.stroke(); }
      }
      R(n, '#1e1b4b', 0, H - 14, W, 14); R(n, '#7c3aed', 0, H - 14, W, 1);
      for (i = 0; i < W; i += 16) { R(n, '#4c1d95', i, H - 9, 10, 1); R(n, '#a78bfa', i + 10, H - 10, 2, 2); }
    } else if (t === 'fibra') {
      for (i = 0; i < W; i += 50) { var rh = 30 + r() * 70; [0, -W, W].forEach(function (d) { m.fillStyle = '#042f2e'; m.beginPath(); m.moveTo(i + d - 20, H); m.lineTo(i + d + 10, H - rh); m.lineTo(i + d + 30, H - rh * 0.7); m.lineTo(i + d + 60, H); m.fill(); }); }
      for (i = 0; i < 40; i++) { disco(m, r() * W, 30 + r() * (H - 60), 1 + r() * 1.5, 'rgba(165,243,252,0.35)'); }
      for (j = 0; j < 3; j++) { var y0 = H - 22 + j * 6; R(n, ['#0e7490', '#0891b2', '#155e75'][j], 0, y0, W, 3); for (i = 0; i < W; i += 40 + j * 13) { R(n, '#a5f3fc', i, y0 + 1, 6, 1); } }
      for (i = 0; i < W; i += 70) { n.strokeStyle = '#065f46'; n.lineWidth = 2; n.beginPath(); n.moveTo(i, H - 22); n.quadraticCurveTo(i + 6, H - 40, i - 2, H - 58); n.stroke(); }
    } else if (t === 'nube') {
      for (i = 0; i < 9; i++) {
        var nx = i * 56 + r() * 20, ny = 60 + r() * 120, nw = 40 + r() * 40;
        [0, -W, W].forEach(function (d) { var cx = nx + d; m.globalAlpha = 0.5; elipse(m, cx, ny, nw * 0.6, nw * 0.25, '#f5d0fe'); elipse(m, cx - nw * 0.3, ny + 3, nw * 0.35, nw * 0.2, '#f0abfc'); elipse(m, cx + nw * 0.3, ny + 4, nw * 0.3, nw * 0.18, '#f0abfc'); m.globalAlpha = 1; });
      }
      for (i = -20; i < W + 20; i += 26) { elipse(n, i, H - 6, 20, 12, '#fae8ff'); elipse(n, i + 13, H - 2, 18, 10, '#f5d0fe'); }
    } else {   // centro de datos
      for (i = 0; i < W; i += 48) {
        R(m, '#0c0a09', i + 4, 40, 40, H - 56); R(m, '#1c1917', i + 6, 42, 36, H - 60);
        for (j = 48; j < H - 22; j += 8) { R(m, '#292524', i + 8, j, 32, 6); if (r() < 0.5) { R(m, r() < 0.6 ? '#22c55e' : '#ef4444', i + 10, j + 2, 2, 2); } }
      }
      R(n, '#1c1917', 0, H - 16, W, 16); for (i = 0; i < W; i += 20) { R(n, '#44403c', i, H - 16, 19, 15); R(n, '#57534e', i, H - 16, 19, 1); }
      R(n, '#1c1917', 0, 16, W, 10); for (i = 0; i < W; i += 40) { R(n, '#dc2626', i + 10, 22, 8, 2); }
    }
    return { lejos: lejos, medio: medio, cerca: cerca };
  }

  GT.G = { lienzo: lienzo, R: R, disco: disco, tono: tono, semilla: semilla, nave: nave, naveBlanca: naveBlanca, llama: llama, escudo: escudo,
    TIROS: TIROS, BALAS: BALAS, ENEMIGOS: ENEMIGOS, BLANCOS: BLANCOS, botArriba: botArriba, botArribaBlanco: botArribaBlanco,
    JEFES: JEFES, OBJETOS: OBJETOS, EXPLOSION: EXPLOSION, fondos: fondos };
})();
