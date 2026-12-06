/* La guía «EMPIEZA AQUÍ»: pregunta quién eres y qué ordenador tienes, y luego un índice: cada apartado enseña un paso cada vez.
   Se acuerda de por dónde ibas (en este ordenador; si Chrome no deja guardarlo, se vuelve a preguntar).
   La guía entera en papel sale de esta misma página con Guia.imprimir('candela' | 'ellas') (pruebas/preparar-empieza-aqui.py --guia-entera).
   Los PDF «EMPIEZA AQUÍ» de la carpeta son otra cosa: la hoja de cada una, una por ordenador, que dice estos mismos pasos de instalar en corto. */
(function () {
  'use strict';
  const raiz = document.documentElement;
  // Hasta que se sabe qué pantalla toca, no se pinta nada: así no se mueve nada al abrir
  raiz.classList.add('con-js', 'esperando');
  const GUARDA = 'empieza-aqui';
  const NOMBRES = { candela: 'Candela', claudia: 'Claudia', zahara: 'Zahara' };
  const SISTEMAS = ['mac', 'win'];
  const esNombre = q => typeof q === 'string' && Object.prototype.hasOwnProperty.call(NOMBRES, q);
  const grupo = q => (q === 'candela' ? 'candela' : 'ellas');
  const $ = s => document.querySelector(s);
  const $$ = (s, d) => Array.from((d || document).querySelectorAll(s));
  let estado = {};
  // Tras cambiar de pantalla, un momento sin hacer caso a los clics: así un doble clic no se salta un paso
  // ni elige, sin querer, el botón que sale debajo en la pantalla siguiente
  let quieto = 0;
  const pulsa = fn => ev => { if ((ev && ev.detail > 1) || Date.now() < quieto) return; fn(ev); };

  function leer() {
    try { const e = JSON.parse(localStorage.getItem(GUARDA) || '{}'); return e && typeof e === 'object' ? e : {}; } catch (e) { return {}; }
  }
  function guardar() {
    try { localStorage.setItem(GUARDA, JSON.stringify(estado)); } catch (e) { /* sin memoria: la próxima vez se pregunta otra vez */ }
  }
  // Los apartados del índice; «instalar» es el de instalar el cuadro (con «Lo que tenéis que saber» antes y «Los demás días» al final)
  const apartados = () => $$('#indice [data-apartado]').map(b => b.dataset.apartado);
  const esApartado = a => typeof a === 'string' && apartados().includes(a);
  // Los pasos de cada una: Candela, los suyos y los de las tres; Claudia y Zahara, los suyos y los de las tres (de un apartado, o de todos)
  const pasosDe = (dentro, g, ap) => $$('section.paso', dentro).filter(s => (s.dataset.para === 'todas' || s.dataset.para === g) && (!ap || s.dataset.apartado === ap));
  function numerar(dentro, g) {
    $$('#indice [data-apartado]', dentro).forEach(b => {
      const ap = b.dataset.apartado, ps = pasosDe(dentro, g, ap);
      const n = b.querySelector('[data-cuantos]');
      if (n) n.textContent = ps.length === 1 ? '1 paso' : `${ps.length} pasos`;
      ps.forEach((s, i) => {
        const c = s.querySelector('.cuenta');
        c.textContent = `${b.dataset.titulo} · Paso ${i + 1} de ${ps.length}`;
        // Al llegar al paso, el lector de pantalla dice también «Paso N de M»
        if (dentro === document) { c.id = `cuenta-${ap}-${i + 1}`; s.querySelector('h2').setAttribute('aria-describedby', c.id); }
      });
    });
  }
  function ponNombre(dentro, quien) {
    $$('[data-nombre]', dentro).forEach(el => { el.textContent = esNombre(quien) ? NOMBRES[quien] : 'tu nombre'; });
  }
  // Las pantallas, en orden: quién eres, qué ordenador, el índice y los pasos del apartado elegido
  // (el de instalar, con lo que tenéis que saber antes y los demás días al final)
  const INDICE = 2;
  function pantallas() {
    if (!esNombre(estado.quien)) return [$('#quien')];
    const ps = [$('#quien'), $('#ordenador'), $('#indice')];
    if (!esApartado(estado.ap)) return ps;
    const pasos = pasosDe(document, grupo(estado.quien), estado.ap);
    return estado.ap === 'instalar' ? ps.concat([$('#antes')], pasos, [$('#fin')]) : ps.concat(pasos);
  }
  // Lo más lejos que se puede ir con lo contestado
  function tope() {
    if (!esNombre(estado.quien)) return 0;
    if (!SISTEMAS.includes(estado.so)) return 1;
    if (!esApartado(estado.ap)) return INDICE;
    if (estado.ap === 'instalar' && !estado.saber) return INDICE + 1;
    return pantallas().length - 1;
  }
  // En la última pantalla de un apartado, el botón de la derecha vuelve al índice
  const alFinal = n => n > INDICE && n === pantallas().length - 1;
  function alIndice() { estado.ap = undefined; mostrar(INDICE, true); }
  function mostrar(n, enfocar) {
    const ps = pantallas();
    n = Math.max(0, Math.min(Number(n) || 0, tope()));
    estado.en = n;
    guardar();
    const actual = ps[n];
    $$('.pantalla-guia').forEach(s => s.classList.toggle('activa', s === actual));
    const antes = actual.id === 'antes';
    $('.mover').hidden = n === 0;
    $('#atras').hidden = n === 0;
    $('#siguiente').hidden = !actual.classList.contains('paso') && !antes && !alFinal(n);
    $('#siguiente').textContent = antes ? '👍 Entendido' : alFinal(n) ? '📋 Volver al índice' : '✅ Hecho, siguiente';
    $('.cabeza-guia').hidden = n === 0;
    $('#al-indice').hidden = n <= INDICE;
    $$('[data-quien]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.quien === estado.quien)));
    $$('[data-so]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.so === estado.so)));
    if (enfocar) {
      quieto = Date.now() + 450;
      window.scrollTo(0, 0);
      const h = actual.querySelector('h1, h2');
      if (h) h.focus({ preventScroll: true });
    }
  }
  function ponSistema() {
    document.body.classList.remove(...SISTEMAS);
    if (SISTEMAS.includes(estado.so)) document.body.classList.add(estado.so);
  }
  // La dirección del cuadro (paso «Instala el cuadro»), como enlace
  function direccionComoEnlace() {
    $$('.hazlo [data-direccion]').forEach(el => {
      const url = el.textContent.trim();
      if (!/^https:\/\/[^\s<>"]+$/.test(url) || el.closest('a')) return;
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      el.replaceWith(a); a.appendChild(el);
    });
  }

  function empezar() {
    try { prepara(); } finally { raiz.classList.remove('esperando'); }   // si algo fallara, al menos se ve la guía entera
  }
  function prepara() {
    $$('h1, h2').forEach(h => h.setAttribute('tabindex', '-1'));
    direccionComoEnlace();
    // Qué ordenador parece (solo una pista: se pregunta igual)
    const plataforma = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const ua = navigator.userAgent || '';
    const parece = plataforma ? (/^win/i.test(plataforma) ? 'win' : /^mac/i.test(plataforma) ? 'mac' : '')
      : (/Windows NT/.test(ua) ? 'win' : /Macintosh/.test(ua) ? 'mac' : '');
    $$('[data-so]').forEach(b => b.classList.toggle('parece', b.dataset.so === parece));

    $$('[data-quien]').forEach(b => b.addEventListener('click', pulsa(() => {
      if (estado.quien !== b.dataset.quien) estado = { quien: b.dataset.quien, so: estado.so };
      numerar(document, grupo(estado.quien));
      ponNombre(document, estado.quien);
      mostrar(1, true);
    })));
    $$('[data-so]').forEach(b => b.addEventListener('click', pulsa(() => {
      estado.so = b.dataset.so;
      ponSistema();
      mostrar(2, true);
    })));
    $$('#indice [data-apartado]').forEach(b => b.addEventListener('click', pulsa(() => {
      estado.ap = b.dataset.apartado;
      mostrar(INDICE + 1, true);
    })));
    $('#siguiente').addEventListener('click', pulsa(() => {
      if (alFinal(estado.en)) return alIndice();
      if (pantallas()[estado.en].id === 'antes') estado.saber = true;   // «Entendido»
      mostrar(estado.en + 1, true);
    }));
    $('#al-indice').addEventListener('click', pulsa(alIndice));
    $('#atras').addEventListener('click', pulsa(() => mostrar(estado.en - 1, true)));
    $('#de-nuevo').addEventListener('click', pulsa(() => { estado = {}; ponSistema(); mostrar(0, true); }));

    // Por dónde iba (si lo guardado no vale, se empieza de cero)
    const e = leer();
    // Guardado antes de que hubiera índice: sin apartado y ya en los pasos (el índice ocupa ahora su sitio). Sigue en el mismo paso de instalar.
    const deAntes = esNombre(e.quien) && e.ap === undefined && Number.isInteger(e.en) && e.en > INDICE;
    estado = esNombre(e.quien) ? { quien: e.quien, so: SISTEMAS.includes(e.so) ? e.so : undefined, ap: deAntes ? 'instalar' : esApartado(e.ap) ? e.ap : undefined,
      saber: e.saber === true, en: deAntes ? e.en + 1 : e.en } : {};
    if (estado.quien) { numerar(document, grupo(estado.quien)); ponNombre(document, estado.quien); }
    ponSistema();
    mostrar(estado.en || 0, false);
  }

  // Para el papel: la guía entera de una persona, primero la del Mac y después, en otra página, la de Windows
  function imprimir(para) {
    if (para !== 'candela' && para !== 'ellas') throw new Error('Guia.imprimir: «candela» o «ellas»');
    raiz.classList.add('imprimir');
    raiz.classList.remove('esperando');
    document.body.className = '';
    const mac = document.querySelector('main');
    const win = mac.cloneNode(true);
    mac.after(win);
    [[mac, 'mac'], [win, 'win']].forEach(([m, so]) => {
      m.className = so;
      m.dataset.para = para;
      numerar(m, para);
      $$('details', m).forEach(d => { d.open = true; });   // en el papel, «Paso a paso» va siempre abierto
      // En el papel, cada tema del índice (después de instalar) empieza con su nombre: no parece que todo acaba en «¡Ya está!»
      $$('#indice [data-apartado]', m).forEach(b => {
        const ap = b.dataset.apartado;
        const primero = ap === 'instalar' ? null : $$(`section.paso[data-apartado="${ap}"]`, m).find(s => s.dataset.para === 'todas' || s.dataset.para === para);
        if (!primero) return;
        const t = document.createElement('p');
        t.className = 'apartado-papel';
        t.textContent = 'Otro tema: ' + b.dataset.titulo;
        primero.prepend(t);
      });
      ponNombre(m, para === 'candela' ? 'candela' : null);
      $$('[data-para-quien]', m).forEach(el => { el.textContent = para === 'candela' ? 'Para Candela' : 'Para Claudia y Zahara'; });
    });
  }

  window.Guia = { imprimir };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})();
