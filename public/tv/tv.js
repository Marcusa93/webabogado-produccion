/*
 * /tv — pasa las diapositivas del televisor de la oficina (ver src/pages/Tv.tsx).
 * ES5 a propósito: el navegador del televisor (LG webOS) es un Chromium viejo. Nada de let/const, flechas,
 * template strings, fetch ni Promise.
 */
(function () {
  'use strict';
  var SEGUNDOS = 14;
  var RECARGA_MS = 3 * 60 * 60 * 1000;
  var inicio = new Date().getTime();

  var pantalla = document.getElementById('tv');
  if (!pantalla || pantalla.getAttribute('data-iniciada')) return;
  pantalla.setAttribute('data-iniciada', '1');

  var diapos = [];
  var actual = 0;
  var pausa = false;
  var temporizador = null;
  var barras = document.getElementById('tv-barras');

  function tieneClase(el, c) { return (' ' + el.className + ' ').indexOf(' ' + c + ' ') >= 0; }
  function ponerClase(el, c, si) {
    var tiene = tieneClase(el, c);
    if (si && !tiene) el.className = (el.className + ' ' + c).replace(/^\s+/, '');
    if (!si && tiene) el.className = (' ' + el.className + ' ').replace(' ' + c + ' ', ' ').replace(/^\s+|\s+$/g, '');
  }

  function leerDiapos() {
    var todas = pantalla.querySelectorAll('.tv-diapo');
    diapos = [];
    for (var i = 0; i < todas.length; i++) {
      // Una diapositiva sin contenido (las guías, si no hay ninguna) no se muestra.
      if (todas[i].getAttribute('data-id') === 'guias' && !todas[i].querySelector('#tv-guias > *')) continue;
      diapos.push(todas[i]);
    }
  }

  function armarBarras() {
    if (!barras) return;
    barras.innerHTML = '';
    for (var i = 0; i < diapos.length; i++) {
      var b = document.createElement('div');
      b.className = 'tv-barra';
      b.appendChild(document.createElement('span'));
      barras.appendChild(b);
    }
  }

  function pintarBarras() {
    if (!barras) return;
    var lista = barras.children;
    for (var i = 0; i < lista.length; i++) {
      var relleno = lista[i].firstChild;
      ponerClase(lista[i], 'tv-vista', i < actual);
      relleno.style.webkitTransition = 'none';
      relleno.style.transition = 'none';
      relleno.style.width = i < actual ? '100%' : '0';
      if (i === actual) {
        if (pausa) continue;
        void relleno.offsetWidth; // fuerza el reflow para que la transición arranque de cero
        relleno.style.webkitTransition = 'width ' + SEGUNDOS + 's linear';
        relleno.style.transition = 'width ' + SEGUNDOS + 's linear';
        relleno.style.width = '100%';
      }
    }
  }

  function mostrar(n) {
    var total = diapos.length;
    if (!total) return;
    actual = ((n % total) + total) % total;
    // Poner tv-activa a la que entra dispara sus animaciones de entrada. La que ya está activa (la portada al
    // cargar) se deja como está, para que no parpadee.
    for (var i = 0; i < total; i++) ponerClase(diapos[i], 'tv-activa', i === actual);
    ponerClase(pantalla, 'tv-en-portada', diapos[actual].getAttribute('data-id') === 'portada');
    pintarBarras();
    programar();
  }

  function programar() {
    if (temporizador) clearTimeout(temporizador);
    temporizador = null;
    if (pausa) return;
    temporizador = setTimeout(function () {
      var siguiente = (actual + 1) % diapos.length;
      // Al volver a la portada, cada 3 horas, recarga para traer lo nuevo de la web.
      if (siguiente === 0 && new Date().getTime() - inicio > RECARGA_MS) { window.location.reload(); return; }
      mostrar(siguiente);
    }, SEGUNDOS * 1000);
  }

  function alternarPausa() {
    pausa = !pausa;
    ponerClase(pantalla, 'tv-pausada', pausa);
    pintarBarras();
    programar();
  }

  // Hora de Tucumán (UTC-3, sin horario de verano), sin depender de Intl.
  function reloj() {
    var el = document.getElementById('tv-hora');
    if (!el) return;
    var d = new Date();
    var ar = new Date(d.getTime() + d.getTimezoneOffset() * 60000 - 3 * 3600000);
    var h = ar.getHours();
    var m = ar.getMinutes();
    el.innerHTML = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  // Control remoto o teclado: flechas pasan, OK / espacio / play pausan.
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 39 || k === 34 || k === 40) mostrar(actual + 1);
    else if (k === 37 || k === 33 || k === 38) mostrar(actual - 1);
    else if (k === 13 || k === 32 || k === 415 || k === 19 || k === 179) alternarPausa();
    else return;
    if (e.preventDefault) e.preventDefault();
  }, false);

  // Guías de MR System (/api/guias): van primero, hasta 6, sin repetir las que ya están.
  function sumarGuias() {
    var caja = document.getElementById('tv-guias');
    if (!caja || !window.XMLHttpRequest) return;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/guias', true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4 || xhr.status !== 200) return;
      var datos;
      try { datos = JSON.parse(xhr.responseText); } catch (err) { return; }
      var lista = datos && datos.guias;
      if (!lista || !lista.length) return;
      var vistas = {};
      var existentes = caja.children;
      for (var i = 0; i < existentes.length; i++) vistas[existentes[i].getAttribute('data-titulo')] = true;
      var nuevas = [];
      for (var j = 0; j < lista.length; j++) {
        var g = lista[j];
        if (!g || !g.titulo || g.publico === 'colegas' || vistas[g.titulo]) continue;
        nuevas.push(g);
      }
      if (!nuevas.length) return;
      var antes = caja.firstChild;
      for (var n = 0; n < nuevas.length; n++) {
        var t = document.createElement('div');
        t.className = 'tv-tarjeta tv-c3 tv-entra';
        t.setAttribute('data-titulo', nuevas[n].titulo);
        var p1 = document.createElement('p');
        p1.className = 'tv-subtitulo tv-corta3';
        p1.appendChild(document.createTextNode(nuevas[n].titulo));
        var p2 = document.createElement('p');
        p2.className = 'tv-texto tv-corta4';
        p2.appendChild(document.createTextNode(nuevas[n].bajada || ''));
        t.appendChild(p1);
        t.appendChild(p2);
        caja.insertBefore(t, antes);
      }
      while (caja.children.length > 6) caja.removeChild(caja.lastChild);
      for (var k = 0; k < caja.children.length; k++) {
        var ms = (250 + k * 120) + 'ms';
        caja.children[k].style.webkitAnimationDelay = ms;
        caja.children[k].style.animationDelay = ms;
      }
      var id = diapos[actual] && diapos[actual].getAttribute('data-id');
      leerDiapos();
      armarBarras();
      for (var a = 0; a < diapos.length; a++) if (diapos[a].getAttribute('data-id') === id) actual = a;
      pintarBarras();
    };
    xhr.send();
  }

  leerDiapos();
  armarBarras();
  mostrar(0);
  reloj();
  setInterval(reloj, 15000);
  sumarGuias();
})();
