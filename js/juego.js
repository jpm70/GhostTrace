/* GhostTrace · juego.js — matamarcianos lateral: el fantasma sigue la ruta de un paquete hasta el servidor.
 * Pensado para la tele (Chrome 53, GPU modesta): lienzo de 480×270 que el navegador amplía, todo el pixel art
 * precalculado y el texto en una capa nítida aparte. Lógica a 60 pasos fijos por segundo.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GT = window.GT, E = GT.Entrada, S = GT.Sonido, G = GT.G;
  var W = 480, H = 270, TOP = 15, SUELO = H - 16;
  var params = new URLSearchParams(location.search);

  var lienzo = document.getElementById('juego'), ctx = lienzo.getContext('2d');
  var capaUI = document.getElementById('ui'), ui = capaUI.getContext('2d');
  var uiEsc = 2;
  var logo = new Image(); logo.src = 'img/logo.png';

  /* ---------- guardado y opciones ---------- */
  var CLAVE = 'ghosttrace_v1';
  var guardado = (function () {
    var g = null;
    try { g = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) {}
    if (!g || !g.op) { g = { alcanzado: 1, record: 0, completado: 0, op: { dif: 1, auto: false } }; }
    return g;
  })();
  var todos = params.get('todo') === '1';   // solo pruebas: abre todos los saltos sin guardarlo
  function alcanzado() { return todos ? GT.SALTOS.length : guardado.alcanzado; }
  function guarda() { try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); } catch (e) {} }
  var DIFS = [
    { n: 'Fácil', bala: 0.75, cad: 0.7, salud: 4 },
    { n: 'Normal', bala: 1, cad: 1, salud: 3 },
    { n: 'Difícil', bala: 1.2, cad: 1.35, salud: 2 }
  ];
  function dif() { return DIFS[guardado.op.dif]; }

  /* ---------- pantalla ---------- */
  function ajusta() {
    var e = Math.min(window.innerWidth / W, window.innerHeight / H);
    var w = Math.floor(W * e), h = Math.floor(H * e);
    [lienzo, capaUI].forEach(function (c) { c.style.width = w + 'px'; c.style.height = h + 'px'; });
    uiEsc = Math.max(1, Math.min(5, Math.round(e * (window.devicePixelRatio || 1))));
    capaUI.width = W * uiEsc; capaUI.height = H * uiEsc;
  }
  window.addEventListener('resize', ajusta);
  ajusta();
  ctx.imageSmoothingEnabled = false;

  function texto(s, x, y, o) {
    o = o || {};
    ui.font = (o.negrita ? 'bold ' : '') + (o.tam || 8) + 'px "Trebuchet MS", Verdana, sans-serif';
    ui.textAlign = o.alin || 'left'; ui.textBaseline = 'top';
    if (o.sombra !== false) { ui.fillStyle = 'rgba(0,0,0,0.85)'; ui.fillText(s, x + 0.7, y + 0.7); }
    ui.fillStyle = o.color || '#fff'; ui.fillText(s, x, y);
  }
  function modal(x, y, w, h, col) {
    ui.fillStyle = 'rgba(2,6,23,0.7)'; ui.fillRect(0, 0, W, H);
    ui.fillStyle = 'rgba(2,6,23,0.96)'; ui.fillRect(x, y, w, h);
    ui.fillStyle = col; ui.fillRect(x, y, w, 2);
  }
  function reloj2(seg) { var m = Math.floor(seg / 60), s = Math.floor(seg - m * 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  function mil(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  /* ---------- estado ---------- */
  var pantalla = 'titulo', reloj = 0, menuSel = 0, saltoSel = 0;
  var salto = 0, S0 = null, fondo = null, oleadas = null, iOla = 0, tSalto = 0, fase = 'oleadas', faseT = 0;
  var jug, tiros, balas, enemigos, objetos, explos, chispas, textos, jefe, forms;
  var puntos = 0, puntosSalto = 0, proximaVida = 30000, stats, sacude = 0, destello = 0, invencible = false;
  var titulo = { t: 0 };

  function nuevoJugador() {
    return { x: 40, y: 130, vivo: true, inv: 120, salud: dif().salud, vidas: 3, arma: 1, bombas: 2, carga: 0, escT: 0, escCd: 0, cad: 0, misT: 0, muerteT: 0, inclina: 0 };
  }
  var desdeElPrincipio = false;
  function empiezaPartida(i) {
    desdeElPrincipio = i === 0;
    puntos = 0; proximaVida = 30000;
    jug = nuevoJugador();
    empiezaSalto(i);
  }
  function empiezaSalto(i) {
    salto = i; S0 = GT.SALTOS[i]; puntosSalto = puntos;
    fondo = G.fondos(S0.tema, W, H);
    var o = GT.generaOleadas(i); oleadas = o.lista; iOla = 0;
    forms = {};
    tSalto = 0; fase = 'oleadas'; faseT = 0;
    tiros = []; balas = []; enemigos = []; objetos = []; explos = []; chispas = []; textos = []; jefe = null;
    stats = { muertos: 0, total: 0, dano: 0, t0: 0 };
    jug.x = 40; jug.y = 130; jug.inv = 120; jug.escT = 0; jug.escCd = 0; jug.vivo = true;
    pantalla = 'juego';
    S.toca(S0.musica);
  }

  /* ---------- utilidades de disparo enemigo ---------- */
  function bala(x, y, vx, vy, img) {
    if (balas.length > 220) { return; }
    var r = img === G.BALAS.roja ? 5 : img === G.BALAS.morada ? 4 : 3;
    balas.push({ x: x, y: y, vx: vx, vy: vy, img: img, r: r });
  }
  function velBala(v) { return v * dif().bala * (1 + salto * 0.06); }
  function apunta(x, y, v, img, desvio) {
    var a = Math.atan2(jug.y + 7 - y, jug.x + 10 - x) + (desvio || 0); v = velBala(v);
    bala(x, y, Math.cos(a) * v, Math.sin(a) * v, img || G.BALAS.rosa);
  }
  function abanico(x, y, n, arco, v, img) {
    var a0 = Math.atan2(jug.y + 7 - y, jug.x + 10 - x); v = velBala(v);
    for (var i = 0; i < n; i++) { var a = a0 + (n > 1 ? (i / (n - 1) - 0.5) * arco : 0); bala(x, y, Math.cos(a) * v, Math.sin(a) * v, img || G.BALAS.naranja); }
  }
  function anillo(x, y, n, v, img, off) {
    v = velBala(v);
    for (var i = 0; i < n; i++) { var a = (off || 0) + i * Math.PI * 2 / n; bala(x, y, Math.cos(a) * v, Math.sin(a) * v, img || G.BALAS.morada); }
  }
  function cada(t, n) { var c = Math.max(8, Math.round(n / dif().cad / (1 + salto * 0.08))); return t % c === 0; }

  /* ---------- enemigos ---------- */
  var BASE = {
    spam: { hp: 1, valor: 50 }, troyano: { hp: 3, valor: 100 }, gusano: { hp: 2, valor: 60 }, bot: { hp: 5, valor: 150 },
    phish: { hp: 2, valor: 120 }, cripto: { hp: 22, valor: 800 }, mina: { hp: 4, valor: 80 }, adware: { hp: 12, valor: 400 }
  };
  function creaEnemigo(a) {
    var b = BASE[a.tipo], img = G.ENEMIGOS[a.tipo][0];
    var e = { tipo: a.tipo, x: W + 8, y: a.y, y0: a.y, w: img.width, h: img.height, hp: Math.round(b.hp * (1 + salto * 0.12)), valor: b.valor, t: 0, p: a.p, f: a.f, flash: 0, fase: 0 };
    if (a.tipo === 'gusano' && a.p.k === 0) { e.cabeza = true; e.hp += 3; e.valor = 200; e.w = 14; e.h = 14; }
    if (a.tipo === 'bot') { e.y = a.p.arriba ? (S0.tema.techo || TOP) : SUELO - 13; }
    if (a.tipo === 'adware') { e.x = a.p.x; }
    if (a.f) { if (!forms[a.f]) { forms[a.f] = { vivos: 0, total: 0, matados: 0 }; } forms[a.f].vivos++; forms[a.f].total++; }
    stats.total++;
    enemigos.push(e);
  }
  function mueveEnemigo(e) {
    var t = ++e.t, p = e.p;
    switch (e.tipo) {
      case 'spam':
        e.x -= p.v; if (p.onda) { e.y = e.y0 + Math.sin(t * 0.06) * 18; } break;
      case 'troyano':
        e.x -= 1.3; e.y = e.y0 + Math.sin(t * 0.045) * p.amp;
        if (e.x < W - 30 && e.x > 60 && cada(t + e.f * 13, 110)) { apunta(e.x, e.y + 6, 1.7); }
        break;
      case 'gusano':
        var tt = t - p.k * 9;
        e.oculto = tt < 0;
        if (tt >= 0) { e.x = W + 8 - tt * 1.25; e.y = e.y0 + Math.sin(tt * 0.035) * p.amp; }
        if (e.cabeza && e.x < W - 40 && cada(t, 140)) { apunta(e.x, e.y + 7, 1.6, G.BALAS.verde); }
        break;
      case 'bot':
        e.x -= 1.5;
        if (e.x < W - 20 && e.x > 30 && cada(t + 20, 85)) { apunta(e.x + 9, e.p.arriba ? e.y + 11 : e.y + 2, 1.9, G.BALAS.naranja); }
        break;
      case 'phish':
        if (e.fase === 0) { e.x -= 2.2; if (e.x <= p.para) { e.fase = 1; e.ft = 0; } }
        else if (e.fase === 1) { if (++e.ft > 28) { e.fase = 2; var a = Math.atan2(jug.y + 7 - e.y, jug.x + 10 - e.x), v = 3.4 * dif().bala; e.vx = Math.cos(a) * v; e.vy = Math.sin(a) * v; } }
        else { e.x += e.vx; e.y += e.vy; }
        break;
      case 'cripto':
        if (e.fase === 0) { e.x -= 1.1; if (e.x <= 370) { e.fase = 1; e.ft = 0; } }
        else if (e.fase === 1) {
          e.y = e.y0 + Math.sin(e.ft * 0.03) * 50; e.ft++;
          if (cada(e.ft, 85)) { abanico(e.x, e.y + 12, 5, 0.9, 1.6); }
          if (e.ft > 380) { e.fase = 2; }
        } else { e.x -= 1.8; }
        break;
      case 'mina':
        e.x -= 0.8; e.y = e.y0 + Math.sin(t * 0.06) * 8; break;
      case 'adware':
        if (t > 30 && t < 330 && t % 70 === 0) {
          creaEnemigo({ tipo: 'spam', y: e.y + 6, p: { v: 2.6 }, f: 0 }); var n = enemigos[enemigos.length - 1]; n.x = e.x - 4;
        }
        if (t >= 330) { e.x -= 1.6; }
        break;
    }
    if (e.flash > 0) { e.flash--; }
  }
  function fueraEnemigo(e) {
    if (e.tipo === 'gusano' && e.oculto) { return false; }
    return e.x < -40 || e.y < -40 || e.y > H + 40 || (e.tipo === 'adware' && e.x < -30);
  }
  function danaEnemigo(e, d) {
    e.hp -= d; e.flash = 4;
    if (e.hp <= 0) { mataEnemigo(e, true); return true; }
    S.sfx('impacto');
    return false;
  }
  function mataEnemigo(e, porJugador) {
    e.muerto = true;
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2, grande = e.tipo === 'cripto' || e.tipo === 'adware';
    explota(cx, cy, grande ? 1.6 : 1);
    S.sfx(grande ? 'grande' : 'explota');
    if (!porJugador) { return; }
    suma(e.valor, cx, cy);
    stats.muertos++;
    if (e.tipo === 'mina') { anillo(cx, cy, 6, 1.3, G.BALAS.morada, reloj * 0.1); }
    if (e.tipo === 'cripto') { suelta(cx - 8, cy, 'arma'); suelta(cx + 8, cy + 6, 'salud'); }
    if (e.tipo === 'adware') { suelta(cx, cy, 'bomba'); }
    var f = e.f && forms[e.f];
    if (f) {
      f.matados++;
      if (f.matados === f.total && f.total >= 3) {   // formación entera destruida: premio
        // premio: lo que más falte (arma, salud o escaneo); si no falta nada, solo puntos
        var r = Math.random(), tipo = r < 0.55 ? 'arma' : r < 0.8 ? 'salud' : 'bomba';
        if (tipo === 'arma' && jug.arma >= 5) { tipo = jug.salud < dif().salud ? 'salud' : 'bomba'; }
        if (tipo === 'salud' && jug.salud >= dif().salud) { tipo = jug.arma < 5 ? 'arma' : 'bomba'; }
        if (tipo === 'bomba' && jug.bombas >= 5) { tipo = ''; }
        if (tipo) { suelta(cx, cy, tipo); }
        suma(f.total * 30, cx, cy - 10, '¡Formación!');
      }
    }
  }
  function suelta(x, y, tipo) { objetos.push({ x: x - 7, y: y - 7, tipo: tipo, t: 0 }); }
  function suma(n, x, y, etiqueta) {
    puntos += n;
    if (etiqueta) { textos.push({ s: etiqueta + ' +' + n, x: x, y: y, t: 0, col: '#fde047' }); }
    if (puntos >= proximaVida) { proximaVida += 30000; jug.vidas = Math.min(9, jug.vidas + 1); S.sfx('vida'); avisa('¡Vida extra!'); }
  }
  function explota(x, y, esc) {
    explos.push({ x: x, y: y, f: 0, esc: esc || 1 });
    for (var i = 0; i < 6 * (esc || 1) && chispas.length < 160; i++) {
      chispas.push({ x: x, y: y, vx: (Math.random() - 0.5) * 3.5, vy: (Math.random() - 0.5) * 3.5, v: 18 + Math.random() * 16, col: Math.random() < 0.5 ? '#fde047' : '#fb923c' });
    }
  }
  var aviso = null, avisoT = 0;
  function avisa(s, t) { aviso = s; avisoT = t || 100; }

  /* ---------- jefes ---------- */
  function parte(p, dx, dy, extra) {
    var o = { img: p.img, blanco: p.blanco, dx: dx, dy: dy, w: p.img.width, h: p.img.height, x: 0, y: 0, flash: 0, vivo: true };
    for (var k in extra) { if (extra.hasOwnProperty(k)) { o[k] = extra[k]; } }
    return o;
  }
  function espejo(p) { var c = G.lienzo(p.img.width, p.img.height), x = c.getContext('2d'); x.translate(0, c.height); x.scale(1, -1); x.drawImage(p.img, 0, 0); var b = G.lienzo(c.width, c.height), y = b.getContext('2d'); y.translate(0, c.height); y.scale(1, -1); y.drawImage(p.blanco, 0, 0); return { img: c, blanco: b }; }
  function creaJefe(tipo) {
    var J = G.JEFES[tipo], j = { tipo: tipo, x: W + 60, y: 135, t: 0, fase: 0, partes: [], hp: 0, hpMax: 0, xDestino: 370, muriendo: 0, entrando: true };
    var k = dif().salud === 2 ? 1.15 : dif().salud === 4 ? 0.85 : 1;
    if (tipo === 'botnet') {
      j.hp = 150; j.xDestino = 380;
      j.partes = [parte(J.canon, -52, -24, { hp: 26, valor: 500, id: 'c1' }), parte(J.canon, -52, 14, { hp: 26, valor: 500, id: 'c2' }),
        parte(J.nucleo, -26, -8, { nucleo: true }), parte(J.cuerpo, -40, -36, { escudo: true })];
    } else if (tipo === 'mitm') {
      j.hp = 190; j.xDestino = 380;
      var inf = espejo(J.pinza);
      j.partes = [parte(J.nucleo, -13, -13, { nucleo: true }), parte(J.pinza, -30, -40, { escudo: true, id: 'pa' }), parte(inf, -30, 6, { escudo: true, id: 'pb' })];
    } else if (tipo === 'hidra') {
      j.hp = 230; j.xDestino = 390;
      j.partes = [parte(J.cabeza, -70, -50, { hp: 36, valor: 700, id: 'h0', cabeza: 0 }), parte(J.cabeza, -78, -10, { hp: 36, valor: 700, id: 'h1', cabeza: 1 }),
        parte(J.cabeza, -70, 30, { hp: 36, valor: 700, id: 'h2', cabeza: 2 }), parte(J.cuerpo, -30, -36, { nucleo: true })];
    } else if (tipo === 'cifrador') {
      j.hp = 240; j.xDestino = 375;
      j.partes = [parte(J.llave, 0, 0, { hp: 24, valor: 600, id: 'l0', orbita: 0 }), parte(J.llave, 0, 0, { hp: 24, valor: 600, id: 'l1', orbita: Math.PI }),
        parte(J.nucleo, -11, 4, { nucleo: true }), parte(J.cuerpo, -36, -42, { escudo: true })];
    } else {
      j.hp = 310; j.xDestino = 370;
      j.partes = [];
      for (var i = 0; i < 4; i++) { j.partes.push(parte(J.escudo, 0, 0, { hp: 30, valor: 400, id: 'e' + i, orbita: i * Math.PI / 2 })); }
      j.partes.push(parte(J.nucleo, -15, -15, { nucleo: true }));
      j.partes.push(parte(J.cuerpo, -48, -48, { escudo: true }));
    }
    j.hp = Math.round(j.hp * k); j.hpMax = j.hp;
    jefe = j;
    S.toca('jefe');
  }
  function vivas(prefijo) { var n = 0; jefe.partes.forEach(function (p) { if (p.id && p.id.charAt(0) === prefijo && p.vivo) { n++; } }); return n; }
  function mueveJefe() {
    var j = jefe, t = ++j.t, i;
    if (j.muriendo) {
      j.muriendo++;
      if (j.muriendo % 6 === 0) { explota(j.x - 40 + Math.random() * 80, j.y - 40 + Math.random() * 80, 1.3); S.sfx(j.muriendo % 18 === 0 ? 'grande' : 'explota'); sacude = 6; }
      if (j.muriendo > 130) { explota(j.x, j.y, 3); jefe = null; fase = 'despejado'; faseT = 0; destello = 20; S.sfx('grande'); S.para(); setTimeout(function () { S.toca('victoria'); }, 400); }
      return;
    }
    if (j.entrando) { j.x -= 1.2; if (j.x <= j.xDestino) { j.entrando = false; j.t = 0; } colocaPartes(); return; }
    var fuerte = j.hp < j.hpMax * 0.5;
    if (j.tipo === 'botnet') {
      j.y = 135 + Math.sin(t * 0.02) * 62;
      j.partes.forEach(function (p) { if (p.id && p.vivo && cada(t + (p.id === 'c2' ? 35 : 0), 75)) { apunta(p.x, p.y + 5, 2, G.BALAS.naranja); apunta(p.x, p.y + 5, 2, G.BALAS.naranja, 0.15); apunta(p.x, p.y + 5, 2, G.BALAS.naranja, -0.15); } });
      if (cada(t, fuerte ? 95 : 140)) { anillo(j.x - 14, j.y + 4, fuerte ? 14 : 10, 1.4, G.BALAS.morada, t * 0.05); }
      if (fuerte && t % 170 === 0) { for (i = 0; i < 3; i++) { creaEnemigo({ tipo: 'spam', y: j.y - 30 + i * 30, p: { v: 2.4 }, f: 0 }); enemigos[enemigos.length - 1].x = j.x - 50; } }
    } else if (j.tipo === 'mitm') {
      j.ap = 9 + 9 * Math.sin(t * 0.03);
      if (j.dash) {
        j.dash++;
        if (j.dash < 40) { j.x = j.xDestino + Math.sin(j.dash) * 2; }
        else if (j.dash < 40 + 60) { j.x = Math.max(70, j.x - 6); }
        else { j.x += 2.5; if (j.x >= j.xDestino) { j.x = j.xDestino; j.dash = 0; } }
      } else {
        j.y = 135 + Math.sin(t * 0.017) * 55;
        if (t % 320 === 300) { j.dash = 1; S.sfx('alarma'); }
        if (j.ap > 12 && cada(t, fuerte ? 30 : 45)) { abanico(j.x, j.y, fuerte ? 7 : 5, 1.1, 1.7, G.BALAS.rosa); }
        if (cada(t + 10, 70)) { apunta(j.x - 30, j.y - 30 - j.ap, 2.1); apunta(j.x - 30, j.y + 30 + j.ap, 2.1); }
      }
    } else if (j.tipo === 'hidra') {
      j.y = 135 + Math.sin(t * 0.012) * 40;
      j.partes.forEach(function (p) {
        if (p.cabeza === undefined || !p.vivo) { return; }
        if (cada(t + p.cabeza * 33, 100)) { abanico(p.x, p.y + 10, 3, 0.5, 1.9, G.BALAS.verde); }
      });
      if (vivas('h') === 0) {
        if (cada(t, 70)) { anillo(j.x - 10, j.y, 12, 1.5, G.BALAS.verde, t * 0.03); }
        if (t % 4 === 0 && (t % 240) < 80) { var a = t * 0.21; bala(j.x - 10, j.y, Math.cos(a) * velBala(1.7), Math.sin(a) * velBala(1.7), G.BALAS.morada); }
      } else if (fuerte && cada(t, 120)) { anillo(j.x - 10, j.y, 8, 1.3, G.BALAS.morada, t * 0.03); }
    } else if (j.tipo === 'cifrador') {
      j.y = 135 + Math.sin(t * 0.015) * 50;
      var ciclo = t % 260;
      if (ciclo < 100 && t % (fuerte ? 4 : 6) === 0) { var b = t * 0.33; bala(j.x, j.y + 14, Math.cos(b) * velBala(1.6), Math.sin(b) * velBala(1.6), G.BALAS.naranja); if (fuerte) { bala(j.x, j.y + 14, -Math.cos(b) * velBala(1.6), -Math.sin(b) * velBala(1.6), G.BALAS.naranja); } }
      j.partes.forEach(function (p) { if (p.orbita !== undefined && p.vivo && cada(t + (p.id === 'l1' ? 40 : 0), 80)) { apunta(p.x + 4, p.y + 6, 2, G.BALAS.rosa); } });
      if (t % 420 === 210) {   // muro cifrado con un hueco
        var hueco = 2 + Math.floor(Math.random() * 12);
        for (i = 0; i < 17; i++) { if (i < hueco || i > hueco + 3) { bala(W + 4, TOP + 10 + i * 14, -velBala(1.5), 0, G.BALAS.roja); } }
        avisa('¡Muro cifrado! Busca el hueco', 70);
      }
    } else {
      j.y = 135 + Math.sin(t * 0.012) * 40;
      var c2 = t % 300;
      if (c2 < 130 && t % (fuerte ? 3 : 4) === 0) { var g = t * 0.17; bala(j.x, j.y, Math.cos(g) * velBala(1.5), Math.sin(g) * velBala(1.5), G.BALAS.roja); bala(j.x, j.y, -Math.cos(g) * velBala(1.5), -Math.sin(g) * velBala(1.5), G.BALAS.roja); }
      else if (c2 >= 150 && c2 < 260 && cada(c2, 35)) { abanico(j.x - 20, j.y, 5, 0.8, 2, G.BALAS.rosa); }
      if (c2 === 280) { for (i = 0; i < 2; i++) { creaEnemigo({ tipo: 'mina', y: j.y - 40 + i * 80, p: {}, f: 0 }); enemigos[enemigos.length - 1].x = j.x - 40; } }
      if (fuerte && cada(t, 60)) { anillo(j.x, j.y, 10, 1.2, G.BALAS.morada, t * 0.07); }
    }
    colocaPartes();
  }
  function colocaPartes() {
    var j = jefe;
    j.partes.forEach(function (p) {
      if (p.orbita !== undefined) {
        var r = j.tipo === 'cifrador' ? 52 : 64, a = p.orbita + j.t * (j.tipo === 'cifrador' ? 0.025 : 0.02);
        p.x = j.x + Math.cos(a) * r - p.w / 2; p.y = j.y + (j.tipo === 'cifrador' ? 8 : 0) + Math.sin(a) * r - p.h / 2;
      } else if (p.cabeza !== undefined) {
        p.x = j.x + p.dx + Math.sin(j.t * 0.05 + p.cabeza * 2) * 8; p.y = j.y + p.dy + Math.cos(j.t * 0.04 + p.cabeza) * 6;
      } else if (p.id === 'pa') { p.x = j.x + p.dx; p.y = j.y + p.dy - (j.ap || 0); }
      else if (p.id === 'pb') { p.x = j.x + p.dx; p.y = j.y + p.dy + (j.ap || 0); }
      else { p.x = j.x + p.dx; p.y = j.y + p.dy; }
      if (p.flash > 0) { p.flash--; }
    });
  }
  // un disparo del jugador contra el jefe: devuelve true si lo ha parado alguna pieza
  function tiroAlJefe(s) {
    var j = jefe;
    if (!j || j.entrando || j.muriendo) { return false; }
    for (var i = 0; i < j.partes.length; i++) {
      var p = j.partes[i];
      if (!p.vivo || s.x + s.w < p.x + 2 || s.x > p.x + p.w - 2 || s.y + s.h < p.y + 2 || s.y > p.y + p.h - 2) { continue; }
      if (p.nucleo) {
        var d = s.dmg;
        if (j.tipo === 'mitm' && (j.ap || 0) < 10) { chispa(s.x, s.y); return true; }   // cerrado: no se le puede dañar
        if (j.tipo === 'hidra' && vivas('h') > 0) { d *= 0.5; }
        j.hp -= d; p.flash = 3; S.sfx('impacto');
        if (j.hp <= 0) { j.hp = 0; j.muriendo = 1; balas = []; suma(10000 + salto * 5000, j.x, j.y - 50, '¡Jefe eliminado!'); }
        return true;
      }
      if (p.hp !== undefined) {
        p.hp -= s.dmg; p.flash = 3; S.sfx('impacto');
        if (p.hp <= 0) { p.vivo = false; explota(p.x + p.w / 2, p.y + p.h / 2, 1.4); S.sfx('grande'); suma(p.valor, p.x, p.y, 'Pieza'); }
        return true;
      }
      // blindaje: para el disparo salvo que vaya derecho hacia el núcleo o una pieza que se pueda romper
      var pasa = false;
      for (var q = 0; q < j.partes.length && !pasa; q++) {
        var o = j.partes[q];
        if (o.vivo && (o.nucleo || o.hp !== undefined) && s.y + s.h > o.y + 3 && s.y < o.y + o.h - 3 && o.x + o.w > s.x) { pasa = true; }
      }
      if (pasa) { continue; }
      chispa(s.x + s.w, s.y);
      return true;
    }
    return false;
  }
  function chispa(x, y) { if (chispas.length < 160) { chispas.push({ x: x, y: y, vx: -1 - Math.random(), vy: (Math.random() - 0.5) * 2, v: 8, col: '#e2e8f0' }); } }
  function chocaJefe(x, y, r) {
    if (!jefe || jefe.muriendo) { return false; }
    for (var i = 0; i < jefe.partes.length; i++) {
      var p = jefe.partes[i];
      if (p.vivo && x + r > p.x + 4 && x - r < p.x + p.w - 4 && y + r > p.y + 4 && y - r < p.y + p.h - 4) { return true; }
    }
    return false;
  }

  /* ---------- jugador ---------- */
  function disparaJugador() {
    var x = jug.x + 18, y = jug.y + 7, n = jug.arma;
    function t(dx, dy, vx, vy, img, dmg) { tiros.push({ x: x + dx, y: y + dy, vx: vx, vy: vy, img: img, w: img.width, h: img.height, dmg: dmg }); }
    if (n === 1) { t(0, -2, 7, 0, G.TIROS.jugador, 1); }
    else { t(0, -5, 7, 0, G.TIROS.jugador, 1); t(0, 1, 7, 0, G.TIROS.jugador, 1); }
    if (n >= 3) { t(-4, -4, 6.5, -1.6, G.TIROS.lateral, 1); t(-4, 2, 6.5, 1.6, G.TIROS.lateral, 1); }
    if (n >= 4) { t(-24, -1, -6, 0, G.TIROS.trasero, 1); }
    S.sfx('disparo');
  }
  function lanzaMisiles() {
    tiros.push({ x: jug.x + 8, y: jug.y - 2, vx: 3, vy: -1.5, img: G.TIROS.misil, w: 10, h: 6, dmg: 2, misil: true, t: 0 });
    tiros.push({ x: jug.x + 8, y: jug.y + 14, vx: 3, vy: 1.5, img: G.TIROS.misil, w: 10, h: 6, dmg: 2, misil: true, t: 0 });
  }
  function objetivoMasCercano(x, y) {
    var mejor = null, d = 1e9;
    enemigos.forEach(function (e) { if (e.oculto || e.muerto || e.x > W) { return; } var dd = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y); if (dd < d) { d = dd; mejor = { x: e.x + e.w / 2, y: e.y + e.h / 2 }; } });
    if (jefe && !jefe.entrando && !jefe.muriendo) {
      jefe.partes.forEach(function (p) { if (!p.vivo || p.escudo) { return; } var dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (dd < d) { d = dd; mejor = { x: p.x + p.w / 2, y: p.y + p.h / 2 }; } });
    }
    return mejor;
  }
  function recibeDano() {
    if (jug.inv > 0 || invencible || !jug.vivo) { return; }
    jug.salud--; stats.dano++;
    jug.arma = Math.max(1, jug.arma - 1);
    sacude = 10; S.sfx('dano');
    if (jug.salud <= 0) {
      jug.vivo = false; jug.muerteT = 0; jug.vidas--;
      explota(jug.x + 10, jug.y + 7, 2); S.sfx('grande');
    } else { jug.inv = 90; }
  }
  function usaBomba() {
    if (jug.bombas <= 0) { S.sfx('vacio'); return; }
    jug.bombas--; destello = 24; sacude = 12; jug.inv = Math.max(jug.inv, 70);
    S.sfx('bomba');
    balas.forEach(function (b) { chispa(b.x, b.y); });
    balas = [];
    enemigos.forEach(function (e) { if (!e.oculto && e.x < W) { danaEnemigo(e, 14); } });
    if (jefe && !jefe.entrando && !jefe.muriendo) {
      jefe.hp = Math.max(1, jefe.hp - 18);
      jefe.partes.forEach(function (p) { if (p.vivo && p.hp !== undefined) { p.hp -= 12; if (p.hp <= 0) { p.vivo = false; explota(p.x + p.w / 2, p.y + p.h / 2, 1.4); suma(p.valor, p.x, p.y); } } });
    }
  }
  function pasoJugador() {
    if (!jug.vivo) {
      jug.muerteT++;
      if (jug.muerteT > 100) {
        if (jug.vidas <= 0) { finPartida(); return; }
        jug.vivo = true; jug.salud = dif().salud; jug.inv = 150; jug.x = 30; jug.y = 130; jug.bombas = Math.max(jug.bombas, 2);
      }
      return;
    }
    var v = E.vector(), vel = 2.4;
    jug.x = Math.max(4, Math.min(W - 26, jug.x + v.x * vel));
    jug.y = Math.max(TOP + 3, Math.min(SUELO - 15, jug.y + v.y * vel));
    jug.inclina = v.y;
    if (jug.inv > 0) { jug.inv--; }
    // disparo: mantener o automático
    if (jug.cad > 0) { jug.cad--; }
    if ((E.pulsa('fuego') || guardado.op.auto) && jug.cad <= 0) { disparaJugador(); jug.cad = 7; }
    if (jug.arma >= 5 && (E.pulsa('fuego') || guardado.op.auto) && ++jug.misT >= 36) { jug.misT = 0; lanzaMisiles(); }
    // cortafuegos
    if (jug.escT > 0) { jug.escT--; }
    if (jug.escCd > 0) { jug.escCd--; }
    if (E.recien('escudo')) {
      if (jug.escCd <= 0) { jug.escT = 80; jug.escCd = 330; S.sfx('escudo'); } else { S.sfx('vacio'); }
    }
    if (E.recien('bomba')) { usaBomba(); }
  }

  /* ---------- paso del juego ---------- */
  function pasoJuego() {
    if (E.recien('pausa')) { pantalla = 'pausa'; menuSel = 0; S.sfx('menu'); return; }
    tSalto++;
    if (sacude > 0) { sacude--; }
    if (destello > 0) { destello--; }
    if (avisoT > 0) { avisoT--; }
    pasoJugador();
    if (pantalla !== 'juego') { return; }
    // oleadas y jefe
    if (fase === 'oleadas') {
      while (iOla < oleadas.length && oleadas[iOla].t <= tSalto) { creaEnemigo(oleadas[iOla]); iOla++; }
      if (iOla >= oleadas.length && tSalto > S0.duracion && enemigos.length === 0) { fase = 'aviso'; faseT = 0; S.para(); S.sfx('alarma'); }
    } else if (fase === 'aviso') {
      if (++faseT > 170) { fase = 'jefe'; creaJefe(S0.jefe); }
    } else if (fase === 'despejado') {
      if (++faseT > 150) { saltoSuperado(); return; }
    }
    if (jefe) { mueveJefe(); }
    // disparos del jugador
    var i, k, s, e;
    for (i = tiros.length - 1; i >= 0; i--) {
      s = tiros[i];
      if (s.misil) {
        s.t++;
        var o = s.t > 8 ? objetivoMasCercano(s.x, s.y) : null;
        if (o) { var a = Math.atan2(o.y - s.y, o.x - s.x), sp = 5; s.vx += (Math.cos(a) * sp - s.vx) * 0.12; s.vy += (Math.sin(a) * sp - s.vy) * 0.12; }
      }
      s.x += s.vx; s.y += s.vy;
      var golpe = false;
      for (k = 0; k < enemigos.length && !golpe; k++) {
        e = enemigos[k];
        if (e.muerto || e.oculto || s.x + s.w < e.x || s.x > e.x + e.w || s.y + s.h < e.y || s.y > e.y + e.h) { continue; }
        danaEnemigo(e, s.dmg); golpe = true;
      }
      if (!golpe) { golpe = tiroAlJefe(s); }
      if (golpe || s.x > W + 10 || s.x < -20 || s.y < -10 || s.y > H + 10 || (s.misil && s.t > 150)) { tiros.splice(i, 1); }
    }
    // enemigos
    var px = jug.x + 10, py = jug.y + 7;
    for (i = enemigos.length - 1; i >= 0; i--) {
      e = enemigos[i];
      if (!e.muerto) { mueveEnemigo(e); }
      if (!e.muerto && !e.oculto && jug.vivo && px + 5 > e.x + 2 && px - 5 < e.x + e.w - 2 && py + 4 > e.y + 2 && py - 4 < e.y + e.h - 2) {
        recibeDano(); if (e.tipo !== 'cripto' && e.tipo !== 'adware') { mataEnemigo(e, false); }
      }
      if (e.muerto || fueraEnemigo(e)) {
        if (e.f && forms[e.f]) { forms[e.f].vivos--; }
        enemigos.splice(i, 1);
      }
    }
    // balas enemigas
    var escudo = jug.escT > 0 && jug.vivo;
    for (i = balas.length - 1; i >= 0; i--) {
      var b = balas[i];
      b.x += b.vx; b.y += b.vy;
      var dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy;
      if (escudo && d2 < 18 * 18) {
        balas.splice(i, 1); jug.carga += 4; S.sfx('absorbe'); chispa(b.x, b.y);
        if (jug.carga >= 100) { jug.carga -= 100; if (jug.bombas < 5) { jug.bombas++; avisa('¡Escaneo cargado!', 60); S.sfx('item'); } }
        continue;
      }
      if (jug.vivo && d2 < (b.r + 3) * (b.r + 3)) { balas.splice(i, 1); recibeDano(); continue; }
      if (b.x < -10 || b.x > W + 12 || b.y < TOP - 6 || b.y > H + 8) { balas.splice(i, 1); }
    }
    if (jug.vivo && chocaJefe(px, py, 5)) { recibeDano(); }
    // objetos (se acercan solos cuando estás cerca)
    for (i = objetos.length - 1; i >= 0; i--) {
      var ob = objetos[i];
      ob.t++; ob.x -= 0.6;
      var ox = ob.x + 7 - px, oy = ob.y + 7 - py, od = Math.sqrt(ox * ox + oy * oy);
      if (jug.vivo && od < 40) { ob.x -= ox / od * 2.2; ob.y -= oy / od * 2.2; }
      if (jug.vivo && od < 12) {
        if (ob.tipo === 'arma') { if (jug.arma < 5) { jug.arma++; S.sfx('arma'); avisa(jug.arma === 5 ? '¡Arma al máximo: misiles!' : 'Arma nivel ' + jug.arma, 60); } else { suma(1000, ob.x, ob.y, 'Arma'); S.sfx('item'); } }
        else if (ob.tipo === 'salud') { if (jug.salud < dif().salud) { jug.salud++; } else { suma(500, ob.x, ob.y, 'Salud'); } S.sfx('salud'); }
        else { jug.bombas = Math.min(5, jug.bombas + 1); S.sfx('item'); }
        objetos.splice(i, 1); continue;
      }
      if (ob.x < -20 || ob.t > 900) { objetos.splice(i, 1); }
    }
    pasoEfectos();
  }
  function pasoEfectos() {
    var i;
    for (i = explos.length - 1; i >= 0; i--) { if (++explos[i].f >= 21) { explos.splice(i, 1); } }
    for (i = chispas.length - 1; i >= 0; i--) { var c = chispas[i]; c.x += c.vx; c.y += c.vy; c.vx *= 0.95; c.vy *= 0.95; if (--c.v <= 0) { chispas.splice(i, 1); } }
    for (i = textos.length - 1; i >= 0; i--) { textos[i].t++; textos[i].y -= 0.4; if (textos[i].t > 70) { textos.splice(i, 1); } }
  }
  function saltoSuperado() {
    stats.bonus = stats.dano === 0 ? 5000 : 0;
    stats.bonusKill = stats.total ? Math.round(stats.muertos / stats.total * 4000) : 0;
    puntos += stats.bonus + stats.bonusKill;
    if (salto + 2 > guardado.alcanzado && salto + 1 < GT.SALTOS.length) { guardado.alcanzado = salto + 2; }
    if (salto + 1 >= GT.SALTOS.length && desdeElPrincipio) { guardado.completado = (guardado.completado || 0) + 1; }
    stats.record = puntos > guardado.record;
    if (stats.record) { guardado.record = puntos; }
    guarda();
    pantalla = 'superado'; menuSel = 0;
  }
  function finPartida() {
    stats.record = puntos > guardado.record;
    if (stats.record) { guardado.record = puntos; }
    guarda();
    pantalla = 'gameover'; menuSel = 0;
    S.para(); S.toca('derrota');
  }

  /* ---------- dibujo de la partida ---------- */
  var desp = { lejos: 0, medio: 0, cerca: 0 };
  function pintaFondo(mover) {
    if (mover) { desp.lejos = (desp.lejos + 0.15) % W; desp.medio = (desp.medio + 0.5) % W; desp.cerca = (desp.cerca + 1.5) % W; }
    var o = Math.floor(desp.lejos);
    ctx.drawImage(fondo.lejos, -o, 0); ctx.drawImage(fondo.lejos, W - o, 0);
    o = Math.floor(desp.medio); ctx.drawImage(fondo.medio, -o, 0); ctx.drawImage(fondo.medio, W - o, 0);
    if (S0.tema.tipo === 'fibra') {   // luz que recorre la fibra
      ctx.fillStyle = 'rgba(165,243,252,0.9)';
      for (var k = 0; k < 3; k++) { ctx.fillRect(W - ((reloj * (3 + k) + k * 140) % (W + 40)), H - 21 + k * 6, 10, 1); }
    }
    o = Math.floor(desp.cerca); ctx.drawImage(fondo.cerca, -o, 0); ctx.drawImage(fondo.cerca, W - o, 0);
  }
  function pintaEnemigos() {
    var f = (reloj >> 3) & 1;
    enemigos.forEach(function (e) {
      if (e.oculto) { return; }
      var img;
      if (e.tipo === 'gusano' && e.cabeza) { img = e.flash ? G.BLANCOS.cabeza : G.ENEMIGOS.cabeza[f]; }
      else if (e.tipo === 'bot' && e.p.arriba) { img = e.flash ? G.botArribaBlanco : G.botArriba[f]; }
      else { img = e.flash ? G.BLANCOS[e.tipo] : G.ENEMIGOS[e.tipo][f]; }
      if (e.tipo === 'adware' && e.t < 30) { ctx.globalAlpha = e.t / 30; }
      if (e.tipo === 'phish' && e.fase === 1 && (e.ft >> 2) % 2) { img = G.BLANCOS.phish; }
      ctx.drawImage(img, Math.round(e.x), Math.round(e.y));
      ctx.globalAlpha = 1;
    });
  }
  function pintaJefe() {
    var j = jefe;
    if (j.tipo === 'hidra') {   // cuellos
      j.partes.forEach(function (p) {
        if (p.cabeza === undefined || !p.vivo) { return; }
        var x0 = j.x - 20, y0 = j.y - 10 + p.cabeza * 12, x1 = p.x + 20, y1 = p.y + 10;
        for (var s = 0; s <= 8; s++) { var tt = s / 8; G.disco(ctx, x0 + (x1 - x0) * tt, y0 + (y1 - y0) * tt + Math.sin(tt * 3 + j.t * 0.05) * 4, 5, s % 2 ? '#0f766e' : '#115e59'); }
      });
    }
    var orden = j.partes.slice().reverse();   // primero el cuerpo, encima el núcleo y las piezas
    orden.forEach(function (p) {
      if (!p.vivo) { return; }
      if (j.muriendo && (j.muriendo >> 2) % 2) { ctx.drawImage(p.blanco, Math.round(p.x), Math.round(p.y)); return; }
      ctx.drawImage(p.flash ? p.blanco : p.img, Math.round(p.x), Math.round(p.y));
    });
    if (j.tipo === 'mitm' && (j.ap || 0) > 10 && !j.muriendo) { ctx.fillStyle = 'rgba(250,245,255,' + (0.25 + 0.2 * Math.sin(j.t * 0.3)) + ')'; ctx.fillRect(j.x - 15, j.y - 15, 30, 30); }
    if (j.tipo === 'mitm' && j.dash && j.dash < 40) { ctx.fillStyle = 'rgba(239,68,68,0.35)'; ctx.fillRect(0, j.y - 40, j.x - 30, 80); }
  }
  function pintaJugador() {
    if (!jug.vivo) { return; }
    if (jug.inv > 0 && (jug.inv >> 2) % 2 && !invencible) { return; }
    var x = Math.round(jug.x), y = Math.round(jug.y + jug.inclina);
    ctx.drawImage(G.llama[(reloj >> 2) % 3], x - 10, y + 4);
    ctx.drawImage(jug.inv > 0 && (jug.inv >> 1) % 2 ? G.naveBlanca : G.nave, x, y);
    if (jug.escT > 0 && (jug.escT > 20 || (jug.escT >> 2) % 2)) { ctx.drawImage(G.escudo, x - 7, y - 10); }
  }
  function dibujaPartida(mover) {
    pintaFondo(mover);
    var i;
    objetos.forEach(function (o) { if (o.t > 600 && (o.t >> 3) % 2) { return; } ctx.drawImage(G.OBJETOS[o.tipo], Math.round(o.x), Math.round(o.y + Math.sin(o.t * 0.1) * 2)); });
    pintaEnemigos();
    if (jefe) { pintaJefe(); }
    for (i = 0; i < tiros.length; i++) { ctx.drawImage(tiros[i].img, tiros[i].x | 0, tiros[i].y | 0); }
    pintaJugador();
    for (i = 0; i < balas.length; i++) { var b = balas[i]; ctx.drawImage(b.img, (b.x - b.r - 1) | 0, (b.y - b.r - 1) | 0); }
    for (i = 0; i < explos.length; i++) { var e = explos[i], im = G.EXPLOSION[Math.min(6, e.f / 3 | 0)], s = 32 * e.esc; ctx.drawImage(im, (e.x - s / 2) | 0, (e.y - s / 2) | 0, s | 0, s | 0); }
    for (i = 0; i < chispas.length; i++) { ctx.fillStyle = chispas[i].col; ctx.fillRect(chispas[i].x | 0, chispas[i].y | 0, 2, 2); }
    if (destello > 0) { ctx.fillStyle = 'rgba(224,242,254,' + destello / 30 + ')'; ctx.fillRect(0, 0, W, H); }
    pintaHUD();
  }
  function pintaHUD() {
    ctx.fillStyle = 'rgba(2,6,23,0.88)'; ctx.fillRect(0, 0, W, TOP); ctx.fillStyle = S0.color; ctx.fillRect(0, TOP, W, 1);
    var i;
    for (i = 0; i < Math.min(jug.vidas, 5); i++) { ctx.drawImage(G.nave, 4 + i * 13, 3, 12, 9); }
    for (i = 0; i < dif().salud; i++) { ctx.fillStyle = i < jug.salud ? '#4ade80' : '#334155'; ctx.fillRect(76 + i * 9, 4, 7, 7); }
    for (i = 0; i < 5; i++) { ctx.fillStyle = i < jug.arma ? '#facc15' : '#334155'; ctx.fillRect(150 + i * 6, 4 + (4 - i), 4, 3 + i); }
    for (i = 0; i < 5; i++) { ctx.fillStyle = i < jug.bombas ? '#c084fc' : '#334155'; G.disco(ctx, 205 + i * 9, 7.5, 3.5, ctx.fillStyle); }
    ctx.fillStyle = '#334155'; ctx.fillRect(252, 5, 34, 5); ctx.fillStyle = '#a855f7'; ctx.fillRect(252, 5, Math.round(34 * jug.carga / 100), 5);
    var listo = jug.escCd <= 0;
    ctx.fillStyle = listo ? '#22d3ee' : '#334155'; ctx.fillRect(296, 4, 8, 7);
    if (!listo) { ctx.fillStyle = '#0e7490'; ctx.fillRect(296, 4 + Math.round(7 * jug.escCd / 330), 8, 7 - Math.round(7 * jug.escCd / 330)); }
    if (jefe && !jefe.entrando) {
      ctx.fillStyle = 'rgba(2,6,23,0.8)'; ctx.fillRect(140, H - 12, 200, 9);
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(142, H - 10, 196, 5); ctx.fillStyle = '#ef4444'; ctx.fillRect(142, H - 10, Math.round(196 * jefe.hp / jefe.hpMax), 5);
    }
  }
  function textoPartida() {
    texto('Salud', 104, 3.5, { tam: 6, color: '#94a3b8' });
    texto('Arma', 182, 3.5, { tam: 6, color: '#94a3b8' });
    texto('Escudo', 307, 3.5, { tam: 6, color: jug.escCd <= 0 ? '#67e8f9' : '#64748b' });
    texto(mil(puntos), W - 4, 2, { tam: 9, negrita: true, alin: 'right' });
    texto((salto + 1) + '/5 ' + S0.nombre, 405, 3.5, { tam: 6, alin: 'right', color: S0.color });
    if (jug.vidas > 5) { texto('×' + jug.vidas, 70, 3.5, { tam: 6, alin: 'right' }); }
    if (jefe && !jefe.entrando) { texto(S0.nombreJefe, W / 2, H - 22, { tam: 7, negrita: true, alin: 'center', color: '#fecaca' }); }
    textos.forEach(function (t) { ui.globalAlpha = Math.min(1, (70 - t.t) / 20); texto(t.s, t.x, t.y, { tam: 7, negrita: true, alin: 'center', color: t.col }); ui.globalAlpha = 1; });
    if (fase === 'aviso') {
      if ((faseT >> 4) % 2 === 0) { ui.fillStyle = 'rgba(127,29,29,0.75)'; ui.fillRect(0, 108, W, 46); texto('¡AVISO!', W / 2, 112, { tam: 16, negrita: true, alin: 'center', color: '#fecaca' }); }
      texto('Se acerca: ' + S0.nombreJefe, W / 2, 134, { tam: 9, negrita: true, alin: 'center', color: '#fde047' });
      texto(S0.descJefe, W / 2, 146, { tam: 7, alin: 'center', color: '#e2e8f0' });
    }
    if (fase === 'oleadas' && tSalto < 150) {
      ui.globalAlpha = Math.min(1, (150 - tSalto) / 30);
      texto('Salto ' + (salto + 1) + ': ' + S0.nombre, W / 2, 110, { tam: 15, negrita: true, alin: 'center', color: S0.color });
      texto(S0.ip + ' · ' + S0.ms, W / 2, 132, { tam: 8, alin: 'center', color: '#cbd5e1' });
      ui.globalAlpha = 1;
    }
    if (fase === 'despejado' && faseT > 20) { texto('¡Salto superado!', W / 2, 115, { tam: 16, negrita: true, alin: 'center', color: '#4ade80' }); }
    if (!jug.vivo && jug.muerteT > 30 && jug.vidas <= 0) { texto('Paquete perdido', W / 2, 120, { tam: 14, negrita: true, alin: 'center', color: '#f87171' }); }
    if (avisoT > 0 && aviso) { ui.globalAlpha = Math.min(1, avisoT / 15); texto(aviso, W / 2, 30, { tam: 9, negrita: true, alin: 'center', color: '#fde047' }); ui.globalAlpha = 1; }
  }
  function dibujaJuego() { dibujaPartida(true); textoPartida(); }

  /* ---------- menús ---------- */
  var fondoMenu = null, nubesTitulo = [];
  function pintaMenuFondo() {
    if (!fondoMenu) { fondoMenu = G.fondos(GT.SALTOS[0].tema, W, H); }
    titulo.t++;
    var o = Math.floor(titulo.t * 0.3) % W; ctx.drawImage(fondoMenu.lejos, 0, 0);
    ctx.drawImage(fondoMenu.medio, -o, 0); ctx.drawImage(fondoMenu.medio, W - o, 0);
    o = Math.floor(titulo.t * 1.2) % W; ctx.drawImage(fondoMenu.cerca, -o, 0); ctx.drawImage(fondoMenu.cerca, W - o, 0);
    ctx.fillStyle = 'rgba(2,6,23,0.45)'; ctx.fillRect(0, 0, W, H);
  }
  function irA(p, sel) { pantalla = p; menuSel = sel || 0; }

  function pasoTitulo() {
    if (E.recien('ok') || E.recien('pausa')) { S.desbloquea(); S.sfx('ok'); irA('menu'); S.toca('menu'); }
    else if (E.recien('salir')) { salir(); }
  }
  function dibujaTitulo() {
    pintaMenuFondo();
    var y = 92 + Math.sin(reloj * 0.05) * 4;
    ctx.drawImage(G.llama[(reloj >> 2) % 3], 120 - 22 + ((reloj * 2) % 260), y + 8, 24, 16);
    ctx.drawImage(G.nave, 120 + ((reloj * 2) % 260), y, 40, 30);
    ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 34, W, 52);
    texto('GHOSTTRACE', W / 2, 36, { tam: 36, negrita: true, alin: 'center', color: '#e0f2fe' });
    texto('Sigue la ruta del paquete, salto a salto, hasta el servidor', W / 2, 72, { tam: 9, negrita: true, alin: 'center', color: '#fde047' });
    if ((reloj >> 5) % 2 === 0) { texto('Pulsa A (u OK) para empezar', W / 2, 168, { tam: 11, negrita: true, alin: 'center' }); }
    if (!S.activo()) { texto('Sin sonido todavía: pulsa una tecla u OK en el mando de la tele', W / 2, 190, { tam: 7, alin: 'center', color: '#e2e8f0' }); }
    if (guardado.record) { texto('Récord: ' + mil(guardado.record), W / 2, 206, { tam: 8, alin: 'center', color: '#fde68a' }); }
    if (logo.complete && logo.naturalWidth) { ui.drawImage(logo, 10, H - 28, 18, 18); }
    texto('Un Fantasma en el Sistema · unfantasmaenelsistema.com', 32, H - 22, { tam: 7.5, color: '#e2e8f0' });
  }

  function opcionesMenu() {
    var l = [{ t: 'Jugar', d: 'Empieza la ruta desde el primer salto.' }];
    if (alcanzado() > 1) { l.push({ t: 'Elegir salto', d: 'Empieza desde un salto al que ya has llegado.' }); }
    l.push({ t: 'Opciones', d: 'Dificultad, disparo automático y sonido.' }, { t: 'Cómo se juega', d: 'Controles, objetos y armas.' });
    return l;
  }
  function pasoMenu() {
    var op = opcionesMenu();
    if (menuSel >= op.length) { menuSel = 0; }
    if (E.recien('arriba')) { menuSel = (menuSel + op.length - 1) % op.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % op.length; S.sfx('menu'); }
    if (E.recien('ok')) {
      var o = op[menuSel].t; S.sfx('ok');
      if (o === 'Jugar') { saltoSel = 0; irA('ruta'); }
      else if (o === 'Elegir salto') { saltoSel = alcanzado() - 1; irA('elegir'); }
      else if (o === 'Opciones') { irA('opciones'); }
      else { irA('ayuda'); }
    } else if (E.recien('atras')) { irA('titulo'); S.sfx('menu'); }
    else if (E.recien('salir')) { salir(); }
  }
  function botones(op, y0, sel) {
    op.forEach(function (o, i) {
      var y = y0 + i * 30, s = i === sel;
      ui.fillStyle = s ? 'rgba(14,116,144,0.92)' : 'rgba(2,6,23,0.8)'; ui.fillRect(W / 2 - 100, y, 200, 24);
      ui.fillStyle = s ? '#67e8f9' : '#334155'; ui.fillRect(W / 2 - 100, y, 200, 1); ui.fillRect(W / 2 - 100, y + 23, 200, 1);
      texto(o, W / 2, y + 6, { tam: 10, negrita: true, alin: 'center', color: s ? '#fff' : '#cbd5e1' });
    });
  }
  function dibujaMenu() {
    pintaMenuFondo();
    var op = opcionesMenu();
    texto('GHOSTTRACE', W / 2, 20, { tam: 22, negrita: true, alin: 'center', color: '#e0f2fe' });
    botones(op.map(function (o) { return o.t; }), 66, menuSel);
    texto(op[Math.min(menuSel, op.length - 1)].d, W / 2, 200, { tam: 8, alin: 'center', color: '#e2e8f0' });
    if (guardado.record) { texto('Récord: ' + mil(guardado.record) + (guardado.completado ? ' · Ruta completada ' + guardado.completado + (guardado.completado > 1 ? ' veces' : ' vez') : ''), W / 2, 216, { tam: 7, alin: 'center', color: '#fde68a' }); }
    texto('Arriba / abajo: elegir · A: entrar · B: volver', W / 2, H - 16, { tam: 7.5, alin: 'center', color: '#94a3b8' });
  }

  function pasoElegir() {
    var n = alcanzado();
    if (E.recien('arriba')) { saltoSel = (saltoSel + n - 1) % n; S.sfx('menu'); }
    if (E.recien('abajo')) { saltoSel = (saltoSel + 1) % n; S.sfx('menu'); }
    if (E.recien('ok')) { S.sfx('ok'); irA('ruta'); }
    else if (E.recien('atras')) { irA('menu', 1); S.sfx('menu'); }
  }
  function dibujaElegir() {
    pintaMenuFondo();
    texto('Elegir salto', W / 2, 14, { tam: 15, negrita: true, alin: 'center' });
    botones(GT.SALTOS.slice(0, alcanzado()).map(function (s, i) { return (i + 1) + '. ' + s.nombre; }), 50, saltoSel);
    texto('Si empiezas en un salto avanzado, empiezas con el arma básica.', W / 2, 214, { tam: 7, alin: 'center', color: '#cbd5e1' });
    texto('Arriba / abajo: elegir · A: entrar · B: volver', W / 2, H - 16, { tam: 7.5, alin: 'center', color: '#94a3b8' });
  }

  // la ruta, al estilo de traceroute, antes de cada salto
  var rutaDesde = 'menu';
  function pasoRuta() {
    if (E.recien('ok')) {
      S.sfx('ok');
      if (rutaDesde === 'menu') { empiezaPartida(saltoSel); } else { empiezaSalto(saltoSel); }
      rutaDesde = 'menu';
    } else if (E.recien('atras') && rutaDesde === 'menu') { irA('menu'); S.sfx('menu'); }
  }
  function dibujaRuta() {
    pintaMenuFondo();
    ui.fillStyle = 'rgba(2,6,23,0.92)'; ui.fillRect(50, 24, W - 100, 210);
    ui.fillStyle = '#22d3ee'; ui.fillRect(50, 24, W - 100, 2);
    texto('$ traceroute servidor.ghost', 62, 32, { tam: 8, color: '#4ade80' });
    texto('Ruta del paquete, salto a salto:', 62, 46, { tam: 7, color: '#94a3b8' });
    GT.SALTOS.forEach(function (s, i) {
      var y = 64 + i * 20, hecho = i < saltoSel, actual = i === saltoSel;
      if (actual) { ui.fillStyle = 'rgba(14,116,144,0.5)'; ui.fillRect(58, y - 3, W - 116, 17); }
      var col = hecho ? '#4ade80' : actual ? '#fff' : '#64748b';
      texto(String(i + 1), 66, y, { tam: 8, negrita: true, color: col });
      texto(s.nombre, 84, y, { tam: 8, negrita: actual, color: actual ? s.color : col });
      texto(s.ip, 220, y, { tam: 8, color: col });
      texto(hecho ? s.ms : actual ? (reloj >> 4) % 2 ? '…' : '' : '* * *', 330, y, { tam: 8, color: col });
      texto(hecho ? 'limpio' : actual ? 'aquí' : '', 400, y, { tam: 7, color: hecho ? '#4ade80' : '#fde047' });
    });
    var s0 = GT.SALTOS[saltoSel];
    texto('Al final del salto te espera: ' + s0.nombreJefe, W / 2, 172, { tam: 8, negrita: true, alin: 'center', color: '#fecaca' });
    texto(s0.descJefe, W / 2, 186, { tam: 7, alin: 'center', color: '#cbd5e1' });
    texto('A: ' + (rutaDesde === 'menu' ? 'empezar' : 'continuar la ruta') + (rutaDesde === 'menu' ? ' · B: volver' : ''), W / 2, 212, { tam: 9, negrita: true, alin: 'center' });
  }

  var OPC = ['Dificultad', 'Disparo automático', 'Sonido', 'Volver'];
  function pasoOpciones() {
    if (E.recien('arriba')) { menuSel = (menuSel + OPC.length - 1) % OPC.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % OPC.length; S.sfx('menu'); }
    var cambia = E.recien('ok') ? 1 : E.recien('der') ? 1 : E.recien('izq') ? -1 : 0;
    if (cambia) {
      S.sfx('menu');
      if (menuSel === 0) { guardado.op.dif = (guardado.op.dif + cambia + 3) % 3; }
      else if (menuSel === 1) { guardado.op.auto = !guardado.op.auto; }
      else if (menuSel === 2) { S.ponMudo(!S.mudo()); }
      else if (E.recien('ok')) { guarda(); irA('menu', opcionesMenu().length - 2); return; }
      guarda();
    }
    if (E.recien('atras')) { guarda(); irA('menu', opcionesMenu().length - 2); S.sfx('menu'); }
  }
  function dibujaOpciones() {
    pintaMenuFondo();
    texto('Opciones', W / 2, 16, { tam: 15, negrita: true, alin: 'center' });
    var val = [DIFS[guardado.op.dif].n, guardado.op.auto ? 'sí' : 'no', S.mudo() ? 'no' : 'sí', ''];
    botones(OPC.map(function (o, i) { return val[i] ? o + ': ' + val[i] : o; }), 56, menuSel);
    var d = ['Fácil: balas lentas y 4 de salud. Difícil: más balas y 2 de salud.', 'Dispara solo sin mantener el botón. Cómodo con el mando de la tele.', 'Música y efectos.', ''][menuSel];
    texto(d, W / 2, 190, { tam: 7.5, alin: 'center', color: '#e2e8f0' });
    texto('Izquierda / derecha o A: cambiar · B: volver', W / 2, H - 16, { tam: 7.5, alin: 'center', color: '#94a3b8' });
  }

  function pasoAyuda() { if (E.recien('ok') || E.recien('atras')) { irA('menu', opcionesMenu().length - 1); S.sfx('menu'); } }
  function dibujaAyuda() {
    pintaMenuFondo();
    ui.fillStyle = 'rgba(2,6,23,0.92)'; ui.fillRect(16, 8, W - 32, 240);
    texto('Cómo se juega', W / 2, 13, { tam: 13, negrita: true, alin: 'center' });
    var filas = [
      ['Mover', 'Stick o cruceta', 'Flechas', 'Flechas'],
      ['Disparar (mantener)', 'A · RB · RT', 'Espacio o Z', 'OK'],
      ['Cortafuegos', 'B · LB', 'X', 'Verde'],
      ['Escaneo (bomba)', 'X · Y', 'C o Mayús', 'Rojo'],
      ['Pausa', 'START', 'P o Esc', 'Atrás']
    ];
    texto('Mando', 180, 32, { tam: 7, negrita: true, color: '#67e8f9' }); texto('Teclado', 280, 32, { tam: 7, negrita: true, color: '#67e8f9' }); texto('Tele', 380, 32, { tam: 7, negrita: true, color: '#67e8f9' });
    filas.forEach(function (f, i) { var y = 44 + i * 11; texto(f[0], 28, y, { tam: 7, negrita: true }); texto(f[1], 180, y, { tam: 7, color: '#cbd5e1' }); texto(f[2], 280, y, { tam: 7, color: '#cbd5e1' }); texto(f[3], 380, y, { tam: 7, color: '#cbd5e1' }); });
    var l = [
      ['arma', 'Parche: sube el arma (5 niveles; en el 5 lanzas misiles que persiguen).'],
      ['salud', 'Salud: recupera un punto de integridad.'],
      ['bomba', 'Escaneo: una bomba más (máximo 5).']
    ];
    l.forEach(function (o, i) { ui.drawImage(G.OBJETOS[o[0]], 28, 104 + i * 16, 12, 12); texto(o[1], 46, 106 + i * 16, { tam: 7, color: '#e2e8f0' }); });
    var y = 156;
    ['Cortafuegos: escudo de un segundo y pico que se traga las balas. Cada bala tragada carga la barra morada;', 'al llenarla ganas un escaneo. Después necesita unos segundos para recargarse.',
      'Escaneo: borra todas las balas y daña a todo el malware de la pantalla.',
      'Si te dan pierdes salud y un nivel de arma. Destruye formaciones enteras para que suelten objetos.',
      'Cada salto acaba con un jefe: busca su punto débil (el núcleo) y esquiva sus ataques.'].forEach(function (s) { texto(s, 28, y, { tam: 6.8, color: '#cbd5e1' }); y += 12; });
    texto('A o B: volver', W / 2, H - 14, { tam: 7, alin: 'center', color: '#94a3b8' });
  }

  var OPC_PAUSA = ['Continuar', 'Reiniciar salto', 'Disparo automático', 'Sonido', 'Salir al menú'];
  function pasoPausa() {
    if (E.recien('arriba')) { menuSel = (menuSel + OPC_PAUSA.length - 1) % OPC_PAUSA.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % OPC_PAUSA.length; S.sfx('menu'); }
    if (E.recien('pausa') || E.recien('atras')) { pantalla = 'juego'; return; }
    if (E.recien('ok')) {
      S.sfx('ok');
      if (menuSel === 0) { pantalla = 'juego'; }
      else if (menuSel === 1) { puntos = puntosSalto; jug = nuevoJugador(); empiezaSalto(salto); }
      else if (menuSel === 2) { guardado.op.auto = !guardado.op.auto; guarda(); }
      else if (menuSel === 3) { S.ponMudo(!S.mudo()); }
      else { S.toca('menu'); irA('menu'); }
    }
  }
  function dibujaPausa() {
    dibujaPartida(false); textoPartida();
    modal(W / 2 - 85, 62, 170, 140, S0.color);
    texto('PAUSA', W / 2, 70, { tam: 14, negrita: true, alin: 'center', color: S0.color });
    OPC_PAUSA.forEach(function (o, i) {
      var t = o === 'Sonido' ? 'Sonido: ' + (S.mudo() ? 'no' : 'sí') : o === 'Disparo automático' ? 'Disparo auto: ' + (guardado.op.auto ? 'sí' : 'no') : o;
      texto((i === menuSel ? '> ' : '   ') + t, W / 2 - 62, 96 + i * 19, { tam: 10, negrita: i === menuSel, color: i === menuSel ? '#fde047' : '#e2e8f0' });
    });
  }

  function pasoSuperado() {
    pasoEfectos();
    if (E.recien('ok')) {
      S.sfx('ok');
      if (salto + 1 < GT.SALTOS.length) { saltoSel = salto + 1; rutaDesde = 'partida'; irA('ruta'); S.toca('menu'); }
      else { irA('final'); S.toca('final'); }
    }
  }
  function dibujaSuperado() {
    dibujaPartida(true);
    modal(W / 2 - 120, 40, 240, 180, '#4ade80');
    texto('¡Salto ' + (salto + 1) + ' superado!', W / 2, 50, { tam: 15, negrita: true, alin: 'center', color: '#4ade80' });
    texto(S0.nombre + ' limpio', W / 2, 72, { tam: 8, alin: 'center', color: '#cbd5e1' });
    var l = [['Malware destruido', stats.muertos + ' / ' + stats.total], ['Bonificación por limpieza', '+' + mil(stats.bonusKill)], ['Sin daño', stats.bonus ? '+' + mil(stats.bonus) : 'no'], ['Puntos', mil(puntos)]];
    l.forEach(function (f, i) { texto(f[0], W / 2 - 100, 92 + i * 15, { tam: 8 }); texto(f[1], W / 2 + 100, 92 + i * 15, { tam: 8, negrita: true, alin: 'right', color: '#fde68a' }); });
    if (stats.record) { texto('¡Nuevo récord!', W / 2, 158, { tam: 9, negrita: true, alin: 'center', color: '#fde047' }); }
    texto('A: ' + (salto + 1 < GT.SALTOS.length ? 'siguiente salto' : 'llegar al servidor'), W / 2, 190, { tam: 10, negrita: true, alin: 'center' });
  }

  function pasoGameover() {
    if (E.recien('arriba') || E.recien('abajo')) { menuSel = 1 - menuSel; S.sfx('menu'); }
    if (E.recien('ok')) {
      S.sfx('ok');
      if (menuSel === 0) { puntos = 0; proximaVida = 30000; jug = nuevoJugador(); empiezaSalto(salto); }
      else { irA('menu'); S.toca('menu'); }
    }
  }
  function dibujaGameover() {
    dibujaPartida(false);
    modal(W / 2 - 115, 60, 230, 140, '#f87171');
    texto('Paquete perdido', W / 2, 70, { tam: 16, negrita: true, alin: 'center', color: '#f87171' });
    texto('Llegaste al salto ' + (salto + 1) + ': ' + S0.nombre, W / 2, 94, { tam: 8, alin: 'center', color: '#cbd5e1' });
    texto('Puntos: ' + mil(puntos) + (stats.record ? '  ¡Nuevo récord!' : ''), W / 2, 108, { tam: 9, negrita: true, alin: 'center', color: '#fde68a' });
    ['Continuar en este salto (puntos a 0)', 'Volver al menú'].forEach(function (o, i) {
      texto((i === menuSel ? '> ' : '   ') + o, W / 2 - 95, 136 + i * 18, { tam: 9, negrita: i === menuSel, color: i === menuSel ? '#fde047' : '#e2e8f0' });
    });
  }

  function pasoFinal() { if (E.recien('ok')) { S.sfx('ok'); irA('menu'); S.toca('menu'); } }
  function dibujaFinal() {
    pintaMenuFondo();
    ui.fillStyle = 'rgba(2,6,23,0.9)'; ui.fillRect(50, 30, W - 100, 200);
    ui.fillStyle = '#4ade80'; ui.fillRect(50, 30, W - 100, 2);
    texto('¡Paquete entregado!', W / 2, 42, { tam: 18, negrita: true, alin: 'center', color: '#4ade80' });
    texto('La ruta está limpia de la casa al servidor.', W / 2, 70, { tam: 9, alin: 'center', color: '#e2e8f0' });
    GT.SALTOS.forEach(function (s, i) { texto((i + 1) + '  ' + s.nombre + '  ' + s.ip + '  ' + s.ms + '  limpio', W / 2, 92 + i * 13, { tam: 7.5, alin: 'center', color: '#86efac' }); });
    texto('Puntos: ' + mil(puntos) + (puntos >= guardado.record ? '  ¡Récord!' : ''), W / 2, 166, { tam: 11, negrita: true, alin: 'center', color: '#fde047' });
    texto('Dificultad: ' + dif().n, W / 2, 184, { tam: 8, alin: 'center', color: '#cbd5e1' });
    texto('A: volver al menú', W / 2, 206, { tam: 9, negrita: true, alin: 'center' });
    if (logo.complete && logo.naturalWidth) { ui.drawImage(logo, W / 2 - 9, 236, 18, 18); }
  }

  function salir() { if (/github\.io$/.test(location.hostname)) { location.href = '/GhostJuegos/'; } }

  /* ---------- bucle principal (60 pasos por segundo fijos) ---------- */
  var PASOS = { titulo: pasoTitulo, menu: pasoMenu, elegir: pasoElegir, ruta: pasoRuta, opciones: pasoOpciones, ayuda: pasoAyuda,
    juego: pasoJuego, pausa: pasoPausa, superado: pasoSuperado, gameover: pasoGameover, final: pasoFinal };
  var DIBUJOS = { titulo: dibujaTitulo, menu: dibujaMenu, elegir: dibujaElegir, ruta: dibujaRuta, opciones: dibujaOpciones, ayuda: dibujaAyuda,
    juego: dibujaJuego, pausa: dibujaPausa, superado: dibujaSuperado, gameover: dibujaGameover, final: dibujaFinal };
  function paso() { E.actualiza(); reloj++; PASOS[pantalla](); }
  function dibuja() {
    ui.setTransform(1, 0, 0, 1, 0, 0); ui.clearRect(0, 0, capaUI.width, capaUI.height);
    ui.setTransform(uiEsc, 0, 0, uiEsc, 0, 0);
    var sx = sacude > 0 && pantalla === 'juego' ? (Math.random() * 4 - 2) | 0 : 0, sy = sacude > 0 && pantalla === 'juego' ? (Math.random() * 4 - 2) | 0 : 0;
    ctx.save(); ctx.translate(sx, sy);
    DIBUJOS[pantalla]();
    ctx.restore();
  }
  var ultimo = 0, acumulado = 0, PASO = 1000 / 60;
  function bucle(t) {
    if (!ultimo) { ultimo = t; }
    acumulado += Math.min(t - ultimo, 100); ultimo = t;
    var n = 0;
    while (acumulado >= PASO && n < 4) { paso(); acumulado -= PASO; n++; }
    dibuja();
    requestAnimationFrame(bucle);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && pantalla === 'juego') { pantalla = 'pausa'; menuSel = 0; } });

  // pruebas: ?salto=1..5 empieza ese salto; ?jefe=1 va directo al jefe; ?todo=1 abre todos los saltos
  var ps = parseInt(params.get('salto'), 10);
  if (ps >= 1 && ps <= GT.SALTOS.length) {
    empiezaPartida(ps - 1);
    if (params.get('jefe') === '1') { iOla = oleadas.length; tSalto = S0.duracion + 1; }
  }
  GT.depura = {
    estado: function () { return { pantalla: pantalla, salto: salto, fase: fase, tSalto: tSalto, puntos: puntos, jug: jug && { x: jug.x, y: jug.y, vivo: jug.vivo, salud: jug.salud, vidas: jug.vidas, arma: jug.arma, bombas: jug.bombas, carga: jug.carga, escCd: jug.escCd }, enemigos: enemigos ? enemigos.length : 0, balas: balas ? balas.length : 0, jefe: jefe && { tipo: jefe.tipo, hp: jefe.hp, hpMax: jefe.hpMax, x: jefe.x, y: jefe.y }, stats: stats }; },
    mundo: function () { return { jug: jug, enemigos: enemigos, balas: balas, jefe: jefe, objetos: objetos }; },
    avanza: function (n, antes) { for (var i = 0; i < n; i++) { if (antes) { antes(); } paso(); } dibuja(); },
    empieza: function (i, aJefe) { empiezaPartida(i); if (aJefe) { iOla = oleadas.length; tSalto = S0.duracion + 1; } },
    invencible: function (v) { invencible = !!v; },
    arma: function (n) { jug.arma = n; },
    mide: function (n) { var t = [], i, t0; for (i = 0; i < n; i++) { t0 = performance.now(); dibuja(); t.push(performance.now() - t0); } t.sort(function (a, b) { return a - b; }); return { mediana: t[n >> 1], max: t[n - 1] }; }
  };
  requestAnimationFrame(bucle);
})();
