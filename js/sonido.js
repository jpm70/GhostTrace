/* GhostTrace · sonido.js — efectos y música chiptune originales con Web Audio (sin ficheros).
 * Notación de las canciones: corcheas separadas por espacios; '-' alarga la nota anterior, '.' es silencio;
 * en el canal de ruido, k = bombo y x = charles.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GT = window.GT = window.GT || {};
  var CLAVE_MUDO = 'ghosttrace_mudo';
  var ac = null, maestro = null, musica = null, efectos = null, ruido = null;
  var mudo = false;
  try { mudo = localStorage.getItem(CLAVE_MUDO) === '1'; } catch (e) {}

  function init() {
    if (ac) { return true; }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) { return false; }
    try { ac = new C(); } catch (e) { return false; }
    maestro = ac.createGain(); maestro.gain.value = mudo ? 0 : 0.55; maestro.connect(ac.destination);
    musica = ac.createGain(); musica.gain.value = 0.24; musica.connect(maestro);
    efectos = ac.createGain(); efectos.gain.value = 0.6; efectos.connect(maestro);
    var n = Math.floor(ac.sampleRate * 0.8), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
    ruido = buf;
    return true;
  }
  function desbloquea() { if (init() && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} } }
  function activo() { return !!ac && ac.state === 'running'; }

  var BASE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function frec(n) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
    if (!m) { return 440; }
    var s = BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) - 4) * 12;
    return 440 * Math.pow(2, s / 12);
  }
  function nota(dest, tipo, f, t, dur, vol, f2) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) { o.frequency.exponentialRampToValueAtTime(f2, t + dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function golpe(dest, t, dur, vol, corte, tipo) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = ruido; f.type = tipo || 'lowpass'; f.frequency.value = corte || 2000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function arpegio(notas, t, paso, dur, vol, tipo) {
    notas.forEach(function (n, i) { nota(efectos, tipo || 'square', frec(n), t + i * paso, dur, vol); });
  }

  var ultimoDisparo = 0;
  var SFX = {
    disparo: function (t) { if (t - ultimoDisparo < 0.09) { return; } ultimoDisparo = t; nota(efectos, 'square', 1400, t, 0.05, 0.035, 700); },
    impacto: function (t) { golpe(efectos, t, 0.04, 0.08, 4000, 'highpass'); },
    explota: function (t) { golpe(efectos, t, 0.28, 0.32, 1200); nota(efectos, 'triangle', 200, t, 0.2, 0.2, 50); },
    grande: function (t) { golpe(efectos, t, 0.9, 0.55, 700); nota(efectos, 'sawtooth', 140, t, 0.8, 0.22, 30); golpe(efectos, t + 0.15, 0.6, 0.3, 2000, 'bandpass'); },
    dano: function (t) { nota(efectos, 'sawtooth', 300, t, 0.3, 0.25, 60); golpe(efectos, t, 0.25, 0.35, 1500); },
    item: function (t) { arpegio(['E6', 'G6', 'B6', 'E7'], t, 0.04, 0.08, 0.13); },
    arma: function (t) { arpegio(['C5', 'G5', 'C6', 'G6', 'C7'], t, 0.04, 0.1, 0.14); },
    salud: function (t) { arpegio(['G5', 'B5', 'D6', 'G6'], t, 0.06, 0.12, 0.14, 'triangle'); },
    escudo: function (t) { nota(efectos, 'triangle', 300, t, 0.35, 0.22, 900); nota(efectos, 'square', 600, t + 0.05, 0.25, 0.06, 1800); },
    absorbe: function (t) { nota(efectos, 'sine', 1200, t, 0.06, 0.08, 1800); },
    bomba: function (t) { nota(efectos, 'sawtooth', 80, t, 1.1, 0.25, 1600); golpe(efectos, t, 1.2, 0.5, 900); golpe(efectos, t + 0.1, 0.9, 0.3, 4000, 'highpass'); },
    vacio: function (t) { nota(efectos, 'square', 180, t, 0.12, 0.12); },
    alarma: function (t) { for (var i = 0; i < 3; i++) { nota(efectos, 'square', 660, t + i * 0.5, 0.22, 0.12, 440); } },
    vida: function (t) { arpegio(['C6', 'E6', 'G6', 'C7', 'E7'], t, 0.07, 0.14, 0.15); },
    menu: function (t) { nota(efectos, 'square', 880, t, 0.05, 0.1); },
    ok: function (t) { nota(efectos, 'square', 660, t, 0.06, 0.14); nota(efectos, 'square', 1320, t + 0.06, 0.1, 0.14); },
    no: function (t) { nota(efectos, 'square', 200, t, 0.18, 0.15); }
  };
  function sfx(n) { if (activo() && SFX[n]) { SFX[n](ac.currentTime); } }

  var CANCIONES = {
    menu: { bpm: 104, canales: [
      { tipo: 'triangle', vol: 0.22, notas:
        'D5 - - A4 - - F5 -  E5 - - C5 - - A4 -  Bb4 - - F4 - - D5 -  C5 - - - A4 - - - ' +
        'D5 - - A4 - - F5 -  G5 - - E5 - - C#5 -  D5 - - A4 - F4 E4 -  D4 - - - - - . .' },
      { tipo: 'square', vol: 0.05, notas:
        'D3 A3 D4 A3 D3 A3 D4 A3  C3 G3 C4 G3 C3 G3 C4 G3  Bb2 F3 Bb3 F3 Bb2 F3 Bb3 F3  A2 E3 A3 E3 A2 E3 C#4 E3 ' +
        'D3 A3 D4 A3 D3 A3 D4 A3  E3 B3 E4 B3 A2 E3 A3 E3  Bb2 F3 Bb3 F3 A2 E3 A3 E3  D3 A3 D4 A3 D3 . . .' }
    ] },
    salto1: { bpm: 140, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'A4 - C5 - E5 - A5 -  G5 - E5 - C5 - D5 -  E5 - - - D5 C5 B4 -  C5 - - - - - . .  ' +
        'F5 - E5 - D5 - C5 -  B4 - C5 - D5 - E5 -  A5 - G5 - E5 - D5 -  E5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.28, notas:
        'A2 A3 A2 A3 A2 A3 A2 A3  C3 C4 C3 C4 C3 C4 C3 C4  G2 G3 G2 G3 G2 G3 G2 G3  A2 A3 A2 A3 E2 E3 E2 E3 ' +
        'F2 F3 F2 F3 F2 F3 F2 F3  G2 G3 G2 G3 G2 G3 G2 G3  F2 F3 F2 F3 G2 G3 G2 G3  A2 A3 A2 A3 A2 . . .' },
      { tipo: 'ruido', notas: 'k . x . k . x x' }
    ] },
    salto2: { bpm: 150, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'E5 . E5 . G5 - E5 -  D5 - B4 - A4 - B4 -  E5 . E5 . A5 - G5 -  F#5 - - - - - . .  ' +
        'G5 - F#5 - E5 - D5 -  E5 - D5 - B4 - G4 -  A4 - B4 - D5 - F#5 -  E5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.28, notas:
        'E2 . E3 E2 . E3 E2 E3  G2 . G3 G2 . G3 G2 G3  A2 . A3 A2 . A3 A2 A3  B1 . B2 B1 . B2 D2 D3 ' +
        'C2 . C3 C2 . C3 C2 C3  E2 . E3 E2 . E3 E2 E3  D2 . D3 D2 . D3 D2 D3  E2 . E3 E2 E3 . . .' },
      { tipo: 'ruido', notas: 'k x x k x k x x' }
    ] },
    salto3: { bpm: 126, canales: [
      { tipo: 'triangle', vol: 0.2, notas:
        'C5 - - - G4 - - -  Eb5 - - - D5 - C5 -  Bb4 - - - F4 - - -  G4 - - - - - - -  ' +
        'C5 - - - G4 - - -  Eb5 - - - F5 - G5 -  Ab5 - - - G5 - Eb5 -  D5 - - - - - . .' },
      { tipo: 'square', vol: 0.05, notas:
        'C3 G3 C4 Eb4 C4 G3 C3 G3  Ab2 Eb3 Ab3 C4 Ab3 Eb3 Ab2 Eb3  Bb2 F3 Bb3 D4 Bb3 F3 Bb2 F3  G2 D3 G3 B3 G3 D3 G2 D3 ' +
        'C3 G3 C4 Eb4 C4 G3 C3 G3  Ab2 Eb3 Ab3 C4 Ab3 Eb3 Ab2 Eb3  F2 C3 F3 Ab3 F3 C3 F2 C3  G2 D3 G3 B3 G3 . . .' },
      { tipo: 'ruido', notas: 'k . . x k . x .' }
    ] },
    salto4: { bpm: 156, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'B4 D5 F#5 B5 A5 - F#5 -  G5 - E5 - C#5 - E5 -  F#5 - D5 - B4 - D5 -  C#5 - - - - - . .  ' +
        'B4 D5 F#5 B5 C#6 - B5 -  A5 - G5 - F#5 - E5 -  D5 - E5 - F#5 - A5 -  B5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.28, notas:
        'B1 B2 B1 B2 B1 B2 B1 B2  E2 E3 E2 E3 E2 E3 E2 E3  D2 D3 D2 D3 D2 D3 D2 D3  F#2 F#3 F#2 F#3 F#2 F#3 A2 A3 ' +
        'B1 B2 B1 B2 B1 B2 B1 B2  G2 G3 G2 G3 G2 G3 G2 G3  E2 E3 E2 E3 F#2 F#3 F#2 F#3  B1 B2 B1 B2 B1 . . .' },
      { tipo: 'ruido', notas: 'k x k x k k x k' }
    ] },
    salto5: { bpm: 164, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'D5 D5 . D5 F5 . D5 .  C5 C5 . C5 Eb5 . C5 .  Bb4 - D5 - F5 - Bb5 -  A5 - - - - - . .  ' +
        'D5 D5 . D5 F5 . G5 .  Ab5 - G5 - F5 - Eb5 -  D5 - C5 - Bb4 - C5 -  D5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.3, notas:
        'D2 D2 D3 D2 D2 D3 D2 D3  C2 C2 C3 C2 C2 C3 C2 C3  Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2  A1 A1 A2 A1 A1 A2 C#2 E2 ' +
        'D2 D2 D3 D2 D2 D3 D2 D3  F2 F2 F3 F2 Eb2 Eb2 Eb3 Eb2  Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2  D2 D2 D3 D2 D2 . . .' },
      { tipo: 'ruido', notas: 'k x k x x k x x' }
    ] },
    jefe: { bpm: 172, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'E5 . F5 . E5 . Bb4 -  E5 . F5 . G5 - F5 -  E5 . F5 . E5 . Bb4 -  A4 - - - - - . .' },
      { tipo: 'sawtooth', vol: 0.06, notas:
        'E2 E2 E3 E2 F2 F2 F3 F2  E2 E2 E3 E2 G2 G2 G3 G2  E2 E2 E3 E2 F2 F2 F3 F2  Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1' },
      { tipo: 'ruido', notas: 'k x k k x k x x' }
    ] },
    victoria: { bpm: 170, unaVez: true, canales: [
      { tipo: 'square', vol: 0.13, notas: 'G4 C5 E5 G5 - E5 G5 - C6 - - - B5 - C6 - - - . . . .' },
      { tipo: 'triangle', vol: 0.28, notas: 'C3 . G2 . C3 . G2 . F2 . . . G2 . C3 - - - . . . .' }
    ] },
    derrota: { bpm: 110, unaVez: true, canales: [
      { tipo: 'square', vol: 0.12, notas: 'A4 - G#4 - G4 - F#4 - F4 - - - - - . . . .' },
      { tipo: 'triangle', vol: 0.26, notas: 'D3 - C#3 - C3 - B2 - Bb2 - - - - - . . . .' }
    ] },
    final: { bpm: 120, canales: [
      { tipo: 'triangle', vol: 0.22, notas:
        'C5 - E5 - G5 - C6 -  B5 - G5 - E5 - D5 -  A4 - C5 - F5 - A5 -  G5 - - - - - - -  ' +
        'F5 - A5 - C6 - F6 -  E6 - C6 - G5 - E5 -  D5 - F5 - B5 - D6 -  C6 - - - - - . .' },
      { tipo: 'square', vol: 0.05, notas:
        'C3 G3 C4 G3 C3 G3 C4 G3  E3 B3 E4 B3 E3 B3 E4 B3  F3 C4 F4 C4 F3 C4 F4 C4  G3 D4 G4 D4 G3 D4 G4 D4 ' +
        'F3 C4 F4 C4 F3 C4 F4 C4  C3 G3 C4 G3 E3 B3 E4 B3  D3 A3 D4 A3 G3 D4 G4 D4  C3 G3 C4 G3 C3 . . .' }
    ] }
  };

  var actual = null, temporizador = null, proxima = 0;
  function trocea(s) { return s.trim().split(/\s+/); }
  function toca(nombre) {
    if (actual && actual.nombre === nombre) { return; }
    para();
    var c = CANCIONES[nombre]; if (!c) { return; }
    var largo = 0;
    actual = { nombre: nombre, c: c, paso: 0, canales: c.canales.map(function (ch) { var n = trocea(ch.notas); largo = Math.max(largo, n.length); return { tipo: ch.tipo, vol: ch.vol, notas: n }; }) };
    actual.largo = largo;
    proxima = 0;
    temporizador = setInterval(programa, 25);
  }
  function para() { if (temporizador) { clearInterval(temporizador); } temporizador = null; actual = null; }
  function programa() {
    if (!actual || !activo()) { proxima = 0; return; }
    var c = actual.c, dur = 60 / c.bpm / 2;
    if (proxima < ac.currentTime) { proxima = ac.currentTime + 0.05; }
    while (proxima < ac.currentTime + 0.15) {
      var paso = actual.paso;
      actual.canales.forEach(function (ch) {
        var n = ch.notas[paso % ch.notas.length];
        if (n === '.' || n === '-') { return; }
        if (ch.tipo === 'ruido') {
          if (n === 'k') { nota(musica, 'sine', 150, proxima, 0.12, 0.5, 40); }
          else if (n === 'x') { golpe(musica, proxima, 0.04, 0.12, 7000, 'highpass'); }
          return;
        }
        var k = 1; while (k < 16 && ch.notas[(paso + k) % ch.notas.length] === '-') { k++; }
        nota(musica, ch.tipo, frec(n), proxima, dur * k * 0.92, ch.vol);
      });
      actual.paso++;
      proxima += dur;
      if (c.unaVez && actual.paso >= actual.largo) { para(); return; }
    }
  }
  function ponMudo(v) {
    mudo = v;
    try { localStorage.setItem(CLAVE_MUDO, v ? '1' : '0'); } catch (e) {}
    if (maestro) { maestro.gain.value = v ? 0 : 0.55; }
  }

  GT.Sonido = { desbloquea: desbloquea, activo: activo, sfx: sfx, toca: toca, para: para, mudo: function () { return mudo; }, ponMudo: ponMudo, CANCIONES: CANCIONES };
})();
