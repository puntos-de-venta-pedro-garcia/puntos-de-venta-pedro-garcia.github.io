/* Puntos de venta Pedro García en el mundo · la pantalla.
   Fase 1: mirar. Mapa (o listado por países), Tiendas (filtros y orden), Ficha y los PDF.
   Fase 2: lo que se escribe desde el cuadro (cada cosa, un archivo de cambio con quién y cuándo): notas, contactos,
   estrella, por qué dejó de comprar, meter una tienda a mano, volver a mirar, buscar por su Instagram, agentes,
   el listado del CRM y «Cómo buscamos». Nunca se toca la base. */
(function () {
  'use strict';
  const L_ = window.Logica, D_ = window.Dibujos, C_ = window.Carpeta, H_ = window.Hoja;
  const $ = s => document.querySelector(s);
  const esc = t => String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const bird = D_.littleBird;
  const PIN = { cli: 24, enc: 16, mej: 19 };          // en el mapa: pequeños, para que quepan muchos
  const PIN_LISTA = { cli: 40, enc: 24, mej: 30 };    // en la lista: más grandes
  const TIPO = { cli: 'Punto de venta Pedro García', enc: 'Candidata', mej: 'Candidata, de las mejores' };
  const FUENTE = { marca: '🏷️ Puntos de venta de una marca', instagram: '📸 Instagram', shopenauer: '🛍️ Shopenauer', mano: '✋ Metida a mano', web: '🌐 Una web (la lista de tiendas de una marca o de una tienda online)',
    crm: '📋 El listado de clientes del CRM', web_pg: '🌐 La web de Pedro García: su localizador de tiendas' };
  const NOMBRE_CAMPO = { tipo: 'qué es', nombre: 'el nombre', direccion: 'la dirección', ciudad: 'la ciudad', pais: 'el país', lat: 'el sitio en el mapa', lng: 'el sitio en el mapa',
    sitio_exacto: 'el sitio en el mapa', marcas: 'las marcas', instagram: 'el Instagram', telefono: 'el teléfono', correo: 'el correo', quien_manda: 'quién manda',
    vende: 'qué vende', precio_zapato: 'el precio del zapato', precio_de_donde: 'de dónde sale el precio', categoria: 'la categoría', de_las_mejores: 'la estrella', sigue_abierta: 'si sigue abierta', de_donde: 'de dónde salió', que_es: 'qué es', farfetch: 'si vende en Farfetch' };
  // El filtro «Farfetch»: uno solo para el mapa, el listado por países y «Tiendas»
  const FILTRO_FARFETCH = [['todas', 'Todas'], ['si', '🛍 Venden en Farfetch'], ['no', 'No venden en Farfetch']];

  const est = { vista: 'mapa', ver: 'mapa', zonaMapa: 'mundo', paisMapa: 'Todos', zonaLista: 'mundo', paisLista: 'Todos', tipo: 'todas', agente: 'todos', orden: 'mej', ficha: null, volverA: 'lista', farfetch: 'todas' };
  let D = null;          // los datos ya juntados
  let leido = null;      // lo leído de la carpeta (la base y los cambios), para volver a juntar al apuntar algo
  let carpeta = null;    // la carpeta elegida
  let leidoDe = null;    // la carpeta de la que es «leido» (para leer después solo lo que ha cambiado)
  /* ¿Lo que se ve es lo último del Drive? Al abrir, el cuadro enseña al momento la copia guardada en este ordenador
     y mira en Drive si hay algo nuevo: mientras, «comprobando»; luego, «al día». Sin comprobar no se apunta nada. */
  let alDia = false, comprobando = false, faltan = 0;   // faltan: archivos de cambios que Drive aún bajaba al leer
  // «Solo para mirar» (en el ordenador de quien lo preparó): cuadro.html?mirar abre los datos que ha dejado preparados
  // «node programa/comprobar.js para-mirar» en trabajo/para-mirar/datos.js, sin carpeta. Ahí no se apunta nada.
  const EN_LA_WEB = /^https?:$/.test(location.protocol);   // abierto desde su dirección web, no como archivo del ordenador
  // «Solo para mirar» es para abrirlo como archivo, desde la carpeta: desde la web nunca (allí no hay datos que leer)
  const PARA_MIRAR = !EN_LA_WEB && /[?&]mirar(&|=|$)/.test(location.search);
  let mirando = false;
  let fotosEn = 'datos/fotos/', mirandoOtra = false;   // para mirar: de dónde salen las fotos (la carpeta del Drive, si los datos son de allí)
  let mapa = null, capa = null;

  // ── Fechas y números ──
  const NO_SALE = '⚠️ No sale en la web de Pedro García como punto de venta';
  const fechaCorta = L_.fechaCorta;
  const fechaDe = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
  const eur = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  const tempNombre = t => L_.nombreTemporada(t);

  // ── Lo calculado de cada tienda ──
  const forma = t => L_.forma(t);
  // Lo que se calcula de cada tienda se guarda y se reutiliza en cada pantalla, hasta que cambian los datos
  let memo = { compra: new Map(), cerca: new Map() };
  const compra = t => { let c = memo.compra.get(t); if (!c) { c = L_.estadoCompra(t, D.campana); memo.compra.set(t, c); } return c; };
  const dormida = t => !L_.cerrada(t) && compra(t).nivel === 'alarma';   // una cerrada ya no cuenta como «sin comprar»
  const agente = t => L_.agenteDe(t, D.agentes);
  const porId = id => D.tiendas.find(t => t.id === id) || null;
  // Las marcas que se enseñan: las apuntadas; si no hay lista, una tienda de la web vende Pedro García (sale en su web)
  // y de una candidata no se sabe nada (no se inventa)
  const marcasDe = t => (Array.isArray(t.marcas) ? t.marcas : t.tipo === 'candidata' ? [] : ['Pedro García']);
  const listaY = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l.join(''));
  // Un ejemplo de ciudad de cada zona, para decir cómo se le piden candidatas a Claude
  const EJEMPLO = { mundo: 'Milán', ibe: 'Valencia', eur: 'Milán', nam: 'Nueva York', lat: 'Ciudad de México', rus: 'Moscú', asi: 'Tokio', med: 'Dubái', afr: 'Casablanca', oce: 'Sídney' };
  const pideleAClaude = zona => `(«Búscame tiendas como las nuestras en ${EJEMPLO[zona] || 'Milán'}»)`;
  const CLAVE_PG = L_.claveNombre('Pedro García');
  const pildora = m => { const pg = L_.claveNombre(m) === CLAVE_PG; return `<span class="pildora ${pg ? 'pg' : ''}">${esc(pg ? 'Pedro García' : m)}</span>`; };
  // Un enlace de los datos solo se pone si es una dirección web (http o https): nunca «javascript:» ni nada raro
  const enlaceWeb = u => (typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u.trim()) ? u.trim() : '');
  const mapsUrl = t => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([t.nombre, t.direccion, t.ciudad, t.pais].filter(Boolean).join(', '));
  const enZona = (t, zona, pais) => (zona === 'mundo' || t.zona === zona) && (pais === 'Todos' || t.pais === pais);
  const hoy = () => new Date();
  const PASO = { sin: ['○', 'Sin contactar'], con: ['◔', 'Contactada'], int: ['◑', 'Interesada'], vio: ['◕', 'Ha visto la colección'], abi: ['●', 'Cliente abierto'], no: ['⊘', 'No quiere, de momento'] };
  const COMO = { llamada: '📞 Llamada', visita: '🚶 Visita', correo: '✉️ Correo', whatsapp: '💬 WhatsApp', instagram: '📸 Instagram', coleccion: '👟 Colección', feria: '🏛️ Feria' };
  // El dibujo de cada paso: un círculo que se va llenando (se distingue por la forma y el texto, no por el color)
  function sim(e, px) {
    px = px || 16;
    const o = `<svg class="sim" width="${px}" height="${px}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    if (e === 'no') return o + '<path d="M3.2 12.8 12.8 3.2" stroke="currentColor" stroke-width="1.5"/></svg>';
    const f = { sin: 0, con: 0.25, int: 0.5, vio: 0.75, abi: 1 }[e] || 0;
    if (f === 1) return o + '<circle cx="8" cy="8" r="7" fill="currentColor"/></svg>';
    if (!f) return o + '</svg>';
    const a = 2 * Math.PI * f, x = (8 + 7 * Math.sin(a)).toFixed(2), y = (8 - 7 * Math.cos(a)).toFixed(2);
    return o + `<path d="M8 8V1A7 7 0 ${f > 0.5 ? 1 : 0} 1 ${x} ${y}Z" fill="currentColor"/></svg>`;
  }
  const estadoHtml = e => `<span class="estado ${e}">${sim(e, 13)} ${PASO[e][1]}</span>`;
  // «2026-12-11» → 11/12/2026; y al revés, la fecha de hoy para los campos de fecha
  const diaCorto = d => fechaCorta(d);
  const p2 = n => String(n).padStart(2, '0');
  const diaDeHoy = () => { const d = hoy(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const pasada = dia => !!dia && dia < diaDeHoy();
  // La hora de un cambio, en la hora de este ordenador (como el día que da fechaDe)
  const horaDe = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${p2(d.getHours())}:${p2(d.getMinutes())}`; };

  // ════════════════ Quién apunta y cómo se apunta un cambio ════════════════
  const GUARDA_PERSONA = 'puntos-de-venta-pedro-garcia:persona';
  /* Hasta que el cuadro sabe qué enseñar (la copia de este ordenador o «Abrir los datos»), lo de abajo no se ve
     (cuadro.css, «html:not(.listo)»): así, cuando sale la copia, nada salta. Solo en un Chrome que ya guardó la copia;
     si no, se ve al momento. Y si algo fallara, la hoja de estilos lo enseña igual a los 2 s. */
  const GUARDA_HAY_COPIA = 'puntos-de-venta-pedro-garcia:hay-copia';
  const listo = () => document.documentElement.classList.add('listo');
  try { if (!localStorage.getItem(GUARDA_HAY_COPIA)) listo(); } catch (e) { listo(); }
  // Solo los nombres que valen para una carpeta en Windows y en Mac (sin «:», sin espacio ni punto al final…)
  /* Quien tiene la carpeta ahora, antes de pasarla, en ESTE Chrome: lo pone su icono del escritorio, «Puntos de venta Pedro García», con «?dueno=Nombre» en la
     dirección («?dueno=» lo quita). Se guarda en el Chrome y no en la carpeta: al pasar la carpeta, no viaja. */
  const GUARDA_DUENO = 'puntos-de-venta-pedro-garcia:dueno';
  const dueno = (() => {
    try {
      const q = new URLSearchParams(location.search);
      if (q.has('dueno')) { const v = q.get('dueno').trim(); if (v) localStorage.setItem(GUARDA_DUENO, v); else localStorage.removeItem(GUARDA_DUENO); }
      return localStorage.getItem(GUARDA_DUENO) || null;
    } catch (e) { return null; }
  })();
  const personas = () => (D ? L_.quienesApuntan(D.ajustes, dueno, leido ? leido.cambios.map(a => a.persona) : []).filter(C_.nombreQueVale) : []);
  let persona = (() => { try { return localStorage.getItem(GUARDA_PERSONA) || ''; } catch (e) { return ''; } })();
  const quienSoy = () => (personas().includes(persona) ? persona : '');
  // La fecha y hora de ahora, con su zona horaria («2026-12-04T15:30:12.345+01:00»)
  function ahoraIso(d) {
    d = d || new Date();
    const off = -d.getTimezoneOffset(), a = Math.abs(off);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`
      + `${off >= 0 ? '+' : '-'}${p2(Math.floor(a / 60))}:${p2(a % 60)}`;
  }
  const aleatorio = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const idNuevo = base => `${L_.sinTildes(base).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x'}-${Date.now().toString(36)}-${aleatorio()}`;
  class SinPersona extends Error {}
  class Ocupado extends Error {}
  class NoEntra extends Error {}
  class SoloMirar extends Error {}
  let guardando = false;
  /* La fecha del cambio más nuevo ya leído: un cambio nuevo nunca va antes (si el reloj de este ordenador va atrasado).
     Solo cuentan los cambios que entran, y no se sigue una fecha de más de 10 minutos por delante de ahora: un
     ordenador con el reloj adelantado (o un cambio con «2099») no arrastra a todos los que vienen detrás. */
  const ADELANTO_MAX = 10 * 60 * 1000;
  let fechaMax = { de: null, n: -1, ms: 0 };
  function ultimaFechaLeida(malos) {
    if (fechaMax.de !== leido.cambios || fechaMax.n !== leido.cambios.length) {
      const tope = Date.now() + ADELANTO_MAX;
      let ms = 0;
      for (const a of leido.cambios) {
        if (malos.has(a.persona + '/' + a.archivo)) continue;
        try { const f = Date.parse(JSON.parse(L_.sinBom(a.texto)).fecha); if (f > ms && f <= tope) ms = f; } catch (e) { /* roto: ya avisa */ }
      }
      fechaMax = { de: leido.cambios, n: leido.cambios.length, ms };
    }
    return fechaMax.ms;
  }
  /* Apunta un cambio: primero se prueba con los demás (si no entraría, no se escribe y se dice por qué), luego se escribe
     en datos/cambios/<persona>/ y se vuelve a juntar todo. Devuelve el cambio. */
  async function apuntar(que, datos, queDice) {
    if (mirando || PARA_MIRAR) throw new SoloMirar('Solo para mirar: aquí no se apunta nada.');
    const yo = quienSoy();
    if (!yo) { pideQuien(); throw new SinPersona('Antes de apuntar nada, elige arriba quién eres («Apuntas como»).'); }
    // Con la copia de este ordenador sin comprobar, un cambio podría ir contra algo que en Drive ya es distinto
    if (!alDia) throw new SinPersona(comprobando ? 'Espera un momento: el cuadro está mirando lo último del Drive.' : `Antes de apuntar, pulsa «${VOLVER_A_LEER}» arriba: el cuadro mira lo último del Drive.`);
    if (guardando) throw new Ocupado();   // un doble clic: el primero ya está guardando
    guardando = true;
    try { return await apuntarYa(yo, que, datos, queDice); } finally { guardando = false; }
  }
  async function apuntarYa(yo, que, datos, queDice) {
    // Antes de nada, lo que Drive haya bajado desde que se abrió: el cambio se prueba con lo que hay ahora
    // (si otra persona acaba de meter la misma tienda, esta no se mete otra vez)
    // (los que al leer no se pudieron leer, porque Drive aún los bajaba, se vuelven a probar ahora)
    const clave = a => a.persona + '/' + a.archivo;
    const llegados = await C_.cambiosNuevos(carpeta, new Set(leido.cambios.filter(a => !a.error).map(clave)));
    let ahora = D;
    if (llegados.length) {
      const ya = new Set(llegados.map(clave));
      leido.cambios = leido.cambios.filter(a => !(a.error && ya.has(clave(a)))).concat(llegados);
      ahora = L_.juntar(leido.base, leido.cambios);
    }
    const malos = new Set(ahora.avisos.map(a => a.archivo).filter(Boolean));
    const fecha = ahoraIso(new Date(Math.max(Date.now(), ultimaFechaLeida(malos) + 1)));
    const cambio = Object.assign({ formato: 1, id: idNuevo(que), fecha, quien: yo, que }, datos);
    const archivo = `${fecha.slice(0, 19).replace(/:/g, '-')}-${cambio.id}.json`;
    const nuevo = { persona: yo, archivo, texto: JSON.stringify(cambio, null, 1) + '\n' };
    const prueba = L_.juntar(leido.base, leido.cambios.concat([nuevo]));
    const mal = prueba.avisos.find(a => a.archivo === `${yo}/${archivo}`);
    if (mal) { if (llegados.length) datosJuntos(ahora); throw new NoEntra(mal.texto); }
    await C_.escribir(carpeta, yo, archivo, nuevo.texto);
    leido.cambios.push(nuevo);
    datosJuntos(prueba);
    avisar(`✔ Apuntado: ${queDice || 'el cambio'}. Lo ha hecho ${yo}, el ${fechaDe(fecha)} a las ${horaDe(fecha)}. Lo ven todas cuando Drive lo suba.`);
    return cambio;
  }
  // Lo que sale al apuntar (o si no se ha podido)
  function avisar(texto, mal) {
    const el = $('#apunte');
    el.hidden = false;
    el.className = 'apunte' + (mal ? ' mal' : '');
    el.innerHTML = `<span>${esc(texto)}</span><button class="mini" id="apunte-cerrar">Cerrar</button>`;
    $('#apunte-cerrar').onclick = () => { el.hidden = true; };
  }
  // Apunta y vuelve a pintar; si falla, lo dice y no cambia nada
  async function apuntarYPintar(que, datos, queDice, despues) {
    try {
      const c = await apuntar(que, datos, queDice);
      if (despues) despues(c); else repintar();
      return c;
    } catch (e) {
      if (e instanceof Ocupado) return null;
      if (e instanceof SinPersona || e instanceof SoloMirar) { avisar(e.message, true); return null; }
      // Lo que dice Chrome al no poder escribir viene en inglés y con palabras técnicas: se dice con una frase nuestra
      if (e instanceof NoEntra) avisar(`⚠ No se ha guardado: ${e.message.replace(/\.$/, '')}.`, true);
      else avisar('⚠ No se ha guardado: no se ha podido escribir en la carpeta. Si Chrome pregunta por la carpeta, pulsa «Permitir»; si no, pulsa «' + VOLVER_A_LEER + '» y vuelve a probar.', true);
      return null;
    }
  }
  function pideQuien() {
    const q = $('#quien-soy');
    if (q) { q.closest('.quien').classList.add('falta'); q.focus(); }
  }
  function repintar() { const y = window.scrollY; ir(est.vista, y); }

  // «✍ Apuntas como»: lo mismo desde la lista de arriba que desde «🤖 Conectar con Claude»
  function ponerPersona(p) {
    persona = p;
    try { if (persona) localStorage.setItem(GUARDA_PERSONA, persona); else localStorage.removeItem(GUARDA_PERSONA); } catch (er) { /* se elige cada vez */ }
    const s = $('#quien-soy');
    if (s) { s.value = persona; s.closest('.quien').classList.toggle('falta', !persona); }
    $('#apunte').hidden = true;
    repintar();
  }

  // ════════════════ Abrir los datos ════════════════
  // En Windows, Chrome pone «Permitir» a la izquierda y deja marcado «No permitir» (visto en un Windows de verdad el 05/12/2026).
  // En el Mac no se ha visto: allí se dice solo por la palabra. Nunca por el color.
  // («Windows» en userAgentData, «Win32» en navigator.platform; «macOS» o «MacIntel» no empiezan por «win». Si Chrome no dice nada, lo que diga el navegador.)
  const PLATAFORMA = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const EN_WINDOWS = PLATAFORMA ? /^win/i.test(PLATAFORMA) : /Windows NT/.test(navigator.userAgent || '');
  // Mac o Windows, solo si se sabe seguro (si no, «🤖 Conectar con Claude» lo pregunta)
  const SISTEMA = PLATAFORMA ? (/^win/i.test(PLATAFORMA) ? 'win' : /^mac/i.test(PLATAFORMA) ? 'mac' : '')
    : /Windows NT/.test(navigator.userAgent || '') ? 'win' : /Macintosh/.test(navigator.userAgent || '') ? 'mac' : '';
  // Qué botón pulsar cuando Chrome pregunta «¿Permitir que este sitio edite archivos?» (la primera vez); un solo texto para todos los sitios donde se dice.
  // Con la carpeta ya recordada, Chrome pregunta otra cosa («Permitir en todas las visitas»): eso lo dicen SIN_PERMISO y textoAbrir
  const PULSA_PERMITIR = EN_WINDOWS ? '«Permitir» (el botón de la izquierda), no «No permitir» (ese viene marcado)' : 'el botón que dice «Permitir», no el que dice «No permitir»';
  // Dónde pone Drive para ordenador la carpeta en Windows (la letra G es la que pone Drive si está libre)
  const RUTA_WINDOWS = 'G:\\Mi unidad\\Puntos de venta Pedro García';
  // Si no se elige ninguna carpeta (se cierra la ventana de elegir o se pulsa «No permitir»: Chrome no dice cuál de las dos)
  const noSeElige = (que, boton) => `${que} Vuelve a pulsar «${boton}» y, cuando Chrome pregunte «¿Permitir que este sitio edite archivos?», pulsa ${PULSA_PERMITIR}.`;
  // Si con la carpeta recordada Chrome no da el permiso. Tras un «No permitir», puede que Chrome ya no vuelva a preguntar hasta cerrar el cuadro.
  const SIN_PERMISO = 'Chrome no ha dejado abrir la carpeta. Vuelve a pulsar «Abrir los datos» y, cuando Chrome pregunte, pulsa «Permitir»'
    + (EN_LA_WEB ? ' o «Permitir en todas las visitas»' : '') + ', no «No permitir». Si Chrome ya no pregunta nada, cierra el cuadro y vuelve a abrirlo.';
  const LEYENDO = '⏳ Leyendo los datos de tu Drive… (puede tardar unos segundos)';
  const LEYENDO_MUCHO = 'Lleva más de un minuto: cierra el cuadro y vuelve a abrirlo.';
  const VOLVER_A_LEER = '↻ Volver a leer';
  // Los nombres de los botones que cambian de carpeta, una sola vez: los avisos los nombran igual que el botón
  const ELEGIR_OTRA = 'Elegir otra carpeta';
  const USAR_OTRA = 'Usar otra carpeta';
  const NO_SE_ABRE = 'No se ha abierto la carpeta.';
  function textoAbrir(recordada) {
    if (!C_.puede()) return '<p>Este cuadro se abre con <b>Google Chrome</b>. En otro navegador no puede leer la carpeta de los datos.</p>';
    // Abierto desde la web (o instalado como aplicación), Chrome deja dar el permiso para siempre
    if (recordada && EN_LA_WEB) return `<p>Pulsa <b>Abrir los datos</b>. Si Chrome pregunta si dejas que el cuadro use la carpeta <b>«${esc(recordada.name)}»</b>, pulsa <b>Permitir en todas las visitas</b> (o <b>Permitir</b>, si no sale), no «No permitir».</p>`
      + '<p class="nota">Con «Permitir en todas las visitas», las próximas veces el cuadro se abre solo.</p>';
    if (recordada) return `<p>Pulsa <b>Abrir los datos</b>. Si Chrome pregunta si dejas que el cuadro use la carpeta <b>«${esc(recordada.name)}»</b>, pulsa <b>Permitir</b>, no «No permitir».</p>`
      + '<p class="nota">Chrome lo pregunta cada vez que se abre el cuadro: es su manera de cuidar las carpetas del ordenador.</p>';
    const permiso = `<li>Chrome pregunta «¿Permitir que este sitio edite archivos?»: pulsa ${PULSA_PERMITIR}.</li></ol>`;
    const despues = '<p class="nota">Elige esa carpeta, no «Mi unidad» entera: si Chrome pregunta por «Mi unidad», pulsa «No permitir» y vuelve a elegir. Las siguientes veces el cuadro ya se acuerda de la carpeta.</p>';
    // Desde la web, en Windows: la ventana de elegir se abre en «Documentos»; lo más fácil es pegar dónde está la carpeta
    if (EN_LA_WEB && EN_WINDOWS) return '<p>La primera vez hay que decirle al cuadro dónde están sus datos:</p><ol>'
      + `<li>Copia dónde está la carpeta: <span class="ruta"><code>${esc(RUTA_WINDOWS)}</code> <button class="boton claro" id="copiar-ruta">📋 Copiar la dirección de la carpeta</button></span></li>`
      + '<li>Pulsa <b>Abrir los datos</b>.</li>'
      + '<li>En la ventana que sale, abajo, haz clic en la caja <b>Carpeta:</b>, pega la dirección con <b>Ctrl+V</b> y pulsa <b>Seleccionar carpeta</b>.</li>'
      + permiso
      + '<p class="nota">Si en tu ordenador Google Drive tiene otra letra (mírala en el Explorador de archivos: sale como «Google Drive (H:)», por ejemplo), cambia la G por la tuya antes de pulsar «Seleccionar carpeta». '
      + 'Si no funciona, búscala a mano: a la izquierda, <b>Google Drive</b> → <b>Mi unidad</b> → <b>Puntos de venta Pedro García</b>.</p>'
      + despues;
    return '<p>La primera vez hay que decirle al cuadro dónde están sus datos:</p><ol>'
      + '<li>Pulsa <b>Abrir los datos</b>.</li>'
      + '<li>Elige la carpeta <b>Puntos de venta Pedro García</b> ' + (EN_LA_WEB ? '(a la izquierda, <b>Google Drive</b> → doble clic en <b>Mi unidad</b> → un clic en la carpeta)' : '(la misma donde está este cuadro)')
      + ' y pulsa <b>Seleccionar</b> (en Windows, <b>Seleccionar carpeta</b>).</li>'
      + permiso + despues;
  }
  function errorAbrir(t) { const e = $('#abrir-error'); e.hidden = !t; e.textContent = t || ''; }   // el «⚠» lo pone la hoja de estilos
  async function copiarRuta(b) {
    errorAbrir('');
    try { await navigator.clipboard.writeText(RUTA_WINDOWS); b.textContent = '✔ Copiada'; } catch (e) {
      errorAbrir('No se ha podido copiar la dirección: selecciónala con el ratón y pulsa Ctrl+C.');
    }
  }
  /* Mientras se lee la carpeta (en Drive puede tardar unos segundos): se dice, y los botones no se pueden volver a pulsar.
     Si ya se está leyendo, otra lectura no empieza (devuelve null). Si Drive tarda mucho, se dice qué hacer. */
  let leyendoYa = false;
  async function leyendo(fn) {
    if (leyendoYa) return null;
    leyendoYa = true;
    const el = $('#abrir-leyendo');
    const pon = si => {
      el.hidden = !si;
      el.textContent = LEYENDO;
      ['#abrir-datos', '#otra-carpeta', '#releer', '#cambiar-carpeta'].forEach(x => { const b = $(x); if (b) b.disabled = si; });
      const v = $('#releer'); if (v) v.textContent = si ? '⏳ Leyendo…' : VOLVER_A_LEER;
      comprobando = si;
      pintaAlDia();
    };
    pon(true);
    // Si el cuadro ya está abierto (al volver a leer o cambiar de carpeta), lo de «Leyendo» no se ve: se dice arriba
    let avisado = false;
    const mucho = setTimeout(() => { if ($('#v-abrir').hidden) { avisar('⚠ ' + LEYENDO_MUCHO, true); avisado = true; } else el.textContent = LEYENDO + ' ' + LEYENDO_MUCHO; }, 60000);
    try { return await fn(); } finally {
      clearTimeout(mucho); pon(false); leyendoYa = false;
      // Si al final ha leído, el aviso de «más de un minuto» ya no toca: se quita (si no lo ha cambiado otro aviso)
      const a = $('#apunte');
      if (avisado && a && !a.hidden && a.textContent.startsWith('⚠ ' + LEYENDO_MUCHO)) a.hidden = true;
    }
  }
  function pintaAbrir() {
    $('#abrir-texto').innerHTML = textoAbrir(carpeta);
    const cr = $('#copiar-ruta');
    if (cr) cr.onclick = () => copiarRuta(cr);
    $('#abrir-datos').hidden = !C_.puede();
    let otra = $('#otra-carpeta');
    if (carpeta && !otra) {
      $('#abrir-datos').insertAdjacentHTML('afterend', ` <button class="boton claro" id="otra-carpeta">${ELEGIR_OTRA}</button>`);
      otra = $('#otra-carpeta');
      otra.onclick = () => elegirOtra();
    }
    if (otra) otra.hidden = !carpeta;
  }
  async function arranque() {
    $('#logo').innerHTML = D_.logo();
    if (PARA_MIRAR) { listo(); return abrirParaMirar(); }
    // Desde la web, el programa se guarda en el ordenador (sw.js) para que el cuadro se abra sin internet. Los datos, no: siguen en Drive.
    if (EN_LA_WEB && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin copia: se abre igual con internet */ });
    carpeta = C_.puede() ? await C_.recordada() : null;
    pintaAbrir();
    $('#abrir-datos').onclick = () => pulsarAbrir();
    if (!carpeta) { listo(); return; }
    // Al momento, la copia de este ordenador (si es de esta carpeta); luego se mira en Drive lo que ha cambiado
    const c = await C_.copia(carpeta);
    const l = c && C_.desdeCopia(c);
    let p = 'prompt';
    try { p = await C_.permiso(carpeta, false); } catch (e) { /* se abre con el botón */ }
    if (l && !L_.fallaBase(l.base)) {
      leido = l; leidoDe = carpeta; alDia = false;
      comprobando = p === 'granted';   // la copia sale ya con «comprobando el Drive…» (no un instante «sin comprobar»)
      const de = new Date(c.leida_el);
      datosJuntos(L_.juntar(leido.base, leido.cambios), isNaN(de) ? new Date() : de);
      if (est.ficha && !porId(est.ficha)) est.ficha = null;
      $('#v-abrir').hidden = true;
      $('#pestanas').hidden = false;
      ir(est.vista);
    }
    listo();
    if (p === 'granted') return comprobar();
    pintaAlDia();   // con la copia a la vista y sin permiso todavía: «sin comprobar», y el botón de volver a leer lo pide
  }
  /* Mira en Drive lo que ha cambiado (con «pedir», Chrome pregunta por el permiso si hace falta: solo tras pulsar un botón).
     Si falla con la copia a la vista, se queda la copia y se dice; si no, como siempre. */
  async function comprobar(pedir) {
    try {
      if (await C_.permiso(carpeta, !!pedir) !== 'granted') {
        comprobando = false; pintaAlDia();
        if (pedir) avisar(`⚠ Chrome no ha dejado mirar la carpeta. Pulsa «${VOLVER_A_LEER}» y, cuando Chrome pregunte, pulsa «Permitir», no «No permitir». Si Chrome ya no pregunta nada, cierra el cuadro y vuelve a abrirlo.`, true);
        return;
      }
      await leyendo(() => cargar(false));
    } catch (e) {
      comprobando = false;
      if (D && !alDia) { pintaAlDia(true); if (pedir) avisar('⚠ No se ha podido mirar el Drive: ' + ((e && e.message) || 'no se ha podido leer la carpeta.') + ' Lo que ves es la copia de este ordenador.', true); }
      else mostrarFallo(e);
    }
  }
  // El aviso de arriba: «comprobando el Drive…», «al día» o «sin comprobar» (fallo: no se ha podido mirar)
  function pintaAlDia(fallo) {
    const el = $('#al-dia');
    if (!el) return;
    el.textContent = comprobando ? '🔄 comprobando el Drive…' : alDia && faltan ? `⚠ ${plural(faltan, 'archivo aún bajando', 'archivos aún bajando')}: pulsa «${VOLVER_A_LEER}»`
      : alDia ? '✅ al día' : fallo ? '⚠ no se ha podido mirar el Drive' : `⚠ sin comprobar: pulsa «${VOLVER_A_LEER}»`;
    el.title = comprobando ? '' : alDia && faltan ? 'Drive aún está bajando algún cambio a este ordenador: lo que falta no se ve todavía. Espera un poco y vuelve a leer.'
      : alDia ? '' : 'Lo que ves es la copia guardada en este ordenador la última vez. Para apuntar, el cuadro tiene que mirar antes lo último del Drive.';
  }
  async function pulsarAbrir() {
    errorAbrir('');
    try {
      if (carpeta) {
        const p = await C_.permiso(carpeta, true);
        if (p === 'granted') return await leyendo(() => cargar(false));
        return errorAbrir(SIN_PERMISO);
      }
      if (!await elegirYCargar()) errorAbrir(noSeElige(NO_SE_ABRE, 'Abrir los datos'));
    } catch (e) { errorAbrir(e && e.message ? e.message : 'No se ha podido abrir la carpeta.'); }
  }
  // false si no se ha elegido ninguna carpeta (la ventana se cerró o se pulsó «No permitir»): no cambia nada
  async function elegirYCargar() {
    let h;
    try { h = await C_.elegir(); } catch (e) { if (e && e.name === 'AbortError') return false; throw e; }
    const antes = carpeta;
    carpeta = h;
    try { await leyendo(() => cargar(true)); } catch (e) { carpeta = antes; pintaAbrir(); throw e; }
    return true;
  }
  async function elegirOtra() {
    errorAbrir('');
    try { if (!await elegirYCargar()) errorAbrir(noSeElige(NO_SE_ABRE, ELEGIR_OTRA)); } catch (e) { errorAbrir(e && e.message ? e.message : 'No se ha podido abrir la carpeta.'); }
  }
  // ── Solo para mirar ──
  // Los datos preparados se cargan como un script de la carpeta del cuadro (en file:// sí se puede), solo con ?mirar
  function datosParaMirar() {
    return new Promise(res => {
      if (window.DATOS_PARA_MIRAR) return res(window.DATOS_PARA_MIRAR);
      const s = document.createElement('script');
      s.src = 'trabajo/para-mirar/datos.js';
      s.onload = s.onerror = () => res(window.DATOS_PARA_MIRAR || null);
      document.head.appendChild(s);
    });
  }
  async function abrirParaMirar() {
    $('#abrir-datos').hidden = true;   // aquí nunca se abre la carpeta: este cuadro es solo para mirar
    const l = await datosParaMirar();
    try {
      if (!l || !Array.isArray(l.cambios) || L_.fallaBase(l.base)) throw new Error('sin datos');
      mirando = true;
      mirandoOtra = l.de_donde === 'otra';
      if (typeof l.fotos_en === 'string' && /^file:\/\/\S+\/$/.test(l.fotos_en)) fotosEn = l.fotos_en;
      document.body.classList.add('mirar');
      leido = { nombre: l.nombre, base: l.base, cambios: l.cambios, avisos: Array.isArray(l.avisos) ? l.avisos : [] };
      const preparado = new Date(l.preparado_el);
      datosJuntos(L_.juntar(leido.base, leido.cambios), isNaN(preparado) ? new Date() : preparado);
      apagarLoQueEscribe(document.body);
      // Lo que se pinta después (otra pestaña, otra ficha) también sale apagado, y lo que la página vuelva a encender.
      // No hace falta mirar el mapa ni lo que se acaba de apagar: así no se repasa la página dos veces por cada cambio.
      new MutationObserver(ms => {
        if (ms.some(m => (m.type === 'childList' && !(m.target.closest && m.target.closest('.leaflet-container'))) || (m.type === 'attributes' && !m.target.disabled))) apagarLoQueEscribe(document.body);
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
      $('#v-abrir').hidden = true;
      $('#pestanas').hidden = false;
      ir(est.vista);
    } catch (e) {
      mirando = false;
      D = null;
      document.body.classList.remove('mirar');
      ['#pestanas', '#estado-datos', '#tarjetas', '#avisos-datos', ...VISTAS.map(v => '#v-' + v)].forEach(s => { $(s).hidden = true; });
      $('#v-abrir').hidden = false;
      $('#abrir-texto').innerHTML = '<p>👀 <b>Solo para mirar.</b> Los datos no se han podido preparar.</p>'
        + '<p>Cierra esta ventana y díselo a Claude: te lo vuelve a preparar.</p>';
    }
  }
  // Todo lo que apunta algo (botones, casillas y campos de escribir): apagado, con «Solo para mirar».
  // Si se colara alguno, apuntar() tampoco escribe: dice «Solo para mirar». (Lo que solo abre la ficha, los filtros y los PDF siguen encendidos.)
  const ESCRIBE = ['[data-nueva]', '#mirar-lista', '#mirar-lista-si', '#pedir-vencidas', '[data-mirar]', '[data-igbus]', '[data-misma]', '[data-quitar-pedido]',
    '[data-estrella]', '[data-nota-guardar]', '[data-nota-quitar]', '[data-nota-quitar-si]', '#nota-txt', '[data-contacto-quitar]', '[data-contacto-quitar-si]',
    '[data-pq]', '[data-pq-guardar]', '#pq-txt', '[data-apuntar]', '[data-guardar-contacto]', '#form-contacto input', '#form-contacto select', '#form-contacto textarea',
    '[data-alta-ag]', '[data-editar-ag]', '[data-guardar-ag]', '[data-baja-ag]', '[data-baja-si]', '[data-form-ag] input',
    '#lst-archivo', '[data-lst-guardar]', '[data-col]',
    '[data-mr-on]', '[data-mr-quitar]', '[data-mr-quitar-si]', '#mr-nombre', '#mr-ig', '#mr-anadir', '[data-se-quitar]', '[data-se-quitar-si]', '#se-nombre', '#se-anadir',
    '[data-entran]', '[data-regla]', '#nivel', '#form-nueva input', '#form-nueva select', '#form-nueva textarea', '#form-nueva button'].join(',');
  function apagarLoQueEscribe(raiz) {
    raiz.querySelectorAll(ESCRIBE).forEach(x => {
      if (x.disabled && x.classList.contains('solo-mirar')) return;
      x.disabled = true;
      x.classList.add('solo-mirar');
      x.title = 'Solo para mirar';
      if ((x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && /^(text|search|url|email|tel|number|)$/.test(x.getAttribute('type') || ''))) && !x.value) x.placeholder = 'Solo para mirar';
    });
  }
  async function cargar(recordarla) {
    // Lo ya leído de esta misma carpeta (de la copia o de la otra vez): lo que no ha cambiado no se vuelve a leer
    let antes = null;
    try { if (leido && leido.archivos && leidoDe && await leidoDe.isSameEntry(carpeta)) antes = leido.archivos; } catch (e) { /* se lee todo */ }
    const yaSeVe = !!D && !$('#pestanas').hidden;
    const l = await C_.leer(carpeta, antes);
    const falla = L_.fallaBase(l.base);
    if (falla) throw new Error(falla);
    if (recordarla) await C_.recordar(carpeta);
    if (l.igual && yaSeVe && leido) {
      // Nada nuevo en Drive: lo que se ve ya es lo último (no se vuelve a pintar: nada se mueve)
      leido.archivos = l.archivos;
      D.leidoA = new Date();
    } else {
      leido = l;
      datosJuntos(L_.juntar(leido.base, leido.cambios), new Date());
      if (est.ficha && !porId(est.ficha)) est.ficha = null;
      $('#v-abrir').hidden = true;
      $('#pestanas').hidden = false;
      if (yaSeVe) repintar(); else ir(est.vista);
    }
    leidoDe = carpeta;
    alDia = true;
    faltan = l.cambios.filter(a => a.error).length;   // si Drive aún baja algún cambio, se dice (y al apuntar se vuelve a probar)
    pintaEstado();
    despuesDeLeer(l);
  }
  /* Después de leer, sin que se note: se guarda la copia para abrir al momento la próxima vez, y, si quien apunta ha
     pasado de 50 cambios sueltos, se juntan en su diario (Logica.planDelDiario). Si algo falla, no pasa nada: la
     próxima vez se vuelve a probar. Las carpetas de la preparación no se tocan (son historial). Un diario cada vez. */
  let haciendoDiario = false;
  function despuesDeLeer(l) {
    const c = carpeta;
    setTimeout(async () => {
      if (await C_.guardarCopia(c, l)) { try { localStorage.setItem(GUARDA_HAY_COPIA, '1'); } catch (e) { /* se ve al momento, sin esperar */ } }
      const yo = quienSoy();
      const prep = D && D.ajustes && Array.isArray(D.ajustes.de_la_preparacion) ? D.ajustes.de_la_preparacion : [];
      if (!yo || c !== carpeta || prep.includes(yo) || haciendoDiario) return;
      haciendoDiario = true;
      try {
        const plan = L_.planDelDiario(yo, l.cambios.filter(a => a.persona === yo && !a.error), Date.now());
        if (plan.escribir || plan.borrar.length) await C_.hacerDiario(c, yo, plan);
      } catch (e) { /* la próxima vez */ } finally { haciendoDiario = false; }
    }, 0);
  }
  function datosJuntos(j, leidoA) {
    L_.conNombresQueSeVen(j);   // lo de la preparación inicial, con su nombre neutro
    j.avisos = (leido.avisos || []).concat(j.avisos);
    D = Object.assign(j, { campana: j.ajustes.campana_actual, nombre: leido.nombre, leidoA: leidoA || (D && D.leidoA) || new Date(), nCambios: j.leidos });
    memo = { compra: new Map(), cerca: new Map() };
    if (leidoA) olvidarFotos();   // al volver a leer la carpeta, las fotos se vuelven a leer también
    pintaEstado();
  }
  function pintaEstado() {
    const el = $('#estado-datos');
    el.hidden = false;
    const hora = D.leidoA.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const yo = quienSoy();
    if (mirando) {
      el.innerHTML = `<span class="solo-mirar-cab">👀 <b>Solo para mirar</b>: aquí no se apunta nada.</span>`
        + `<span>📁 <b>«${esc(D.nombre)}»</b>${mirandoOtra ? ' (Google Drive)' : ''} · ${plural(D.aplicados, 'cambio apuntado', 'cambios apuntados')}`
        + ` · leído el ${esc(fechaDe(D.leidoA.toISOString()))} a las ${hora}. Para verlo al día, cierra y pídele a Claude que lo vuelva a abrir.</span>`
        + (/[?&]fallo(&|=|$)/.test(location.search) ? `<span class="fallo-mirar">⚠ <b>Hoy no se ha podido leer la carpeta</b>: es lo leído la última vez. Díselo a Claude.</span>` : '');
    } else {
      el.innerHTML = `<span>📁 <b>«${esc(D.nombre)}»</b> · datos del ${esc(fechaCorta(D.ajustes.datos_leidos_el))}`
        + ` · ${plural(D.aplicados, 'cambio apuntado', 'cambios apuntados')} · ${alDia ? 'leída a' : 'copia de'} las ${hora}</span>`
        + `<span class="al-dia" id="al-dia" role="status"></span>`
        + `<button class="mini" id="releer">${VOLVER_A_LEER}</button><button class="mini" id="cambiar-carpeta">${USAR_OTRA}</button><button class="mini" data-conectar="1">🤖 Conectar con Claude</button>`
        + `<label class="quien${yo ? '' : ' falta'}">✍ Apuntas como <select id="quien-soy"><option value="">— elige quién eres —</option>${personas().map(p => `<option ${p === yo ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>`;
      $('#releer').onclick = () => comprobar(true);
      pintaAlDia();
      // Si no se elige otra, sigue la de antes, y se dice por qué
      $('#cambiar-carpeta').onclick = async () => { try { if (!await elegirYCargar()) avisar('⚠ ' + noSeElige('No se ha cambiado la carpeta: sigue la de antes.', USAR_OTRA), true); } catch (e) { mostrarFallo(e); } };
      $('#quien-soy').onchange = e => ponerPersona(e.target.value);
    }
    const av = $('#avisos-datos');
    av.hidden = !D.avisos.length;
    if (!D.avisos.length) av.innerHTML = '';
    if (D.avisos.length) {
      // Lo que no se ha podido leer, y aparte las tiendas que se parecen (no son un fallo: hay que mirarlas)
      const PARECEN = ['se_parece'];
      const malos = D.avisos.filter(a => !PARECEN.includes(a.que) && a.que !== 'ya_es_punto_de_venta' && a.que !== 'quitada'), pare = D.avisos.filter(a => PARECEN.includes(a.que));
      const yaEs = D.avisos.filter(a => a.que === 'ya_es_punto_de_venta');
      const lista = l => `<ul>${l.slice(0, 20).map(a => `<li>${esc(a.texto)}${a.tiendas ? ' ' + a.tiendas.map(id => porId(id)).filter(Boolean).map(t => `<button class="mini" data-ficha="${esc(t.id)}" data-desde="mapa">${esc(t.nombre)}</button>`).join(' ') : ''}</li>`).join('')}</ul>${l.length > 20 ? `<p class="nota">Y ${l.length - 20} más.</p>` : ''}`;
      av.innerHTML = (malos.length ? `⚠ <b>${plural(malos.length, 'cosa de los datos no se ha podido leer', 'cosas de los datos no se han podido leer')}.</b> Lo demás sale bien. Díselo a Claude: «mira los avisos del cuadro».${lista(malos)}` : '')
        + (yaEs.length ? `🐦 <b>${plural(yaEs.length, 'candidata parece', 'candidatas parecen')} ya un punto de venta:</b> no cuentan hasta que alguien diga, en su ficha, si son la misma tienda.${lista(yaEs)}` : '')
        + (pare.length ? `🔎 <b>${plural(pare.length, 'pareja de tiendas se parece', 'parejas de tiendas se parecen')}:</b> puede que sean la misma.${lista(pare)}` : '');
    }
  }
  function mostrarFallo(e) {
    D = null; leido = null;
    ['#pestanas', '#estado-datos', '#apunte', '#tarjetas', '#avisos-datos', ...VISTAS.map(v => '#v-' + v)].forEach(s => { $(s).hidden = true; });
    $('#v-abrir').hidden = false;
    pintaAbrir();
    errorAbrir(e && e.message ? e.message : 'No se han podido leer los datos.');
  }

  // ════════════════ Ir de una pestaña a otra ════════════════
  const VISTAS = ['mapa', 'lista', 'ficha', 'nueva', 'agentes', 'listado', 'buscar', 'claude', 'instr'];
  function ir(v, bajada) {
    est.vista = v;
    document.querySelectorAll('#pestanas button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === v)));
    VISTAS.forEach(k => { $('#v-' + k).hidden = k !== v; });
    $('#tarjetas').hidden = !(v === 'mapa' || v === 'lista');
    if (v === 'mapa' || v === 'lista') tarjetas();
    if (v === 'mapa') vistaMapa();
    if (v === 'lista') vistaLista();
    if (v === 'ficha') vistaFicha();
    if (v === 'nueva') vistaNueva();
    if (v === 'agentes') vistaAgentes();
    if (v === 'listado') vistaListado();
    if (v === 'buscar') vistaBuscar();
    if (v === 'claude') vistaClaude();
    window.scrollTo(0, bajada || 0);
    if (v === 'ficha') { const h = $('#ficha h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  }
  // Al abrir una ficha se apunta por dónde iba la página, para volver al mismo sitio
  function abrirFicha(id, desde) {
    if (est.vista !== 'ficha') est.bajadaVolver = window.scrollY;
    if (est.ficha !== id) est.fotoI = 0;
    est.ficha = id; est.volverA = desde;
    if (mapa) mapa.closePopup();
    ir('ficha');
  }

  function tarjetas() {
    const abiertas = D.tiendas.filter(t => !L_.apartada(t));   // las cerradas y las que ya son un punto de venta no cuentan
    const n = f => abiertas.filter(f).length;
    const paises = new Set(abiertas.map(t => t.pais)).size;
    $('#tarjetas').innerHTML =
      `<button class="tarjeta cli" data-tipo="cli"><div class="n serif">${bird('cli', 38)} ${n(t => t.tipo === 'punto_de_venta')}</div><div class="t">puntos de venta pedro garcía</div></button>`
      + `<button class="tarjeta enc" data-tipo="cand"><div class="n serif">${bird('enc', 26)} ${n(t => t.tipo === 'candidata')}</div><div class="t">candidatas</div></button>`
      + `<button class="tarjeta mej" data-tipo="mej"><div class="n serif">${bird('mej', 30)} ${n(t => t.tipo === 'candidata' && t.de_las_mejores)}</div><div class="t">candidatas, las mejores</div></button>`
      + `<button class="tarjeta pai" data-tipo="todas"><div class="n serif">🌍 ${paises}</div><div class="t">${paises === 1 ? 'país' : 'países'}</div></button>`;
  }

  // ── Los botones de elegir (zona, país, qué son, agente, orden) ──
  function chips(el, opciones, actual, alElegir) {
    el.innerHTML = opciones.map(o => `<button class="chip" aria-pressed="${o[0] === actual}" data-k="${esc(o[0])}">${o[1]}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('.chip'); if (b) alElegir(b.dataset.k); };
  }
  // Buscado: un país con al menos una «fuente ya mirada»; una zona, si tiene algún país buscado
  const buscados = () => L_.paisesBuscados(D.fuentes);
  const zonaBuscada = zona => { const b = buscados(); return [...b].some(p => zona === 'mundo' || D.paises[p] === zona); };
  function chipsZona(el, actual, alElegir) {
    chips(el, L_.ZONAS.map(z => [z[0], esc(z[1]) + (z[0] === 'mundo' || zonaBuscada(z[0]) ? '' : ' ⏳')]), actual, alElegir);
  }
  function chipsPais(el, zona, actual, alElegir) {
    const ps = L_.paisesDe(D.tiendas.filter(t => zona === 'mundo' || t.zona === zona));
    chips(el, [['Todos', 'Todos'], ...ps.map(p => [p, esc(p)])], actual, alElegir);
  }
  function alarma(el, zona, pais) {
    const n = D.tiendas.filter(t => dormida(t) && enZona(t, zona, pais)).length;
    el.hidden = !n;
    if (!n) { el.innerHTML = ''; return; }
    el.innerHTML = `${bird('cli', 26, true)} <span>⚠ <b>${n === 1 ? '1 punto de venta lleva' : n + ' puntos de venta llevan'} más de un año sin comprar.</b> Ya no ${n === 1 ? 'cubre su' : 'cubren su'} zona: se ${n === 1 ? 'puede' : 'pueden'} volver a trabajar, y las tiendas de al lado también.</span> <button class="mini negro" data-dormidos="${esc(zona)}" data-pais="${esc(pais)}">Verlos</button>`;
  }

  // ════════════════ Mapa ════════════════
  function vistaMapa() {
    const paises = est.ver === 'paises';
    document.querySelectorAll('#ver button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ver === est.ver)));
    $('#buscado').innerHTML = textoBuscado();
    chipsZona($('#zonas-mapa'), est.zonaMapa, k => { est.zonaMapa = k; est.paisMapa = 'Todos'; vistaMapa(); });
    chipsPais($('#paises-mapa'), est.zonaMapa, est.paisMapa, k => { est.paisMapa = k; vistaMapa(); });
    chips($('#farfetch-mapa'), FILTRO_FARFETCH, est.farfetch, k => { est.farfetch = k; vistaMapa(); });
    alarma($('#alarma-mapa'), est.zonaMapa, est.paisMapa);
    $('#ver-mapa').hidden = paises;
    $('#por-paises').hidden = !paises;
    if (paises) { $('#sin-buscar').hidden = true; porPaises(); } else pintaMapa();
  }
  function textoBuscado() {
    const ps = [...buscados()].sort((a, b) => a.localeCompare(b, 'es'));
    const cand = ps.length
      ? `✅ <b>Candidatas buscadas en ${plural(ps.length, 'país', 'países')}:</b> ${esc(listaY(ps))} &nbsp;·&nbsp; ⏳ <b>Sin buscar todavía:</b> el resto del mundo`
      : '⏳ <b>Candidatas:</b> todavía sin buscar. Se le piden a Claude cuando queráis.';
    const ult = D.listados[D.listados.length - 1];
    const crm = ult ? ` &nbsp;·&nbsp; 📋 <b>Activos e inactivos según el CRM:</b> ${esc(ult.archivo)}, ${esc(fechaDe(ult.fecha))}` : '';
    const w = L_.webLeida(D, hoy());
    const web = ` (${w.ultima ? `leída el ${esc(fechaCorta(w.ultima))}` : 'sin leer'}${w.toca ? ': ⚠ <b>toca volver a leerla</b>, se le pide a Claude' : ''})`;
    return `<b>Puntos de venta:</b> los clientes de Pasarela y las tiendas que pone la web de Pedro García en todo el mundo${web}${crm} &nbsp;·&nbsp; ${cand}`;
  }
  function leyenda() {
    $('#leyenda').innerHTML =
      `<span>${bird('cli', PIN.cli)} <span><b>Punto de venta Pedro García</b> · Little Bird grande, en negro</span></span>`
      + `<span>${bird('enc', PIN.enc)} <span><b>Candidata</b> · Little Bird pequeño, en blanco</span></span>`
      + `<span>${bird('mej', PIN.mej)} <span><b>Candidata, de las mejores</b> · Little Bird con estrella</span></span>`
      + `<span>${bird('cli', PIN.cli, true)} <span><b>Punto de venta que lleva más de un año sin comprar</b> · Little Bird con el triángulo de aviso «!»</span></span>`;
  }
  let encuadre = '';   // la zona y el país que se encuadraron la última vez: si no cambian, el mapa se queda como estaba
  // Los Little Bird que caen casi encima del tocado (a menos de 14 puntos de pantalla): se puede elegir entre ellos
  function pegados(t, sel) {
    const p = mapa.latLngToContainerPoint([t.lat, t.lng]);
    return sel.filter(o => o === t || mapa.latLngToContainerPoint([o.lat, o.lng]).distanceTo(p) < 14);
  }
  function tocarPin(t, sel) {
    const l = pegados(t, sel);
    if (l.length < 2) return abrirFicha(t.id, 'mapa');
    const nombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
    // La ventanita de Leaflet no deja pasar los clics a la página: cada botón lleva el suyo
    const caja = document.createElement('div');
    caja.className = 'elegir-pin';
    caja.innerHTML = `<b>Aquí hay ${l.length} tiendas juntas.</b> ¿Cuál abres?`
      + l.sort(nombre).map(o => `<button class="item-pais" data-pin="${esc(o.id)}">${bird(forma(o), 18, dormida(o))}<span><b>${esc(o.nombre)}</b> · ${esc(o.ciudad)}</span></button>`).join('');
    caja.querySelectorAll('button').forEach(b => { b.onclick = () => abrirFicha(b.dataset.pin, 'mapa'); });
    L.popup({ maxWidth: 320 }).setLatLng([t.lat, t.lng]).setContent(caja).openOn(mapa);
    const b = caja.querySelector('button');
    if (b) b.focus();
  }
  // La etiqueta sale donde quepa: abajo si el Little Bird está arriba del todo, a un lado si está en un borde
  function colocaEtiqueta(m, s) {
    const tt = m.getTooltip(), p = mapa.latLngToContainerPoint(m.getLatLng()), ancho = mapa.getSize().x;
    const [dir, off] = p.x < 160 ? ['right', [s / 2, 0]] : p.x > ancho - 160 ? ['left', [-s / 2, 0]] : p.y < 210 ? ['bottom', [0, s / 2]] : ['top', [0, -s / 2]];
    tt.options.direction = dir;
    tt.options.offset = L.point(off);
  }
  function pintaMapa() {
    if (!mapa) {
      // La rueda del ratón baja la página; para acercar con la rueda, primero un clic en el mapa
      mapa = L.map('mapa', { worldCopyJump: true, zoomSnap: 0.5, scrollWheelZoom: false }).setView([45, -30], 3);
      mapa.on('click', () => mapa.scrollWheelZoom.enable());
      mapa.on('mouseout', () => mapa.scrollWheelZoom.disable());
      // El zoom de ahora, a la vista en el propio mapa (lo leen las pruebas sin depender de que lleguen las teselas)
      const apuntaZoom = () => { $('#mapa').dataset.zoom = mapa.getZoom(); };
      mapa.on('zoomend', apuntaZoom);
      apuntaZoom();
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Mapa: Esri, HERE, Garmin, © OpenStreetMap' }).addTo(mapa);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }).addTo(mapa);
      capa = L.layerGroup().addTo(mapa);
      leyenda();
    }
    mapa.invalidateSize();
    capa.clearLayers();
    const sel = D.tiendas.filter(t => !L_.apartada(t) && enZona(t, est.zonaMapa, est.paisMapa) && L_.pasaFarfetch(t, est.farfetch));
    for (const t of sel) {
      const f = forma(t), s = PIN[f], al = dormida(t);
      const icono = L.divIcon({ className: 'pin', html: bird(f, s, al), iconSize: [s, s], iconAnchor: [s / 2, s / 2] });
      const m = L.marker([t.lat, t.lng], { icon: icono, zIndexOffset: al ? 1000 : f === 'cli' ? 0 : 500, keyboard: true });
      m.on('mouseover', () => colocaEtiqueta(m, s));   // antes que la etiqueta se abra
      m.addTo(capa)
        .bindTooltip(etiqueta(t), { direction: 'top', offset: [0, -s / 2], opacity: 1 })
        .on('click', () => tocarPin(t, sel));
      const el = m.getElement();
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `${t.nombre}${L_.noSaleEnLaWeb(t) ? ' (no sale en la web de Pedro García)' : ''}${t.farfetch ? ' (vende en Farfetch)' : ''}, ${t.ciudad}: abrir su ficha`);
      el.addEventListener('focus', () => { colocaEtiqueta(m, s); m.openTooltip(); });
      el.addEventListener('blur', () => m.closeTooltip());
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tocarPin(t, sel); } });
    }
    const sb = $('#sin-buscar');
    const zona = L_.ZONAS.find(z => z[0] === est.zonaMapa);
    const clave = est.zonaMapa + '|' + est.paisMapa;
    const encuadrar = clave !== encuadre;
    encuadre = clave;
    if (sel.length) {
      const sitio = est.paisMapa !== 'Todos' ? est.paisMapa : zona[1];
      sb.hidden = est.zonaMapa === 'mundo' || (est.paisMapa !== 'Todos' ? buscados().has(est.paisMapa) : zonaBuscada(est.zonaMapa));
      if (!sb.hidden) sb.innerHTML = `⏳ <b>${esc(sitio)}</b>: aquí salen los puntos de venta Pedro García; las candidatas, todavía sin buscar. Se le pide a Claude cuando queráis ${pideleAClaude(est.zonaMapa)}.`;
      if (encuadrar) {
        const b = L.latLngBounds(sel.map(t => [t.lat, t.lng]));
        // Una zona con uno o dos puntos juntos (África: solo Casablanca) se ve entera, no solo ese punto
        const pocos = Math.abs(b.getNorth() - b.getSouth()) < 5 && Math.abs(b.getEast() - b.getWest()) < 5;
        if (pocos && est.paisMapa === 'Todos' && est.zonaMapa !== 'mundo') moverMapa(() => mapa.fitBounds(zona[2]));
        else moverMapa(() => mapa.fitBounds(b.pad(0.15), { maxZoom: pocos ? 6 : 7 }));
      }
    } else {
      sb.hidden = false;
      sb.innerHTML = `⏳ <b>${esc(zona[1])}</b>: todavía sin buscar. Está preparado: se le pide a Claude cuando queráis ${pideleAClaude(est.zonaMapa)}.`;
      if (encuadrar) moverMapa(() => mapa.fitBounds(zona[2]));
    }
  }
  // Mientras el mapa está acercándose o alejándose, Leaflet no hace caso de otro encuadre: con dos clics seguidos
  // (Italia y enseguida Rusia) se quedaba en Italia. El último encuadre que se pide espera a que el mapa pare.
  let encuadrePendiente = null;
  function moverMapa(fn) {
    if (!mapa._animatingZoom) { fn(); return; }
    if (!encuadrePendiente) mapa.once('zoomend', () => { const f = encuadrePendiente; encuadrePendiente = null; moverMapa(f); });
    encuadrePendiente = fn;
  }
  /* Las marcas de la etiqueta del mapa: primero las de referencia que lleva (en negrita), luego las demás,
     hasta 8, y «y N más». La lista entera está en la ficha. */
  function marcasDeEtiqueta(t) {
    const ref = new Set((t.marcas_de_referencia || []).map(L_.sinTildes)), es = m => ref.has(L_.sinTildes(m));
    const l = t.marcas.filter(es).concat(t.marcas.filter(m => !es(m)));
    return l.slice(0, 8).map(m => (es(m) ? `<b>${esc(m)}</b>` : esc(m))).join(', ') + (l.length > 8 ? ` y ${l.length - 8} más` : '');
  }
  // Lo que sale al poner el puntero encima del Little Bird
  function etiqueta(t) {
    const f = forma(t), c = compra(t);
    let h = `<b>${esc(t.nombre)}</b>${L_.noSaleEnLaWeb(t) ? `<br><span class="no-sale">${NO_SALE}</span>` : ''}${t.farfetch ? '<br><span class="farfetch">🛍 Vende en Farfetch</span>' : ''}<br>${t.origen === 'propia' ? esc(t.direccion) : `${esc(t.ciudad)}, ${esc(t.pais)}`}`;
    if (t.sitio_exacto === false) h += ' <i>(en el centro de la ciudad: falta su dirección exacta)</i>';
    if (c.ultima) {
      h += `<br>Última temporada que compró: <b>${esc(tempNombre(c.ultima))}</b>`;
      if (c.nivel === 'alarma') h += '<br><b>⚠ Lleva más de un año sin comprar</b>';
      else if (c.nivel === 'aviso') h += `<br>No ha comprado el ${esc(tempNombre(D.campana))}`;
    }
    if (f === 'cli') h += `<br><span class="marcas">Vende: ${Array.isArray(t.marcas) ? marcasDeEtiqueta(t) : 'Pedro García (las demás marcas, sin mirar todavía)'}</span>`;
    else {
      h += `<br>${bird(f, 16)} ${TIPO[f]}<br><span class="marcas">Vende: ${Array.isArray(t.marcas) && t.marcas.length ? marcasDeEtiqueta(t) : 'sin mirar todavía'}</span>`;
      if (cercano(t)) h += `<br><span class="marcas">${esc(cercano(t))}</span>`;
    }
    return h;
  }
  // El listado por países: en cada país, sus puntos de venta y sus candidatas
  function porPaises() {
    const sel = D.tiendas.filter(t => !L_.apartada(t) && enZona(t, est.zonaMapa, est.paisMapa) && L_.pasaFarfetch(t, est.farfetch));
    const orden = L_.paisesDe(sel);
    const abiertos = orden.length <= 3;
    const item = t => {
      const c = compra(t);
      return `<button class="item-pais" data-ficha="${esc(t.id)}" data-desde="mapa">${bird(forma(t), 18, c.nivel === 'alarma')}<span><b>${esc(t.nombre)}</b> · ${esc(t.ciudad)}${t.farfetch ? ' · 🛍 Farfetch' : ''}${c.nivel === 'alarma' ? ` · ⚠ lleva ${L_.textoAnios(c.anios)} sin comprar` : ''}</span></button>`;
    };
    const peso = t => (forma(t) === 'mej' ? 0 : 1);
    const nombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
    $('#por-paises').innerHTML = (orden.length
      ? `<p class="nota" style="margin:0 0 8px">${abiertos ? 'Toca una tienda para abrir su ficha.' : 'Toca un país para ver sus tiendas, y una tienda para abrir su ficha.'}</p>`
      : '<div class="caja">Aquí todavía no hay tiendas.</div>')
      + orden.map(p => {
        const l = sel.filter(t => t.pais === p);
        const cli = l.filter(t => t.tipo === 'punto_de_venta').sort((a, b) => dormida(b) - dormida(a) || nombre(a, b));
        const can = l.filter(t => t.tipo === 'candidata').sort((a, b) => peso(a) - peso(b) || nombre(a, b));
        const dor = cli.filter(dormida).length;
        return `<details class="pais" ${abiertos ? 'open' : ''}><summary><b>${esc(p)}</b> · ${plural(cli.length, 'punto de venta', 'puntos de venta')} · ${plural(can.length, 'candidata', 'candidatas')}${dor ? ` · ⚠ ${dor} sin comprar hace más de un año` : ''}</summary>`
          + `<div class="pais-cols"><div><h4>Puntos de venta</h4>${cli.length ? cli.map(item).join('') : '<p class="nota" style="margin:0">Ninguno todavía.</p>'}</div>`
          + `<div><h4>Candidatas</h4>${can.length ? can.map(item).join('') : '<p class="nota" style="margin:0">Todavía sin buscar.</p>'}</div></div></details>`;
      }).join('');
  }

  // ════════════════ Tiendas ════════════════
  function filtradas() {
    const l = L_.filtrar(D.tiendas, { zona: est.zonaLista, pais: est.paisLista, tipo: est.tipo, agente: est.agente, farfetch: est.farfetch }, D.campana, D.agentes);
    return L_.ordenar(l, est.orden);
  }
  function vistaLista() {
    alarma($('#alarma-lista'), est.zonaLista, est.paisLista);
    chipsZona($('#zonas-lista'), est.zonaLista, k => { est.zonaLista = k; est.paisLista = 'Todos'; vistaLista(); });
    chipsPais($('#paises-lista'), est.zonaLista, est.paisLista, k => { est.paisLista = k; vistaLista(); });
    chips($('#tipos'), [['todas', 'Todas'], ['cli', bird('cli', 24) + ' Puntos de venta Pedro García'], ['cand', bird('enc', 18) + ' Todas las candidatas'],
      ['mej', bird('mej', 22) + ' Las mejores candidatas'], ['dor', bird('cli', 20, true) + ' Llevan más de un año sin comprar']], est.tipo, k => { est.tipo = k; vistaLista(); });
    chips($('#agentes-lista'), [['todos', 'Todos'], ...D.agentes.map(a => [a.id, esc(a.nombre)])], est.agente, k => { est.agente = k; vistaLista(); });
    chips($('#farfetch-lista'), FILTRO_FARFETCH, est.farfetch, k => { est.farfetch = k; vistaLista(); });
    chips($('#orden'), [['mej', 'Primero las mejores'], ['pr', 'Zapato más caro'], ['ciu', 'Por ciudad']], est.orden, k => { est.orden = k; vistaLista(); });
    const l = filtradas();
    $('#lista').innerHTML = l.length ? l.map(fila).join('')
      : (est.zonaLista !== 'mundo' && !zonaBuscada(est.zonaLista) && !D.tiendas.some(t => t.zona === est.zonaLista)
        ? `<div class="sin-buscar">⏳ <b>${esc(L_.NOMBRE_ZONA[est.zonaLista])}</b>: todavía sin buscar. Está preparado: se le pide a Claude cuando queráis ${pideleAClaude(est.zonaLista)}.</div>`
        : est.agente !== 'todos' && est.tipo !== 'cli' && est.tipo !== 'dor'
          ? `<p class="nota">${esc((D.agentes.find(a => a.id === est.agente) || {}).nombre || 'Este agente')} todavía no tiene candidatas aquí. En el filtro de agente solo cuentan las candidatas: los puntos de venta son de la marca.</p>`
          : '<p class="nota">No hay tiendas con estos filtros.</p>');
    const b = $('#pdf-lista');
    b.textContent = `🖨️ Sacar el PDF de estas tiendas (${l.length})`;
    b.disabled = !l.length;
    $('#mirar-lista').disabled = !l.length;
    if (!est.pidiendoLista) $('#mirar-nota').innerHTML = '';
  }
  // «Volver a mirar estas tiendas»: primero se pregunta, porque pueden ser muchas
  function pedirMirarLista() {
    const todas = filtradas().filter(t => !L_.apartada(t)), fuera = filtradas().length - todas.length;   // las cerradas y las apartadas no se miran
    if (!todas.length) return;
    const l = todas.filter(t => !pedido(t, 'volver_a_mirar')), ya = todas.length - l.length;
    const yaTxt = (ya ? ` ${ya === 1 ? '1 ya estaba pedida' : ya + ' ya estaban pedidas'}: no se piden otra vez.` : '')
      + (fuera ? ` ${fuera === 1 ? '1 está cerrada o apartada' : fuera + ' están cerradas o apartadas'}: no se piden.` : '');
    if (!l.length) { $('#mirar-nota').innerHTML = `<p class="nota">🔄 Todas las de la lista ya están pedidas a Claude para volver a mirarlas. Salen en «Pedírselo a Claude».</p>`; return; }
    est.pidiendoLista = true;
    $('#mirar-nota').innerHTML = `<div class="aviso-baja">🔄 ¿Pedir a Claude que vuelva a mirar <b>${plural(l.length, 'tienda', 'tiendas')}</b> (las de la lista de arriba)?${yaTxt}`
      + ' <button class="mini negro" id="mirar-lista-si">Sí, pedírselo</button><button class="mini" id="mirar-lista-no">No</button></div>';
    $('#mirar-lista-no').onclick = () => { est.pidiendoLista = false; $('#mirar-nota').innerHTML = ''; };
    $('#mirar-lista-si').onclick = () => {
      est.pidiendoLista = false;
      apuntarYPintar('pedido', { pedido: 'volver_a_mirar', tiendas: l.map(t => t.id) }, `volver a mirar ${plural(l.length, 'tienda', 'tiendas')}`, () => {
        repintar();
        $('#mirar-nota').innerHTML = `<p class="nota">🔄 Pedido a Claude: <b>${plural(l.length, 'tienda', 'tiendas')}</b> para volver a mirar. Salen en «Pedírselo a Claude».</p>`;
      });
    };
  }
  function pildorasDe(t) {
    return (L_.cerrada(t) ? ' <span class="pildora cerr">⊘ cerrada</span>' : '')
      + (L_.descartada(t) ? ' <span class="pildora cerr">✕ descartada</span>' : '')
      + (L_.fueraDeLaWeb(t) ? ' <span class="pildora cerr">⊘ ya no sale en la web de Pedro García</span>' : '')
      + (L_.noSaleEnLaWeb(t) ? ' <span class="pildora aviso">⚠️ no sale en la web de Pedro García</span>' : '')
      + (t.ya_es ? ` <span class="pildora cerr">${t.ya_es.repetida ? '＝ repetida' : t.ya_es.resuelto ? '＝ es un punto de venta' : '⚠ ¿ya es punto de venta?'}</span>` : '') + pildorasDeOrigen(t);
  }
  // Lo que dicen las pastillas, para el lector de pantalla (la fila entera es un botón con su etiqueta)
  const pildorasEnTexto = t => (pildorasDe(t).match(/>[^<]+</g) || []).map(x => x.slice(1, -1).trim()).filter(Boolean).join(', ');
  function pildorasDeOrigen(t) {
    if (t.origen === 'propia') return ' <span class="pildora pg">tienda propia</span>';
    if (t.origen === 'web') return ' <span class="pildora">de la web</span>';
    if (t.origen === 'pasarela') return ' <span class="pildora">de Pasarela</span>' + (t.en_la_web ? ' <span class="pildora">y de la web</span>' : '');
    // «de la web» es siempre la de Pedro García (la fuente «web» de una candidata es otra web: no lleva pastilla)
    const f = t.de_donde && t.de_donde.fuente, y = t.en_la_web ? ' <span class="pildora">y de la web</span>' : '';
    if (f === 'crm') return ' <span class="pildora">del listado del CRM</span>' + y;
    if (f === 'mano') return ' <span class="pildora">metida a mano</span>' + y;
    return t.en_la_web || f === 'web_pg' ? ' <span class="pildora">de la web</span>' : '';
  }
  function fila(t) {
    const f = forma(t), c0 = compra(t);
    const c = L_.cerrada(t) ? { ultima: c0.ultima, nivel: '' } : c0;   // cerrada: lo de comprar ya no cuenta
    let dat, der;
    if (t.origen === 'propia') dat = esc(t.direccion);
    else if (t.origen === 'pasarela') { const p = L_.temporadasConCompra(t); dat = `${esc(t.ciudad)}, ${esc(t.pais)} · ${p ? `compró Pedro García en ${plural(p, 'temporada', 'temporadas')}` : 'aún sin compras de Pedro García'}`; }
    else if (t.tipo === 'punto_de_venta') dat = `${t.direccion ? esc(t.direccion) + ' · ' : ''}${esc(t.ciudad)}, ${esc(t.pais)}`;
    else dat = `${esc(t.ciudad)}, ${esc(t.pais)}${t.vende ? ' · ' + esc(t.vende) : ''}${typeof t.precio_zapato === 'number' ? ' · zapato a ' + eur(t.precio_zapato) : ''}`;
    if (t.farfetch) dat += ' · 🛍 Vende en Farfetch';
    if (t.origen === 'propia') der = 'La tienda de la marca';
    else if (t.tipo === 'candidata') der = '';   // quién la lleva no sale en la lista: está en la ficha y en «Agentes»
    else if (c.ultima) der = `Última temporada que compró: <b>${esc(tempNombre(c.ultima))}</b>${c.nivel === 'alarma' ? '<br><b>⚠ Más de un año sin comprar</b>' : c.nivel === 'aviso' ? `<br>No compró el ${esc(tempNombre(D.campana))}` : ''}`;
    else if (t.de_cliente && porId(t.de_cliente)) der = `Tienda de ${esc(porId(t.de_cliente).nombre)}`;
    else if (t.origen === 'web') der = 'En la web de Pedro García';
    else if (t.abierta) der = `${estadoHtml('abi')}`;
    else der = t.alta ? `La metió ${esc(t.alta.quien)}` : '';
    return `<div class="fila ${f}" data-ficha="${esc(t.id)}" data-desde="lista" tabindex="0" role="button" aria-label="Abrir la ficha de ${esc(t.nombre)}${pildorasEnTexto(t) ? ` (${esc(pildorasEnTexto(t))})` : ''}">
      <div class="que">${bird(f, PIN_LISTA[f], dormida(t))}</div>
      <div><div class="nom serif">${esc(t.nombre)}${pildorasDe(t)}</div><div class="dat">${dat}</div><div>${marcasDe(t).slice(0, 4).map(pildora).join('')}</div></div>
      <div class="der">${TIPO[f]}${der ? '<br>' + der : ''}</div>${cercano(t) ? `<div class="cercano" aria-hidden="true">${esc(cercano(t))}</div>` : ''}</div>`;
  }

  // ════════════════ Ficha ════════════════
  function vistaFicha() {
    const t = est.ficha && porId(est.ficha);
    if (t) setTimeout(() => cargarFotos(t), 0);
    $('#ficha').innerHTML = t ? htmlFicha(t, true)
      : '<div class="vacia"><h2 class="serif" style="margin:0 0 6px;text-transform:uppercase">Ficha</h2><p style="margin:0">Elige una tienda en el <b>mapa</b> o en <b>Tiendas</b> para ver aquí su ficha.</p></div>';
  }
  const FUENTE_FOTO = { google_maps: 'Google Maps', web: 'su web', instagram: 'su Instagram' };
  // En papel, sin el enlace (no se pulsa)
  const pieFoto = (f, papel) => `📷 ${f.que_se_ve ? esc(f.que_se_ve.charAt(0).toUpperCase() + f.que_se_ve.slice(1)) + ' · ' : ''}De ${FUENTE_FOTO[f.de_donde.fuente] || 'internet'} · ${esc(fechaCorta(f.fecha))}`
    + (papel || !enlaceWeb(f.de_donde.enlace) ? '' : ` · <a href="${esc(enlaceWeb(f.de_donde.enlace))}" target="_blank" rel="noopener">ver el original</a>`);
  let pdfConFoto = false;   // el PDF de una ficha lleva su primera foto; el de una lista, no (no se leen 100 fotos)
  function cajaFotos(t) {
    const fs = Array.isArray(t.fotos) ? t.fotos : [];
    if (!fs.length || (enPdf && !pdfConFoto)) return '';
    if (enPdf) { const u = fotosLeidas.get(t.id + '/' + fs[0].archivo); return u ? `<div class="foto con-fotos"><div class="marco grande"><img src="${u}" alt=""></div><div class="pie-foto">${pieFoto(fs[0], true)}</div></div>` : ''; }
    const i0 = est.fotoI < fs.length ? est.fotoI : 0;
    return `<div class="foto con-fotos"><div class="marco grande"><img data-foto-i="${i0}" alt="Foto ${i0 + 1} de ${fs.length} de ${esc(t.nombre)}"><span class="cargando">Cargando la foto…</span></div>`
      + `<div class="pie-foto" id="pie-foto">${pieFoto(fs[i0])}</div>`
      + (fs.length > 1 ? `<div class="peques">${fs.map((f, i) => `<button class="marco peque${i === i0 ? ' activa' : ''}" data-ver-foto="${i}" aria-pressed="${i === i0}" aria-label="Ver en grande la foto ${i + 1}"><img data-foto-i="${i}" alt=""><span class="cargando"></span></button>`).join('')}</div>` : '')
      + '</div>';
  }
  // Las fotos ya leídas de la carpeta: «id/archivo» → dirección de la foto en esta página (o null si no está)
  const fotosLeidas = new Map(), fotosPedidas = new Map();
  function olvidarFotos() {
    fotosLeidas.forEach(u => { if (u) URL.revokeObjectURL(u); });
    fotosLeidas.clear(); fotosPedidas.clear();
  }
  function urlFoto(id, archivo) {
    const k = id + '/' + archivo;
    if (!fotosPedidas.has(k)) {
      // Solo para mirar no hay carpeta: la foto se pide por su dirección, al lado del cuadro
      const pedida = mirando ? fotoSuelta(id, archivo) : C_.foto(carpeta, id, archivo).then(f => (f ? URL.createObjectURL(f) : null));
      fotosPedidas.set(k, pedida.then(u => { fotosLeidas.set(k, u); return u; }, () => { fotosLeidas.set(k, null); return null; }));
    }
    return fotosPedidas.get(k);
  }
  const fotoSuelta = (id, archivo) => new Promise(res => {
    const u = `${fotosEn}${encodeURIComponent(id)}/${encodeURIComponent(archivo)}`, i = new Image();
    i.onload = () => res(u); i.onerror = () => res(null);
    i.src = u;
  });
  function ponerFoto(img, u) {
    const marco = img.closest('.marco'), c = marco && marco.querySelector('.cargando');
    if (u) { img.src = u; if (c) c.textContent = ''; } else { img.removeAttribute('src'); if (c) c.textContent = marco.classList.contains('peque') ? '✖' : 'Foto no encontrada (puede que Drive aún no la haya bajado).'; }
  }
  function cargarFotos(t) {
    (t.fotos || []).forEach((f, i) => urlFoto(t.id, f.archivo).then(u => {
      if (est.vista !== 'ficha' || est.ficha !== t.id) return;
      document.querySelectorAll(`#ficha img[data-foto-i="${i}"]`).forEach(img => ponerFoto(img, u));
    }));
  }
  function verFoto(t, i) {
    const f = (t.fotos || [])[i];
    if (!f) return;
    est.fotoI = i;
    const g = $('#ficha .marco.grande img');
    g.dataset.fotoI = i; g.alt = `Foto ${i + 1} de ${t.fotos.length} de ${t.nombre}`;
    const k = t.id + '/' + f.archivo;
    if (fotosLeidas.has(k)) ponerFoto(g, fotosLeidas.get(k)); else { g.removeAttribute('src'); urlFoto(t.id, f.archivo).then(u => { if (g.dataset.fotoI === String(i)) ponerFoto(g, u); }); }
    $('#pie-foto').innerHTML = pieFoto(f);
    document.querySelectorAll('#ficha .marco.peque').forEach(b => { const on = b.dataset.verFoto === String(i); b.classList.toggle('activa', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function cabeza(t, foto, tipoTexto) {
    const f = forma(t);
    const n = Array.isArray(t.fotos) ? t.fotos.length : 0;
    const txt = n ? `Tiene ${plural(n, 'foto', 'fotos')} en el cuadro<br>(se ven en su ficha)` : foto;
    return `<div class="arriba">${cajaFotos(t) || `<div class="foto">${D_.tienda()}<div>📷 ${txt}</div></div>`}<div class="cuerpo">`
      + `<h2 class="serif">${esc(t.nombre)}</h2>`
      + (L_.noSaleEnLaWeb(t) ? `<p class="no-sale">${NO_SALE}${/^https:\/\//.test(t.prueba || '') ? `<span class="no-pdf"> · <a href="${esc(t.prueba)}" target="_blank" rel="noopener">dónde lo vende, en su web</a></span>` : ''}</p>` : '')
      + (t.farfetch ? `<p class="farfetch">🛍 Vende en Farfetch<span class="no-pdf"> · <a href="${esc(t.farfetch.enlace)}" target="_blank" rel="noopener">la lista de Farfetch donde sale</a></span></p>` : '')
      + `<span class="tipo ${f}">${bird(f, f === 'cli' ? 24 : 20)} ${tipoTexto || TIPO[f]}</span>`;
  }
  const enMaps = t => `<br><a class="en-maps" href="${esc(mapsUrl(t))}" target="_blank" rel="noopener">ver en Google Maps</a>`;
  const pedido = (t, que) => t.pedidos.find(p => p.pedido === que) || null;
  const VOLVER = { mapa: 'Volver al mapa', lista: 'Volver a la lista', agentes: 'Volver a «Agentes»', claude: 'Volver a «Pedírselo a Claude»', buscar: 'Volver a «Cómo buscamos»', listado: 'Volver al listado de clientes' };
  /* ¿Ya se mira su Instagram? Si es de los que Claude mira siempre («Cómo buscamos» ④: los mejores puntos de venta,
     que son los activos con Instagram (L_.mejoresPuntosDeVenta), y las cuentas de la lista), o si ya está en «Fuentes ya miradas».
     Devuelve null, {siempre: texto} o {mirada: {fecha, quien, en_marcha}, puede: si ya pasaron los meses de volver a mirar}. */
  function instagramYaMirado(t) {
    const ig = L_.cuentaIg(t.instagram);
    const k = compra(t);
    if (t.tipo === 'punto_de_venta' && ig && k.nivel !== 'alarma') return { siempre: 'Es de los mejores puntos de venta (sigue activo): Claude ya mira su Instagram siempre («Cómo buscamos» ④).' };
    const cuenta = ig && D.reglas.cuentas.find(c => L_.cuentaIg(c.instagram) === ig);
    if (cuenta) return { siempre: `Su Instagram ya está en la lista de «Cómo buscamos» ④ (${cuenta.nombre}): Claude lo mira siempre.` };
    const vistas = D.fuentes.filter(f => ig && (f.tipo === 'instagram' || /instagram/i.test(f.cuenta)) && L_.cuentaIg(f.cuenta) === ig).map(f => ({ fecha: f.fecha, quien: f.quien, en_marcha: f.en_marcha }));
    if (t.instagram_mirado) vistas.push({ fecha: t.instagram_mirado.fecha, quien: t.instagram_mirado.quien, en_marcha: false });
    if (!vistas.length) return null;
    const u = vistas.sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha))[0];
    const meses = D.reglas.volver_a_mirar_meses;
    return { mirada: u, puede: !u.en_marcha && !!meses && L_.pasaronMeses(u.fecha, meses, hoy()) };
  }
  function botonIg(t, ig) {
    if (ig) return `<button class="boton claro" data-igbus="1" disabled>📸 Ya está pedido: buscar por su Instagram</button>`;
    const y = instagramYaMirado(t);
    if (!y) return '<button class="boton claro" data-igbus="1">📸 Buscar tiendas por su Instagram</button>';
    if (y.siempre) return '<button class="boton claro" data-igbus="1" disabled>📸 Su Instagram ya se mira siempre</button>';
    const cuando = `${fechaDe(y.mirada.fecha)} por ${y.mirada.quien}`;
    if (y.mirada.en_marcha) return `<button class="boton claro" data-igbus="1" disabled>📸 Mirándolo ahora (desde el ${esc(cuando)})</button>`;
    return y.puede ? `<button class="boton claro" data-igbus="1">📸 Buscar otra vez por su Instagram (mirado el ${esc(cuando)})</button>`
      : `<button class="boton claro" data-igbus="1" disabled>📸 Ya mirado el ${esc(cuando)}</button>`;
  }
  // Debajo de los botones: por qué el de Instagram no se puede pulsar
  function notaIg(t) {
    if (pedido(t, 'buscar_por_instagram')) return '';
    const y = instagramYaMirado(t);
    if (!y) return '';
    if (y.siempre) return `<p class="nota no-pdf ig-nota">📸 ${esc(y.siempre)}</p>`;
    if (y.mirada.en_marcha || y.puede) return '';
    return `<p class="nota no-pdf ig-nota">📸 Su Instagram ya está en «Fuentes ya miradas». Se puede pedir otra vez cuando pasen ${plural(D.reglas.volver_a_mirar_meses, 'mes', 'meses')} (lo dice «Cómo buscamos» ⑤).</p>`;
  }
  function botones(t, conBotones) {
    if (!conBotones) return '';
    const mirar = pedido(t, 'volver_a_mirar'), ig = pedido(t, 'buscar_por_instagram');
    return '<div class="botones">'
      + `<button class="boton claro" data-mirar="1" ${mirar ? 'disabled' : ''}>🔄 ${mirar ? 'Ya está pedido: volver a mirarla' : 'Volver a mirar esta tienda'}</button>`
      + botonIg(t, ig)
      + (t.tipo === 'candidata' ? `<button class="boton claro" data-estrella="1">${t.de_las_mejores ? bird('enc', 20) + ' Quitarle la estrella' : bird('mej', 20) + ' Ponerle la estrella: de las mejores'}</button>` : '')
      + `<button class="boton" data-pdf-ficha="${esc(t.id)}">🖨️ Sacar el PDF de esta ficha</button>`
      + `<button class="boton claro" data-volver="1">← ${VOLVER[est.volverA] || 'Volver a la lista'}</button></div>`
      + notaIg(t) + cajaIg(t);
  }
  // El pedido de «Buscar tiendas por su Instagram», debajo de los botones (también en el PDF)
  function cajaIg(t) {
    const p = pedido(t, 'buscar_por_instagram'), m = t.instagram_mirado;
    if (p) {
      const nivel = D.referencia.precio_minimo ? eur(D.referencia.precio_minimo) + ' o más' : 'el precio mínimo';
      return `<div class="ig-pedido">📸 <b>Pedido a Claude</b> el ${esc(fechaDe(p.fecha))} por ${esc(p.quien)}: mirar en el Instagram de <b>${esc(t.nombre)}</b>${t.instagram ? ` (${esc(t.instagram)})` : ' (si no se sabe su Instagram, Claude lo busca primero)'} a quién sigue y quién le sigue, quedarse con las boutiques, ver sus marcas y comprobar el nivel (${nivel}). Lo hace despacio y solo mirando. Las que entren salen en el mapa como candidatas, y esta búsqueda se apunta en «Cómo buscamos → Fuentes ya miradas». No vuelve a mirar la propia tienda: eso es «Volver a mirar».`
        + ` <button class="mini no-pdf" data-quitar-pedido="buscar_por_instagram">Quitar el pedido</button></div>`;
    }
    if (m) return `<div class="ig-pedido">📸 Claude miró su Instagram el ${esc(fechaDe(m.fecha))} (${esc(m.quien)}).${m.lo_que_cambio.length ? m.lo_que_cambio.map(x => `<br>· ${esc(x)}`).join('') : ''}</div>`;
    return '';
  }
  // Volver a mirar: cuándo se miró, qué cambió y si está pedido
  function cajaMirada(t) {
    const p = pedido(t, 'volver_a_mirar'), m = t.mirada;
    let h = '<div class="caja ancha mirada"><h3>🔄 Volver a mirar esta tienda</h3>';
    if (m) h += `<p style="margin:0">Mirada por última vez el <b>${esc(fechaDe(m.fecha))}</b> (${esc(m.quien)}).</p>`
      + (m.lo_que_cambio.length ? `<div class="cambios"><b>Lo que cambió al volver a mirarla:</b>${m.lo_que_cambio.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : '<p class="nota" style="margin:4px 0 0">No había cambiado nada.</p>');
    else if (t.origen === 'pasarela') h += '<p style="margin:0">Sus marcas salen de su ficha de Pasarela. Nadie ha vuelto a mirar su web ni su Instagram.</p>';
    else if (t.alta) h += `<p style="margin:0">Mirada al meterla en el cuadro, el <b>${esc(fechaDe(t.alta.fecha))}</b>.</p>`;
    else h += `<p style="margin:0">Leída el <b>${esc(fechaCorta(t.leida_el))}</b>. Nadie ha vuelto a mirarla.</p>`;
    const meses = D.reglas.volver_a_mirar_meses, ult = L_.ultimaMirada(t);
    if (!p && t.tipo === 'candidata' && !L_.apartada(t) && ult && L_.pasaronMeses(ult, meses, hoy())) h += `<p class="pend">⚠ Hace más de ${plural(meses, 'mes', 'meses')} que no se mira: toca volver a mirarla.</p>`;
    h += p ? `<p class="pend">🔄 <b>Pedido a Claude</b> el ${esc(fechaDe(p.fecha))} por ${esc(p.quien)}. Cuando acabe, aquí sale lo que ha cambiado. <button class="mini no-pdf" data-quitar-pedido="volver_a_mirar">Quitar el pedido</button></p>`
      : '<p class="nota no-pdf" style="margin-bottom:0">Con el botón «Volver a mirar esta tienda», Claude repite la investigación de la propia tienda: si sigue abierta (Google Maps), qué marcas lleva ahora y si alguna ya no existe (su web, lo que publica en Instagram y Shopenauer), quién manda, la dirección y las fotos. No mira a quién sigue ni quién le sigue: eso es «📸 Buscar tiendas por su Instagram».</p>';
    return h + '</div>';
  }
  // Las notas: las de los datos y las que apunta cada una
  function cajaNotas(t) {
    const ns = t.notas.slice().reverse();
    const l = enPdf ? ns.slice(0, 5) : ns;
    const deLosDatos = t.nota ? `<p style="margin:3px 0">📝 ${esc(t.nota)} <span class="nota">(de los datos)</span></p>` : '';
    if (enPdf && !deLosDatos && !l.length) return '';
    const una = n => {
      const quitando = est.quitando === 'nota:' + n.quien + '/' + n.id;
      return `<div class="una"><span>${esc(n.texto)}<br><span class="nota">${esc(n.quien)}, ${esc(fechaDe(n.fecha))}</span></span>`
        + (quitando ? `<span class="no-pdf">¿Quitar esta nota? <button class="mini negro" data-nota-quitar-si="${esc(n.id)}" data-de="${esc(n.quien)}">Sí, quitarla</button> <button class="mini" data-quitar-no="1">No</button></span>`
          : `<button class="mini no-pdf" data-nota-quitar="${esc(n.id)}" data-de="${esc(n.quien)}">✕ Quitar</button>`) + '</div>';
    };
    return `<div class="caja ancha notas"><h3>Notas</h3>${deLosDatos}${l.map(una).join('')}`
      + (ns.length > l.length ? `<p class="nota">Y ${plural(ns.length - l.length, 'nota más', 'notas más')}: se ven en el cuadro.</p>` : '')
      + (!deLosDatos && !ns.length ? '<p class="nota" style="margin:0">Sin notas todavía.</p>' : '')
      + '<div class="no-pdf"><textarea id="nota-txt" aria-label="Nota nueva" placeholder="Escribe aquí una nota…"></textarea><button class="mini negro" data-nota-guardar="1">＋ Guardar la nota</button></div></div>';
  }
  // Lo que se apunta en todas las fichas
  const cajasDeAbajo = t => cajaNotas(t) + cajaMirada(t);
  /* Los textos que escribe Claude, en llano: sin rutas de archivo («busqueda/precios.json» → «lista de la búsqueda»)
     ni nombres de campo («quien_manda» → «quién manda») */
  function llano(s) {
    return String(s)
      .replace(/\b[\w.-]+(?:\/[\w.-]+)+\.(?:json|csv|xlsx|md|txt)\b/g, 'lista de la búsqueda')
      .replace(/\b[a-z]+(?:_[a-z]+)+\b/g, k => (NOMBRE_CAMPO[k] || k.replace(/_/g, ' ')).replace(/^(el|la|los|las) /, ''));
  }
  function cajaCambios(t) {
    const todos = (t.cambios || []).slice().reverse();
    if (!todos.length && !t.alta) return '';
    const l = enPdf ? todos.slice(0, 6) : todos;
    const items = l.map(c => `<p style="margin:3px 0">${esc(fechaDe(c.fecha))} · ${esc(c.quien)} cambió ${esc([...new Set(c.campos.map(k => NOMBRE_CAMPO[k] || k))].join(', '))}${c.motivo ? ': «' + esc(llano(c.motivo)) + '»' : ''}.</p>`).join('');
    return `<div class="caja"><h3>Cambios apuntados</h3>${items}${todos.length > l.length ? `<p class="nota" style="margin:3px 0">Y ${plural(todos.length - l.length, 'cambio más', 'cambios más')}: se ven en el cuadro.</p>` : ''}${t.alta ? `<p style="margin:3px 0">${esc(fechaDe(t.alta.fecha))} · la metió ${esc(t.alta.quien)}.</p>` : ''}</div>`;
  }
  // La candidata descartada: su ficha se queda, con el motivo, quién y cuándo
  function cajaDescartada(t) {
    if (!L_.descartada(t)) return '';
    const c = t.cambios.filter(x => x.campos.includes('descartada')).pop();
    return `<div class="caja ancha vieja"><h3>✕ Descartada</h3><b>${esc(t.motivo_descarte)}</b>${c ? `<p class="nota">Lo apuntó ${esc(c.quien)} el ${esc(fechaDe(c.fecha))}.</p>` : ''}`
      + '<p class="nota">Ya no cuenta como candidata: no sale en el mapa, ni en las cuentas, ni entre las candidatas (en «Todas» sí, con «✕ descartada»). Su ficha se queda; si vuelve a pasar, Claude la recupera.</p></div>';
  }
  // La candidata que se parece a un punto de venta: se pregunta si es la misma tienda (y lo apunta con «es_la_misma»)
  function cajaYaEs(t) {
    const y = t.ya_es, g = t.otra_tienda;
    if (!y && !g) return '';
    const boton = o => `<button class="mini" data-ficha="${esc(o.id)}" data-desde="${esc(est.volverA)}">${esc(o.nombre)}${o.ciudad ? ' (' + esc(o.ciudad) + ')' : ''}</button>`;
    if (g) return `<div class="caja ancha">${bird('cli', 20)} Su otra tienda en <b>${esc(g.ciudad)}</b> ya es punto de venta de Pedro García: ${boton(g)} (${esc(g.porque || 'se llaman igual')}).</div>`;
    if (y.repetida) return `<div class="caja ancha vieja"><h3>＝ Repetida</h3>Es la misma tienda que ${boton(y)}: lo dijo ${esc(y.resuelto.quien)} el ${esc(fechaDe(y.resuelto.fecha))}. No cuenta: vale la otra ficha.`
      + `<p class="no-pdf" style="margin:8px 0 0"><button class="mini" data-misma="${esc(y.id)}" data-es="no">No, son dos tiendas</button></p></div>`;
    if (y.resuelto) return `<div class="caja ancha vieja"><h3>＝ Es un punto de venta</h3>Es la misma tienda que ${boton(y)}: lo dijo ${esc(y.resuelto.quien)} el ${esc(fechaDe(y.resuelto.fecha))}. No cuenta como candidata.`
      + `<p class="no-pdf" style="margin:8px 0 0"><button class="mini" data-misma="${esc(y.id)}" data-es="no">No, son dos tiendas</button></p></div>`;
    return `<div class="caja ancha vieja"><h3>⚠ ¿Ya es un punto de venta?</h3>Parece el punto de venta ${boton(y)}: ${esc(y.porque)}. Mientras no se diga, no cuenta como candidata (no sale en el mapa ni en las cuentas).`
      + `<p class="no-pdf" style="margin:8px 0 0"><b>¿Es la misma tienda?</b> <button class="mini negro" data-misma="${esc(y.id)}" data-es="si">Sí, es la misma</button> <button class="mini" data-misma="${esc(y.id)}" data-es="no">No, son dos tiendas</button></p></div>`;
  }
  function cajaCerrada(t) {
    if (!L_.cerrada(t)) return '';
    const vida = t.sigue_abierta;
    return `<div class="caja ancha vieja cerrada"><h3>⊘ ¿Sigue abierta?</h3><b>No: está cerrada. ${esc(vida.como || 'Comprobado')}${vida.fecha ? ', ' + esc(fechaCorta(vida.fecha)) : ''}.</b>${enlaceWeb(vida.enlace) ? ` <a href="${esc(enlaceWeb(vida.enlace))}" target="_blank" rel="noopener">Verla en Google Maps</a>` : ''}<p class="nota" style="color:var(--negro)">Una tienda cerrada no se contacta y no sale en el mapa ni en las cuentas. Su ficha se queda para que nadie la vuelva a meter.</p></div>`;
  }
  function cajaAlarma(t) {
    if (L_.cerrada(t)) return cajaCerrada(t);   // cerrada: lo de comprar ya no cuenta
    const c = compra(t);
    const crm = t.crm ? `<p class="nota" style="margin:6px 0 0">📋 Del listado de clientes del CRM («${esc(t.crm.archivo)}»), metido el ${esc(fechaDe(t.crm.fecha))} por ${esc(t.crm.quien)}: la última temporada que compró, ${esc(tempNombre(t.crm.ultima))}.</p>` : '';
    if (c.nivel === 'alarma') return `<div class="caja ancha alarma">${bird('cli', 26, true)} ⚠ <b>Lleva más de un año sin comprar.</b> La última temporada que compró fue el <b>${esc(tempNombre(c.ultima))}</b>: lleva ${L_.textoAnios(c.anios)} sin comprar. Ya no cubre su zona: se puede volver a trabajar, y las tiendas de al lado también.${crm}${cajaPorque(t)}</div>`;
    if (c.nivel === 'aviso') return `<div class="caja ancha">No ha comprado el ${esc(tempNombre(D.campana))}. La última temporada que compró fue el <b>${esc(tempNombre(c.ultima))}</b>.${crm}</div>`;
    if (t.crm) return `<div class="caja ancha">✔ <b>Activo.</b> Sigue comprando: la última temporada que compró fue el <b>${esc(tempNombre(c.ultima))}</b>.${crm}</div>`;
    return '';
  }
  // ¿Por qué dejó de comprar? Solo en los que llevan más de un año sin comprar
  function cajaPorque(t) {
    const yaEsta = t.porque ? `✍ <b>Por qué dejó de comprar:</b> «${esc(t.porque.texto)}»<br><span class="nota">Apuntado por ${esc(t.porque.quien)} el ${esc(fechaDe(t.porque.fecha))}.</span>` : '';
    if (enPdf) return yaEsta ? `<div class="porque">${yaEsta}</div>` : '';
    if (est.porqueEdit === t.id) return `<div class="porque"><b>¿Por qué dejó de comprar?</b><textarea id="pq-txt" aria-label="Por qué dejó de comprar" placeholder="Por ejemplo: cambió de dueña, se pasó a otra marca, le quedó mucho stock…">${esc(t.porque ? t.porque.texto : '')}</textarea><button class="mini negro" data-pq-guardar="1">Guardar</button> <button class="mini" data-pq-no="1">Cancelar</button>${t.porque ? ' <span class="nota">Para borrarlo, déjalo en blanco y pulsa «Guardar».</span>' : ''}</div>`;
    if (t.porque) return `<div class="porque">${yaEsta} <button class="mini" data-pq="1">Cambiarlo</button></div>`;
    return '<div class="porque"><button class="mini negro" data-pq="1">✍ ¿Quieres anotar por qué dejó de comprar?</button></div>';
  }
  let enPdf = false;   // mientras se prepara el PDF, las listas largas se acortan
  function htmlFicha(t, conBotones, pdf) {
    enPdf = !!pdf;
    try { return htmlFichaDe(t, conBotones); } finally { enPdf = false; }
  }
  function htmlFichaDe(t, conBotones) {
    // Las que se metieron con un cambio (candidatas, clientes abiertos y puntos de venta metidos a mano)
    if (t.tipo === 'candidata' || t.origen === 'cambios') return fichaCandidata(t, conBotones);
    if (t.origen === 'propia') return fichaPropia(t, conBotones);
    if (t.origen === 'pasarela') return fichaPasarela(t, conBotones);
    return fichaWeb(t, conBotones);
  }
  function fichaPasarela(t, conBotones) {
    const c = compra(t), p = t.pasarela || {};
    const temps = (p.temporadas || []).filter(L_.esTemporada).sort((a, b) => L_.numTemporada(b) - L_.numTemporada(a));
    const otras = D.tiendas.filter(o => o.de_cliente === t.id);
    return `<article class="ficha">${cabeza(t, 'Aquí irá la foto de la tienda')}
      <div class="dato"><span>📍</span><span>${t.direccion ? esc(t.direccion) + '<br>' : ''}<b>${esc(t.ciudad)}, ${esc(t.pais)}</b>${t.sitio_exacto === false ? '<br><span class="nota">En el mapa sale en el centro de la ciudad: falta su dirección exacta.</span>' : enMaps(t)}</span></div>
      <div class="dato"><span>🧾</span><span>${L_.temporadasConCompra(t) ? `Compró Pedro García en <b>${L_.temporadasConCompra(t)}</b> ${L_.temporadasConCompra(t) === 1 ? 'temporada' : 'temporadas'}` : 'Aún sin compras de Pedro García'}${c.ultima ? ` · última temporada que compró: <b>${esc(tempNombre(c.ultima))}</b>` : ''}</span></div>

      ${t.instagram ? `<div class="dato"><span>📸</span><span>${esc(t.instagram)}</span></div>` : ''}
      </div></div>
      <div class="abajo">${cajaAlarma(t)}
        <div class="caja"><h3>Marcas que vende</h3>${marcasDe(t).map(pildora).join('')}</div>
        <div class="caja"><h3>Temporadas que ha comprado</h3>${temps.map(x => `<span class="pildora">${esc(tempNombre(x))}</span>`).join('') || '<span class="nota">Ninguna apuntada.</span>'}</div>
        <div class="caja"><h3>De dónde sale</h3>📒 Pasarela: las temporadas en que compró Pedro García de verdad (lo que Pasarela da por vendido) y las marcas de su ficha.${t.en_la_web ? '<br>🌐 También sale en la web de Pedro García (de ahí, la dirección).' : ''}<p class="nota">Datos reales, leídos el ${esc(fechaCorta(t.leida_el))}.</p></div>
        ${otras.length ? `<div class="caja"><h3>Sus otras tiendas en la web</h3>${otras.map(o => `<button class="item-pais" data-ficha="${esc(o.id)}" data-desde="${esc(est.volverA)}">${bird('cli', 18)}<span><b>${esc(o.nombre)}</b> · ${esc(o.ciudad)}</span></button>`).join('')}</div>` : ''}
        ${cajaCambios(t)}${cajasDeAbajo(t)}
      </div>${botones(t, conBotones)}</article>`;
  }
  function fichaWeb(t, conBotones) {
    const cli = t.de_cliente ? porId(t.de_cliente) : null;
    return `<article class="ficha">${cabeza(t, 'Aquí irá la foto de la tienda')}
      <div class="dato"><span>📍</span><span>${t.direccion ? esc(t.direccion) + '<br>' : ''}<b>${esc(t.ciudad)}, ${esc(t.pais)}</b>${enMaps(t)}</span></div>
      ${cli ? `<div class="dato"><span>📒</span><span>Es una tienda de <button class="item-pais" style="display:inline" data-ficha="${esc(cli.id)}" data-desde="${esc(est.volverA)}"><b><u>${esc(cli.nombre)}</u></b></button>, cliente de Pasarela.${comoVaElCliente(cli) ? '<br>' + comoVaElCliente(cli) : ''}</span></div>` : ''}
      ${t.telefono ? `<div class="dato"><span>📞</span><span>${esc(t.telefono)}</span></div>` : ''}${t.instagram ? `<div class="dato"><span>📸</span><span>${esc(t.instagram)}</span></div>` : ''}
      </div></div>
      <div class="abajo">${cajaAlarma(t)}
        <div class="caja"><h3>Marcas que vende</h3>${Array.isArray(t.marcas) ? t.marcas.map(pildora).join('') : '<span class="pildora pg">Pedro García</span><p class="nota">Las demás marcas, sin mirar todavía: las busca Claude en su web o su Instagram.</p>'}</div>
        <div class="caja"><h3>De dónde sale</h3>${t.origen === 'web' ? deLaWeb(t) : textoDeDonde(t)}</div>
        ${cajaCambios(t)}${cajasDeAbajo(t)}
      </div>${botones(t, conBotones)}</article>`;
  }
  // Un punto de venta que solo estaba por la web de Pedro García y que la web ya no pone: quién lo vio y cuándo
  function fueraTexto(t) {
    const c = t.cambios.filter(x => x.campos.includes('en_la_web')).pop();
    return `<p><b>⊘ Ya no sale en la web de Pedro García.</b>${c ? ` Lo vio ${esc(c.quien)} el ${esc(fechaDe(c.fecha))}.` : ''}</p>`
      + '<p class="nota">Ya no cuenta: no sale en el mapa, ni en las cuentas (en «Todas» sí, con «⊘ ya no sale en la web de Pedro García»). Su ficha se queda; si vuelve a salir en la web, Claude lo apunta.</p>';
  }
  function deLaWeb(t) {
    if (!L_.fueraDeLaWeb(t)) return `🌐 La web de Pedro García: su localizador de tiendas.<p class="nota">Leído el ${esc(fechaCorta((t.en_la_web && t.en_la_web.leida_el) || t.leida_el))}.</p>`;
    return `🌐 La web de Pedro García: estaba en su localizador de tiendas (leído el ${esc(fechaCorta(t.leida_el))}).` + fueraTexto(t);
  }
  function fichaPropia(t, conBotones) {
    return `<article class="ficha">${cabeza(t, 'Aquí irá la foto de la fachada, con el Little Bird', 'La tienda de Pedro García')}
      <div class="dato"><span>📍</span><span><b>${esc(t.direccion)}</b>${enMaps(t)}</span></div>
      ${t.instagram ? `<div class="dato"><span>📸</span><span>${esc(t.instagram)}</span></div>` : ''}
      </div></div>
      <div class="abajo">${cajaCerrada(t)}
        ${t.que_es ? `<div class="caja"><h3>Qué es</h3>${esc(t.que_es)}</div>` : ''}
        <div class="caja"><h3>De dónde sale</h3>🐦 Pedro García y Google Maps, mirado el ${esc(fechaCorta(t.leida_el))}.</div>
        ${cajaCambios(t)}${cajasDeAbajo(t)}
      </div>${botones(t, conBotones)}</article>`;
  }
  const origenDelPunto = t => {
    const f = t.de_donde && t.de_donde.fuente;
    return f === 'crm' ? 'del listado del CRM' : f === 'web_pg' || (f !== 'mano' && t.en_la_web) ? 'de la web de Pedro García' : 'metido a mano';
  };
  function fichaCandidata(t, conBotones) {
    const marcas = Array.isArray(t.marcas) ? t.marcas : [];
    const vida = t.sigue_abierta && typeof t.sigue_abierta === 'object' ? t.sigue_abierta : null;
    const meses = D.reglas.abierta_meses;
    const vieja = vida && vida.fecha && meses && L_.pasaronMeses(vida.fecha, meses, hoy());
    const tipoTexto = t.abierta ? 'Punto de venta Pedro García · cliente abierto' : t.no_sale_en_la_web_de_pg === true ? '' : t.tipo === 'punto_de_venta' ? 'Punto de venta Pedro García · ' + origenDelPunto(t) : '';
    return `<article class="ficha">${cabeza(t, 'Aquí va la foto de la tienda<br>(sale de su Instagram o de Google Maps)', tipoTexto)}
      <div class="dato"><span>📍</span><span>${t.direccion ? esc(t.direccion) + '<br>' : ''}<b>${esc(t.ciudad)}, ${esc(t.pais)}</b>${enMaps(t)}${cercano(t) ? `<br><span class="cercano">${esc(cercano(t))}</span>` : ''}</span></div>
      <div class="dato"><span>👟</span><span>${t.vende || typeof t.precio_zapato === 'number' ? `${t.vende ? `Vende <b>${esc(t.vende)}</b>` : ''}${t.vende && typeof t.precio_zapato === 'number' ? ' · ' : ''}${typeof t.precio_zapato === 'number' ? `zapato de mujer a unos <b>${eur(t.precio_zapato)}</b>${t.precio_de_donde ? ` (${esc(llano(t.precio_de_donde))})` : ''}` : ''}` : 'Qué vende y a qué precio: sin mirar todavía'}</span></div>
      <div class="dato"><span>🏅</span><span>${t.categoria ? `Categoría <b>${esc(t.categoria)}</b> (por el precio de sus marcas)` : 'Categoría: sin poner todavía'}</span></div>
      <div class="dato"><span>🙋</span><span>Quién manda: ${t.quien_manda ? `<b>${esc(t.quien_manda)}</b>` : 'sin saber todavía'}</span></div>
      <div class="dato"><span>📞</span><span>${esc([t.telefono, t.correo].filter(Boolean).join(' · ') || 'Sin poner')}</span></div>
      <div class="dato"><span>📸</span><span>${esc(t.instagram || 'Sin poner')}</span></div>
      </div></div>
      <div class="abajo">
        <div class="caja"><h3>Marcas que vende</h3>${marcas.length ? marcas.map(pildora).join('') : '<span class="nota">Sin mirar todavía.</span>'}
          <p class="nota">${marcas.some(m => L_.claveNombre(m) === L_.claveNombre('Pedro García')) ? 'Ya lleva Pedro García.' : 'Todavía no lleva Pedro García.'}</p>
          <p class="nota ref">${textoReferencia(t)}</p></div>
        ${cajaDescartada(t)}${L_.fueraDeLaWeb(t) ? `<div class="caja ancha vieja">${fueraTexto(t)}</div>` : ''}${cajaYaEs(t)}${L_.cerrada(t) ? cajaCerrada(t)
          : vida ? `<div class="caja ${vieja ? 'vieja' : 'vida'}"><h3>${vieja ? '⚠' : '✅'} ¿Sigue abierta?</h3><b>Sí. ${esc(vida.como || 'Comprobado')}${vida.fecha ? ', ' + esc(fechaCorta(vida.fecha)) : ''}.</b>${enlaceWeb(vida.enlace) ? ` <a href="${esc(enlaceWeb(vida.enlace))}" target="_blank" rel="noopener">Verla en Google Maps</a>` : ''}`
          + (vieja ? `<p class="nota" style="color:var(--negro)"><b>⚠ La prueba tiene más de ${plural(meses, 'mes', 'meses')}: hay que volver a mirar si sigue abierta.</b></p>` : '<p class="nota">Sin una prueba con fecha, la tienda no entra.</p>') + '</div>'
          : '<div class="caja"><h3>¿Sigue abierta?</h3><b>Sin comprobar todavía.</b><p class="nota">Claude mira su Google Maps antes de darla por buena.</p></div>'}
        <div class="caja"><h3>De dónde salió</h3>${textoDeDonde(t)}</div>
        ${t.tipo === 'candidata' || t.contactos.length ? cajaSeguir(t) : ''}
        ${cajaCambios(t)}${cajasDeAbajo(t)}
      </div>${botones(t, conBotones)}</article>`;
  }
  // Las marcas de referencia (las encendidas) que lleva una tienda
  function textoReferencia(t) {
    const r = t.marcas_de_referencia || [];
    const todas = ((D.referencia && D.referencia.marcas) || []).filter(m => m.encendida);
    if (!todas.length) return 'Marcas de referencia: no hay ninguna encendida.';
    return r.length ? `Marcas de referencia que lleva: <b>${esc(listaY(r))}</b> (${r.length} de ${todas.length}).`
      : `No lleva ninguna de las ${todas.length} marcas de referencia.`;
  }
  // De dónde salió una tienda metida con un cambio (candidata o punto de venta nuevo)
  function textoDeDonde(t) {
    const o = t.de_donde && typeof t.de_donde === 'object' ? t.de_donde : null;
    const et = FUENTE[o && o.fuente] || (o && o.fuente) || '', palabra = et.replace(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ]+/, '');
    const repite = o && o.detalle && palabra && L_.sinTildes(o.detalle).startsWith(L_.sinTildes(palabra));
    return (o ? (repite ? `${esc(et.slice(0, et.length - palabra.length))}${esc(llano(o.detalle))}` : `${esc(et)}${o.detalle ? ': ' + esc(llano(o.detalle)) : ''}`) : '<span class="nota">Sin apuntar.</span>')
      + (t.alta ? `<p class="nota">${t.tipo === 'candidata' ? 'Candidata' : 'En el cuadro'} desde el ${esc(fechaDe(t.alta.fecha))}.</p>` : '');
  }
  // Cómo va de compras el cliente de Pasarela del que es una tienda de la web («Tienda de …»)
  function comoVaElCliente(cli) {
    const k = compra(cli);
    if (k.nivel === 'alarma') return `<b>⚠ ${esc(cli.nombre)} lleva más de un año sin comprar</b> (última temporada que compró: ${esc(tempNombre(k.ultima))}).`;
    if (k.nivel === 'aviso') return `${esc(cli.nombre)} no compró el ${esc(tempNombre(D.campana))} (última temporada que compró: ${esc(tempNombre(k.ultima))}).`;
    if (k.ultima) return `${esc(cli.nombre)} compra: última temporada que compró, ${esc(tempNombre(k.ultima))}.`;
    return '';
  }
  /* El punto de venta de Pedro García más cercano a una candidata: una línea pequeña, sin aviso ni umbral
     (al pasar el puntero en el mapa y en la lista; en la ficha, siempre, para la tablet y el móvil). Aprox.: en línea recta. */
  function cercano(t) {
    if (t.tipo !== 'candidata') return '';
    if (!memo.cerca.has(t.id)) memo.cerca.set(t.id, L_.textoMasCercano(L_.masCercano(t, D.tiendas)));
    return memo.cerca.get(t.id);
  }

  // ════════════════ Abrir un cliente: el seguimiento de una candidata ════════════════
  const ORDEN_PASOS = ['sin', 'con', 'int', 'vio', 'abi'];
  function htmlCamino(e) {
    if (e === 'no') return `<div class="camino"><div class="et ahora"><span class="pt">${sim('no', 22)}</span>${PASO.no[1]}</div></div>`;
    const i = ORDEN_PASOS.indexOf(e);
    return `<div class="camino">${ORDEN_PASOS.map((p, j) => `<div class="et ${j < i ? 'hecho' : j === i ? 'ahora' : ''}"><span class="pt">${sim(p, 22)}</span>${j < i ? '✓ ' : j === i ? '▸ ' : ''}${PASO[p][1]}</div>`).join('')}</div>`;
  }
  function htmlProximo(t, a) {
    if (t.paso === 'abi') return `<div class="proximo">${sim('abi', 16)} <b>Cliente abierto.</b> Ya es punto de venta Pedro García, con el Little Bird negro.</div>`;
    const pr = t.proximo;
    if (!pr && !t.contactos.length) return `<div class="proximo">${sim('sin', 16)} <b>Todavía nadie la ha contactado.</b> Le toca a ${a ? esc(a.nombre) : 'un agente (sin poner todavía)'}.</div>`;
    if (!pr) return `<div class="proximo"><span class="lbl">Próximo paso</span>Sin apuntar.</div>`;
    const tarde = pasada(pr.dia);
    return `<div class="proximo ${tarde ? 'tarde' : ''}"><span class="lbl">Próximo paso</span><b>${pr.dia ? esc(diaCorto(pr.dia)) : 'Sin fecha'}</b> · ${esc(pr.que)}${tarde ? ' · <b>⚠ Se ha pasado la fecha</b>' : ''}</div>`;
  }
  // Los contactos: en la ficha, del último al primero; en el informe, del primero al último
  function htmlContactos(lista, conQuitar, delPrimero) {
    const l = delPrimero ? lista : lista.slice().reverse();
    return l.map(c => {
      const quitando = est.quitando === 'contacto:' + c.quien + '/' + c.id;
      return `<div class="contacto"><div class="cuando"><b>${esc(diaCorto(c.dia))}</b>${esc(COMO[c.como] || c.como)}<br>Lo apuntó ${esc(c.quien)}</div>`
        + `<div><p><span class="lbl">Con</span>${esc(c.con || 'la tienda')}</p>${c.dijo ? `<p><span class="lbl">Qué ha dicho</span>${esc(c.dijo)}</p>` : ''}${c.quedo ? `<p><span class="lbl">Cómo quedamos</span><b>${esc(c.quedo)}</b></p>` : ''}`
        + `<p><span class="lbl">Cómo iba</span>${estadoHtml(c.paso)}</p>`
        + (!conQuitar ? '' : quitando ? `<p class="no-pdf">¿Quitar este contacto? <button class="mini negro" data-contacto-quitar-si="${esc(c.id)}" data-de="${esc(c.quien)}">Sí, quitarlo</button> <button class="mini" data-quitar-no="1">No</button></p>`
          : `<p class="no-pdf"><button class="mini" data-contacto-quitar="${esc(c.id)}" data-de="${esc(c.quien)}">✕ Quitar este contacto</button></p>`)
        + '</div></div>';
    }).join('');
  }
  function cajaSeguir(t) {
    const a = agente(t), ks = t.contactos;
    const l = enPdf ? ks.slice(-3) : ks;
    const va = t.paso === 'sin' ? 'con' : t.paso;   // al apuntar un contacto, ya no está «sin contactar»
    const opciones = [...ORDEN_PASOS, 'no'].map(p => `<option value="${p}" ${p === va ? 'selected' : ''}>${PASO[p][0]} ${PASO[p][1]}</option>`).join('');
    return `<div class="caja ancha seguir">
      <h3 class="grande">Abrir este cliente · lo lleva ${a ? `<b>${esc(a.nombre)}</b> (${esc(listaY(a.paises))})` : `<b>sin agente todavía</b> para ${esc(t.pais)}`}</h3>
      ${htmlCamino(t.paso)}${htmlProximo(t, a)}
      <h3>Contactos · ${ks.length}</h3>
      ${ks.length ? htmlContactos(l, !enPdf) : '<p class="nota">Sin contactos todavía.</p>'}
      ${ks.length > l.length ? `<p class="nota">Y ${plural(ks.length - l.length, 'contacto más', 'contactos más')}: están en el informe del trabajo hecho.</p>` : ''}
      <div class="acciones no-pdf"><button class="boton" data-apuntar="1">＋ Apuntar un contacto</button>${ks.length ? '<button class="boton claro" data-informe="1">📄 Sacar el informe del trabajo hecho</button>' : ''}</div>
      <div class="form no-pdf" id="form-contacto" hidden>
        <label>Fecha<input type="date" id="fc-dia" value="${diaDeHoy()}"></label>
        <label>Cómo<select id="fc-como">${Object.entries(COMO).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label>Con quién<input id="fc-con" placeholder="la dueña, la encargada…"></label>
        <label class="ancho">Qué ha dicho<textarea id="fc-dijo"></textarea></label>
        <label class="ancho">Cómo habéis quedado<textarea id="fc-quedo"></textarea></label>
        <label>Cómo va ahora<select id="fc-paso">${opciones}</select></label>
        <label>Próximo paso<input id="fc-que" placeholder="Llamar, visitar, mandar el catálogo…"></label>
        <label>Para cuándo<input type="date" id="fc-pdia"></label>
        <div class="ancho" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="boton" data-guardar-contacto="1">Guardar el contacto</button><button class="boton claro" data-cancelar-contacto="1">Cancelar</button><span class="error" id="fc-error" role="alert"></span></div>
      </div>
    </div>`;
  }
  function htmlInforme(t) {
    const a = agente(t), h = t.contactos;
    const dias = h.length ? Math.round((Date.parse(h[h.length - 1].dia) - Date.parse(h[0].dia)) / 864e5) : 0;
    return `<div class="informe ficha" style="padding:20px 26px">
      <span class="mayus">Informe · abrir un cliente nuevo</span>
      <h1>${esc(t.nombre)}</h1>
      <div>${esc(t.ciudad)}, ${esc(t.pais)} · lo lleva <b>${a ? esc(a.nombre) : 'sin agente'}</b> · sacado el ${esc(fechaDe(hoy().toISOString()))}</div>
      <div class="resumen">
        <div class="cuenta"><b>${h.length}</b>${h.length === 1 ? 'contacto' : 'contactos'}</div>
        <div class="cuenta"><b>${h.length ? esc(diaCorto(h[0].dia)) : '—'}</b>el primero</div>
        <div class="cuenta"><b>${dias}</b>${dias === 1 ? 'día' : 'días'} trabajándola</div>
        <div class="cuenta"><b style="font-size:20px">${sim(t.paso, 20)} ${PASO[t.paso][1]}</b>cómo va</div>
      </div>
      ${htmlCamino(t.paso)}${htmlProximo(t, a)}
      <h3 class="mayus">Todo lo hablado, del primero al último</h3>
      ${htmlContactos(h, false, true)}
    </div>`;
  }
  // El informe puede ocupar varias hojas: no se encoge
  function imprimirInforme(t) {
    $('#imprimir').innerHTML = `<div class="hoja informe-hoja"><div class="cab">${D_.logo()}<span class="mayus">Puntos de venta en el mundo</span></div>${htmlInforme(t)}</div>`;
    if (tituloAntes === null) tituloAntes = document.title;
    document.title = nombreDeArchivo('Informe - ' + t.nombre + ' - ' + t.ciudad);
    window.print();
  }

  // Los clics de la ficha (lo que se apunta)
  function clicFicha(e) {
    const b = e.target.closest('button');
    const t = est.ficha && porId(est.ficha);
    if (!b || !t || !D) return;
    const d = b.dataset;
    const val = id => ($('#' + id) ? $('#' + id).value.trim() : '');
    if (d.verFoto !== undefined) return verFoto(t, +d.verFoto);
    if (d.mirar) return apuntarYPintar('pedido', { pedido: 'volver_a_mirar', tiendas: [t.id] }, `volver a mirar ${t.nombre}`);
    if (d.igbus) return apuntarYPintar('pedido', { pedido: 'buscar_por_instagram', tiendas: [t.id] }, `buscar tiendas por el Instagram de ${t.nombre}`);
    if (d.misma) {
      const o = porId(d.misma), si = d.es === 'si';
      return apuntarYPintar('es_la_misma', { tiendas: [t.id, d.misma], misma: si }, si ? `que ${t.nombre} es ${o ? o.nombre : 'el punto de venta'}` : `que ${t.nombre} y ${o ? o.nombre : 'el punto de venta'} son dos tiendas`);
    }
    if (d.quitarPedido) return apuntarYPintar('pedido_cierra', { tienda_id: t.id, pedido: d.quitarPedido, como: 'quitado' }, 'quitar el pedido a Claude');
    if (d.estrella) {
      const poner = !t.de_las_mejores;
      return apuntarYPintar('tienda_cambia', { tienda_id: t.id, campos: { de_las_mejores: poner }, motivo: poner ? 'Estrella puesta a mano' : 'Estrella quitada a mano' }, poner ? `la estrella de ${t.nombre}` : `quitar la estrella a ${t.nombre}`);
    }
    if (d.notaGuardar) {
      const x = val('nota-txt');
      if (!x) { $('#nota-txt').focus(); return; }
      return apuntarYPintar('nota', { tienda_id: t.id, texto: x }, 'la nota');
    }
    if (d.notaQuitar) { est.quitando = 'nota:' + d.de + '/' + d.notaQuitar; return repintar(); }
    if (d.contactoQuitar) { est.quitando = 'contacto:' + d.de + '/' + d.contactoQuitar; return repintar(); }
    if (d.quitarNo) { est.quitando = null; return repintar(); }
    if (d.notaQuitarSi) { est.quitando = null; return apuntarYPintar('nota_quita', { tienda_id: t.id, de_id: d.notaQuitarSi, de_quien: d.de }, 'quitar la nota'); }
    if (d.contactoQuitarSi) { est.quitando = null; return apuntarYPintar('contacto_quita', { tienda_id: t.id, de_id: d.contactoQuitarSi, de_quien: d.de }, 'quitar el contacto'); }
    if (d.pq) { est.porqueEdit = t.id; repintar(); const x = $('#pq-txt'); if (x) x.focus(); return; }
    if (d.pqNo) { est.porqueEdit = null; return repintar(); }
    if (d.pqGuardar) {
      const x = val('pq-txt');
      if (!x && !t.porque) { est.porqueEdit = null; return repintar(); }
      return apuntarYPintar('porque_dejo', { tienda_id: t.id, texto: x }, x ? 'por qué dejó de comprar' : 'borrar por qué dejó de comprar', () => { est.porqueEdit = null; repintar(); });
    }
    if (d.apuntar) { $('#form-contacto').hidden = false; $('#fc-con').focus(); return; }
    if (d.cancelarContacto) { $('#form-contacto').hidden = true; return; }
    if (d.informe) return imprimirInforme(t);
    if (d.guardarContacto) {
      const err = x => { $('#fc-error').textContent = x; };
      const dia = val('fc-dia'), pdia = val('fc-pdia'), que = val('fc-que');
      if (!L_.diaExacto(dia)) return err('Pon la fecha del contacto.');
      if (dia > diaDeHoy()) return err('La fecha del contacto no puede ser de un día que no ha llegado. Lo que toca hacer va en «Próximo paso».');
      if (!val('fc-dijo') && !val('fc-quedo')) return err('Escribe qué ha dicho la tienda o cómo habéis quedado.');
      if (pdia && !que) return err('Escribe cuál es el próximo paso (o borra su fecha).');
      if (pdia && !L_.diaExacto(pdia)) return err('La fecha del próximo paso no está bien.');
      if (pdia && pdia < diaDeHoy()) return err('La fecha del próximo paso ya ha pasado: pon el día en que toca hacerlo.');
      return apuntarYPintar('contacto', {
        tienda_id: t.id,
        contacto: { dia, como: val('fc-como'), con: val('fc-con') || null, dijo: val('fc-dijo'), quedo: val('fc-quedo') },
        paso: val('fc-paso'),
        proximo: que ? { que, dia: pdia || null } : null,
      }, `el contacto con ${t.nombre}`);
    }
  }

  // ════════════════ Meter una tienda a mano ════════════════
  let mapaNueva = null, pinNueva = null, sitioNuevo = null;
  const RE_IG = /^@[A-Za-z0-9._]+$/, RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const arroba = v => (v && !v.startsWith('@') ? '@' + v : v);
  function vistaNueva() {
    const paises = Object.keys(D.paises).sort((a, b) => a.localeCompare(b, 'es'));
    sitioNuevo = null; pinNueva = null;
    $('#form-nueva').innerHTML = `
      <label>Qué es<select id="nv-t"><option value="enc">Candidata</option><option value="mej">Candidata, de las mejores (con estrella)</option><option value="cli">Punto de venta Pedro García</option></select></label>
      <label>Nombre de la tienda<input id="nv-n"></label>
      <label>Dirección<input id="nv-dir" placeholder="Calle y número"></label>
      <label>Ciudad<input id="nv-c"></label>
      <label>País<select id="nv-p"><option value="">Elige el país</option>${paises.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
      <label class="ancho">Marcas que vende<input id="nv-m" placeholder="Separadas por comas: Chie Mihara, AGL, Pons Quintana…"></label>
      <label>Teléfono<input id="nv-tel"></label>
      <label>Correo<input id="nv-correo"></label>
      <label>Instagram<input id="nv-ig" placeholder="@…"></label>
      <label>Web<input id="nv-web" placeholder="https://…"></label>
      <label>Quién manda<input id="nv-manda" placeholder="la dueña, el encargado…"></label>
      <label class="ancho">Notas<textarea id="nv-nota"></textarea></label>
      <div class="ancho"><div class="lbl" style="margin-bottom:6px">📍 Dónde está: pulsa en el mapa el sitio de la tienda</div><div id="mapa-nueva" role="region" aria-label="Mapa para marcar dónde está la tienda"></div><p class="nota" id="nv-sitio" style="margin:4px 0 0">Sin marcar todavía.</p></div>
      <div class="ancho" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="boton" id="nv-guardar">Guardar la tienda</button><button class="boton claro" id="nv-cancelar">Cancelar</button><span class="error" id="nv-error" role="alert"></span></div>`;
    if (mapaNueva) { mapaNueva.remove(); mapaNueva = null; }
    mapaNueva = L.map('mapa-nueva', { zoomSnap: 0.5 }).setView([45, -10], 3);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Mapa: Esri, HERE, Garmin, © OpenStreetMap' }).addTo(mapaNueva);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 }).addTo(mapaNueva);
    const pinta = () => {
      if (!sitioNuevo) return;
      const f = $('#nv-t').value, s = PIN[f] + 6;
      if (pinNueva) pinNueva.remove();
      pinNueva = L.marker(sitioNuevo, { icon: L.divIcon({ className: 'pin', html: bird(f, s), iconSize: [s, s], iconAnchor: [s / 2, s / 2] }) }).addTo(mapaNueva);
      $('#nv-sitio').textContent = `📍 Marcado en el mapa (${sitioNuevo.lat.toFixed(5).replace('.', ',')}; ${sitioNuevo.lng.toFixed(5).replace('.', ',')}). Para cambiarlo, pulsa en otro sitio.`;
    };
    mapaNueva.on('click', e => { sitioNuevo = e.latlng.wrap(); pinta(); });
    $('#nv-t').onchange = pinta;
    $('#nv-p').onchange = () => { const z = L_.ZONAS.find(x => x[0] === D.paises[$('#nv-p').value]); if (z) mapaNueva.fitBounds(z[2]); };
    setTimeout(() => mapaNueva && mapaNueva.invalidateSize(), 0);
    $('#nv-cancelar').onclick = () => ir(est.antesDeNueva || 'mapa');
    $('#nv-guardar').onclick = () => guardarNueva(false);
    $('#nv-error').onclick = e => { if (e.target.closest('#nv-otra')) guardarNueva(true); };
  }
  let guardandoNueva = false;
  async function guardarNueva(aunAsi) {
    if (guardandoNueva) return null;   // un doble clic no mete la tienda dos veces
    guardandoNueva = true;
    try { return await guardarNuevaYa(aunAsi === true); } finally { guardandoNueva = false; }
  }
  async function guardarNuevaYa(aunAsi) {
    const v = id => $('#' + id).value.trim();
    const err = (t, html) => { $('#nv-error').innerHTML = html || esc(t); return null; };
    err('');
    const n = v('nv-n'), c = v('nv-c'), pais = v('nv-p'), ig = arroba(v('nv-ig')), correo = v('nv-correo');
    let web = v('nv-web');
    if (web && !/^https?:\/\//i.test(web)) web = 'https://' + web;
    web = web.replace(/^http:\/\//i, 'https://');
    if (!n) return err('Falta el nombre.');
    if (!c) return err('Falta la ciudad.');
    if (!pais) return err('Falta el país.');
    if (!sitioNuevo) return err('Pulsa en el mapa dónde está.');
    if (ig && !RE_IG.test(ig)) return err('El Instagram tiene que ser como «@tienda» (letras, números, puntos y guiones bajos).');
    if (correo && !RE_CORREO.test(correo)) return err('El correo no está bien escrito.');
    if (web && !/^https:\/\/[^\s.]+\.[^\s]+$/.test(web)) return err('La web no está bien escrita (por ejemplo, tienda.com o la dirección entera que sale arriba en Chrome).');
    const ya = L_.repetidaDe({ nombre: n, ciudad: c, pais, instagram: ig || null, web: web || null, direccion: v('nv-dir') || null }, D.tiendas);
    if (ya) return err('', `Ya está en el cuadro: <button class="mini" data-ficha="${esc(ya.id)}" data-desde="mapa">${esc(ya.nombre)} (${esc(ya.ciudad)})</button>. No se mete dos veces.`);
    const f = v('nv-t');
    const nueva = { nombre: n, ciudad: c, pais, instagram: ig || null, web: web || null, direccion: v('nv-dir') || null, lat: sitioNuevo.lat, lng: sitioNuevo.lng, sitio_exacto: true };
    const pv0 = f === 'cli' ? null : L_.yaEsPuntoDeVenta(nueva, D.tiendas), pv = pv0 && !pv0.otra_ciudad ? pv0 : null;   // otra ciudad: no es la misma
    const pare = aunAsi ? [] : L_.parecidasA(nueva, D.tiendas);
    if (pv && !aunAsi) {
      const i = pare.findIndex(p => p.tienda.id === pv.tienda.id);
      if (i >= 0) pare.splice(i, 1);
      pare.unshift({ tienda: pv.tienda, porque: 'ya es un punto de venta: ' + pv.porque });
    }
    if (pare.length) {
      return err('', `¿Es alguna de estas? Ya están en el cuadro: ${pare.slice(0, 5).map(p => `<button class="mini" data-ficha="${esc(p.tienda.id)}" data-desde="mapa">${esc(p.tienda.nombre)} (${esc(p.tienda.ciudad)})</button> ${esc(p.porque)}`).join(' · ')}.`
        + ' Si es otra tienda: <button class="mini negro" id="nv-otra">No, es otra: meterla</button>');
    }
    let marcas = v('nv-m').split(',').map(m => m.trim()).filter(Boolean);
    if (f === 'cli') marcas = ['Pedro García', ...marcas.filter(m => L_.claveNombre(m) !== 'pedrogarcia')];
    const tienda = {
      id: idNuevo('mano-' + n + '-' + c), tipo: f === 'cli' ? 'punto_de_venta' : 'candidata',
      nombre: n, direccion: v('nv-dir') || null, ciudad: c, pais,
      lat: Math.round(sitioNuevo.lat * 1e5) / 1e5, lng: Math.round(sitioNuevo.lng * 1e5) / 1e5, sitio_exacto: true,
      marcas: marcas.length ? marcas : null, instagram: ig || null, web: web || null, telefono: v('nv-tel') || null, correo: correo || null,
      quien_manda: v('nv-manda') || null, de_donde: { fuente: 'mano', detalle: 'la metió ' + quienSoy() },
    };
    if (f !== 'cli') tienda.de_las_mejores = f === 'mej';
    const nota = v('nv-nota');
    const desde = est.antesDeNueva || 'mapa';
    const hecho = await apuntarYPintar('tienda_nueva', { tienda }, `la tienda ${n}`, () => {});
    if (!hecho) return null;
    if (pv) await apuntarYPintar('es_la_misma', { tiendas: [tienda.id, pv.tienda.id], misma: false }, `que ${n} y ${pv.tienda.nombre} son dos tiendas`, () => {});
    if (nota) await apuntarYPintar('nota', { tienda_id: tienda.id, texto: nota }, `la tienda ${n} y su nota`, () => {});
    abrirFicha(tienda.id, desde);
    return hecho;
  }

  // ════════════════ Agentes ════════════════
  const deUnAgente = a => D.tiendas.filter(t => (t.tipo === 'candidata' || t.abierta) && !L_.apartada(t) && a.paises.includes(t.pais));
  function filaToca(t) {
    const pr = t.proximo, tarde = pr && pasada(pr.dia);
    return `<button class="toca" data-ficha="${esc(t.id)}" data-desde="agentes"><b>${pr && pr.dia ? esc(diaCorto(pr.dia)) : 'Sin fecha'}</b>`
      + `<span><b>${esc(t.nombre)}</b> · ${esc(t.ciudad)} · ${esc(pr ? pr.que : 'Hacer el primer contacto')}${tarde ? ' · <b>⚠ Se ha pasado la fecha</b>' : ''}</span>${estadoHtml(t.paso)}</button>`;
  }
  function formAgente(a) {
    const sel = a ? a.paises : [];
    const otro = p => D.agentes.find(o => o !== a && o.paises.includes(p));
    const grupos = L_.ZONAS.slice(1).map(z => {
      const ps = Object.keys(D.paises).filter(p => D.paises[p] === z[0]).sort((x, y) => x.localeCompare(y, 'es'));
      const n = ps.filter(p => sel.includes(p)).length;
      return ps.length ? `<details ${n ? 'open' : ''}><summary>${esc(z[1])}${n ? ` · ${plural(n, 'elegido', 'elegidos')}` : ''}</summary><div class="grupo">`
        + ps.map(p => { const o = otro(p); return `<label class="ck"><input type="checkbox" value="${esc(p)}" ${sel.includes(p) ? 'checked' : ''}>${esc(p)}${o ? ` <span class="nota">(ahora lo lleva ${esc(o.nombre)})</span>` : ''}</label>`; }).join('')
        + '</div></details>' : '';
    }).join('');
    return `<div class="form" data-form-ag="${a ? esc(a.id) : 'nuevo'}">
      <label>Nombre del agente<input id="ag-n" value="${a ? esc(a.nombre) : ''}" placeholder="Nombre y apellido"></label>
      <label>Correo<input id="ag-c" value="${a && a.correo ? esc(a.correo) : ''}" placeholder="Con él entra en su zona"></label>
      <div class="ancho"><div class="lbl" style="margin-bottom:6px">Países que lleva</div><div class="paises-check">${grupos}</div><p class="nota">Si un país ya lo lleva otro agente, pasa a este.</p></div>
      <div class="ancho" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="boton" data-guardar-ag="1">${a ? 'Guardar los cambios' : 'Dar de alta'}</button><button class="boton claro" data-cancelar-ag="1">Cancelar</button><span class="error" id="ag-error" role="alert"></span></div>
    </div>`;
  }
  function vistaAgentes() {
    $('#agentes-cab').innerHTML = '<span>Candela, Claudia y Zahara dan de alta a los agentes y les dicen qué países lleva cada uno.</span><button class="boton" data-alta-ag="1">＋ Dar de alta un agente</button>';
    let h = est.editAg === 'nuevo' ? `<div class="agente de-verdad"><h2 class="serif">Agente nuevo</h2>${formAgente(null)}</div>` : '';
    const porDia = (a, b) => ((a.proximo.dia || '9999') < (b.proximo.dia || '9999') ? -1 : (a.proximo.dia || '9999') > (b.proximo.dia || '9999') ? 1 : a.nombre.localeCompare(b.nombre, 'es'));
    h += D.agentes.map(a => {
      const l = deUnAgente(a);
      const n = e => l.filter(t => t.paso === e).length;
      const conPaso = l.filter(t => t.proximo && t.paso !== 'abi').sort(porDia);
      const sinContactar = l.filter(t => t.paso === 'sin' && !t.proximo);
      return `<div class="agente de-verdad">
        <div class="cabecera-agentes" style="margin:0"><h2 class="serif">${esc(a.nombre)}</h2><span style="display:flex;gap:6px"><button class="mini" data-editar-ag="${esc(a.id)}">✏️ Cambiar</button><button class="mini" data-baja-ag="${esc(a.id)}">Dar de baja</button></span></div>
        <div class="zona">${a.paises.length ? esc(listaY(a.paises)) : '<b>⚠ Sin países:</b> dale alguno con «✏️ Cambiar» o dalo de baja'}${a.correo ? ' · ' + esc(a.correo) : ''}${a.alta ? ` · dado de alta por ${esc(a.alta.quien)} el ${esc(fechaDe(a.alta.fecha))}` : ''}</div>
        ${est.editAg === a.id ? formAgente(a) : ''}
        ${est.bajaAg === a.id ? `<div class="aviso-baja">⚠ ¿Dar de baja a <b>${esc(a.nombre)}</b>? Sus ${plural(l.length, 'candidata se queda', 'candidatas se quedan')} sin agente, con todo lo apuntado. <button class="mini negro" data-baja-si="${esc(a.id)}">Sí, darle de baja</button><button class="mini" data-baja-no="1">No</button></div>` : ''}
        <div class="cuentas">${[...ORDEN_PASOS, 'no'].map(p => `<div class="cuenta"><b>${n(p)}</b>${sim(p, 13)} ${PASO[p][1]}</div>`).join('')}</div>
        <h3 class="mayus" style="font-size:12px;margin:0 0 4px">Lo que le toca</h3>
        ${conPaso.map(filaToca).join('')}
        ${sinContactar.length ? `<button class="toca" data-lista-agente="${esc(a.id)}"><b>Sin fecha</b><span><b>${plural(sinContactar.length, 'candidata', 'candidatas')} sin contactar todavía</b> · hacer el primer contacto · verlas en «Tiendas»</span>${estadoHtml('sin')}</button>` : ''}
        ${!conPaso.length && !sinContactar.length ? '<p class="nota">Nada pendiente.</p>' : ''}
      </div>`;
    }).join('');
    const sin = {};
    D.tiendas.filter(t => t.tipo === 'candidata' && !L_.apartada(t) && !agente(t)).forEach(t => { sin[t.pais] = (sin[t.pais] || 0) + 1; });
    const ps = Object.entries(sin).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
    h += `<div class="agente"><h2 class="serif">Sin agente todavía</h2><div class="zona">Los países que no lleva nadie. Al dar de alta un agente con ese país, sus candidatas pasan a él.</div>`
      + (ps.length ? ps.map(([p, k]) => `<button class="toca" data-lista-pais="${esc(p)}"><b>${esc(p)}</b><span>${plural(k, 'candidata', 'candidatas')}</span><span class="nota">Verlas ▸</span></button>`).join('') : '<p class="nota">Ninguna candidata sin agente.</p>')
      + '</div>';
    if (D.agentes_de_baja.length) h += `<p class="nota">Dados de baja: ${D.agentes_de_baja.map(a => `${esc(a.nombre)} (lo hizo ${esc(a.quien)} el ${esc(fechaDe(a.fecha))})`).join(' · ')}.</p>`;
    $('#agentes').innerHTML = h;
  }
  function clicAgentes(e) {
    const b = e.target.closest('button');
    if (!b || !D) return;
    const d = b.dataset;
    if (d.altaAg) { est.editAg = 'nuevo'; est.bajaAg = null; vistaAgentes(); const x = $('#ag-n'); if (x) x.focus(); return; }
    if (d.editarAg) { est.editAg = d.editarAg; est.bajaAg = null; return vistaAgentes(); }
    if (d.cancelarAg) { est.editAg = null; return vistaAgentes(); }
    if (d.bajaAg) { est.bajaAg = d.bajaAg; est.editAg = null; return vistaAgentes(); }
    if (d.bajaNo) { est.bajaAg = null; return vistaAgentes(); }
    if (d.bajaSi) {
      const a = D.agentes.find(x => x.id === d.bajaSi);
      return apuntarYPintar('agente_baja', { agente_id: d.bajaSi }, `la baja de ${a ? a.nombre : 'el agente'}`, () => { est.bajaAg = null; repintar(); });
    }
    if (d.listaAgente) { Object.assign(est, { tipo: 'cand', agente: d.listaAgente, zonaLista: 'mundo', paisLista: 'Todos' }); return ir('lista'); }
    if (d.listaPais) { Object.assign(est, { tipo: 'cand', agente: 'todos', zonaLista: D.paises[d.listaPais] || 'mundo', paisLista: d.listaPais }); return ir('lista'); }
    if (d.guardarAg) {
      const fm = b.closest('[data-form-ag]'), err = t => { fm.querySelector('#ag-error').textContent = t; };
      const n = fm.querySelector('#ag-n').value.trim(), c = fm.querySelector('#ag-c').value.trim();
      const ps = [...fm.querySelectorAll('input[type=checkbox]:checked')].map(i => i.value);
      if (!n) return err('Falta el nombre.');
      if (c && !RE_CORREO.test(c)) return err('El correo no está bien escrito.');
      if (!ps.length) return err('Marca al menos un país.');
      const a = D.agentes.find(x => x.id === fm.dataset.formAg);
      const cerrar = () => { est.editAg = null; repintar(); };
      if (!a) return apuntarYPintar('agente_nuevo', { agente: { id: idNuevo('ag-' + n), nombre: n, correo: c || null, paises: ps } }, `el alta de ${n}`, cerrar);
      const campos = {};
      if (n !== a.nombre) campos.nombre = n;
      if ((c || null) !== (a.correo || null)) campos.correo = c || null;
      if (ps.slice().sort().join('|') !== a.paises.slice().sort().join('|')) campos.paises = ps;
      if (!Object.keys(campos).length) return cerrar();
      return apuntarYPintar('agente_cambia', { agente_id: a.id, campos }, `los cambios de ${n}`, cerrar);
    }
  }

  // ════════════════ El listado de clientes del CRM ════════════════
  // Las columnas se adivinan por su título; si no, se eligen a mano
  function adivinaColumnas(cab) {
    const k = cab.map(c => L_.sinTildes(c));
    const busca = re => k.findIndex(c => re.test(c));
    return {
      nombre: Math.max(0, busca(/(cliente|tienda|nombre|name|customer|razon social|account)/)),
      ciudad: busca(/(ciudad|poblacion|localidad|city|town|municipio)/),
      temporada: busca(/(temporada|season|ultima|ultimo|last)/),
    };
  }
  // Lo que traería el listado, antes de guardarlo
  function repasoListado(l) {
    const r = { inactivos: [], aviso: [], activos: [], noEsta: [], varias: [], sinTemporada: [], vacias: 0 };
    const porTienda = new Map();
    for (const fila of l.filas) {
      const nombre = (fila[l.cols.nombre] || '').trim();
      const ciudad = l.cols.ciudad >= 0 ? (fila[l.cols.ciudad] || '').trim() : '';
      const bruta = l.cols.temporada >= 0 ? (fila[l.cols.temporada] || '').trim() : '';
      if (!nombre) { r.vacias++; continue; }
      const ultima = L_.leerTemporada(bruta);
      // Excel guarda las fechas como un número de días («46096»): eso es una fecha, no una temporada
      const esFecha = /^\d{5}(\.\d+)?$/.test(bruta) && +bruta > 30000 && +bruta < 80000;
      if (!ultima) { r.sinTemporada.push(`${nombre}${esFecha ? ' (es una fecha, no una temporada: elige la columna de la temporada)' : bruta ? ` («${bruta}»)` : ' (sin temporada)'}`); continue; }
      const ts = L_.casarFila(nombre, ciudad, D.tiendas);
      if (!ts.length) { r.noEsta.push(nombre + (ciudad ? ` (${ciudad})` : '')); continue; }
      if (ts.length > 1) { r.varias.push(`${nombre}: ${ts.map(t => t.ciudad).join(', ')}`); continue; }
      const t = ts[0], antes = porTienda.get(t.id);
      if (!antes || L_.numTemporada(ultima) > L_.numTemporada(antes.ultima)) porTienda.set(t.id, { t, ultima });
    }
    for (const { t, ultima } of porTienda.values()) {
      const k = L_.estadoCompra(Object.assign({}, t, { crm: { ultima } }), D.campana);
      const x = { t, ultima, k };
      (k.nivel === 'alarma' ? r.inactivos : k.nivel === 'aviso' ? r.aviso : r.activos).push(x);
    }
    r.filas = [...porTienda.values()].map(({ t, ultima }) => ({ tienda_id: t.id, ultima }));
    return r;
  }
  const algunos = (l, n) => esc(l.slice(0, n).join(' · ')) + (l.length > n ? ` y ${l.length - n} más` : '');
  function cajaListado(l) {
    const opcion = (sel, conNada) => (conNada ? `<option value="-1" ${sel < 0 ? 'selected' : ''}>— no la hay —</option>` : '')
      + l.cab.map((c, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(c || 'Columna ' + (i + 1))}</option>`).join('');
    const r = repasoListado(l);
    const fila = x => `<p>${esc(x.t.nombre)} (${esc(x.t.ciudad)}) · ${x.k.nivel === 'alarma' ? `lleva <b>${L_.textoAnios(x.k.anios)}</b> sin comprar` : ''} · última temporada que compró: ${esc(tempNombre(x.k.ultima))}</p>`;
    return `<div class="caja"><h3><span class="num">2</span>Lo que cambia, antes de guardarlo</h3>
      <p style="margin:0">📄 <b>${esc(l.archivo)}</b>${l.hoja ? ` · pestaña «${esc(l.hoja)}» (la que tiene más filas)` : ''} · ${plural(l.filas.length, 'fila', 'filas')}</p>
      <div class="lst-cols">
        <label>Columna del nombre de la tienda<select data-col="nombre">${opcion(l.cols.nombre, false)}</select></label>
        <label>Columna de la ciudad<select data-col="ciudad">${opcion(l.cols.ciudad, true)}</select></label>
        <label>Columna de la última temporada que compró<select data-col="temporada">${opcion(l.cols.temporada, true)}</select></label>
      </div>
      <div class="lst-grupo"><b>${bird('cli', 20, true)} ⚠ ${plural(r.inactivos.length, 'inactivo', 'inactivos')}</b> (más de un año sin comprar). Saldrán en el mapa con el triángulo «!».${r.inactivos.map(fila).join('')}</div>
      <div class="lst-grupo"><b>${bird('cli', 20)} ${r.aviso.length} no ${r.aviso.length === 1 ? 'compró' : 'compraron'} el ${esc(tempNombre(D.campana))}</b>, pero sí el anterior.${r.aviso.map(fila).join('')}</div>
      <div class="lst-grupo"><b>${bird('cli', 20)} ✔ ${plural(r.activos.length, 'activo', 'activos')}.</b> Siguen comprando.</div>
      ${r.noEsta.length ? `<div class="lst-grupo"><b>✖ ${plural(r.noEsta.length, 'fila no es', 'filas no son')} de ningún punto de venta del cuadro</b> (no se guarda${r.noEsta.length === 1 ? '' : 'n'}):<p>${algunos(r.noEsta, 30)}</p>`
        + `<p class="nota">Si alguna es un cliente nuevo de Pedro García, se le pasa el listado a Claude: lo mete como punto de venta y después se vuelve a meter aquí el listado.</p></div>` : ''}
      ${r.varias.length ? `<div class="lst-grupo"><b>✖ ${plural(r.varias.length, 'fila tiene', 'filas tienen')} el nombre de varias tiendas</b>${l.cols.ciudad < 0 ? ': elige arriba la columna de la ciudad' : ''} (no se guarda${r.varias.length === 1 ? '' : 'n'}):<p>${algunos(r.varias, 30)}</p></div>` : ''}
      ${r.sinTemporada.length ? `<div class="lst-grupo"><b>✖ ${plural(r.sinTemporada.length, 'fila no dice', 'filas no dicen')} bien la temporada</b> (se entiende «V-2027», «Verano 2027», «SS27», «INV-26/27», «Invierno 26/27», «FW26»…; no se guarda${r.sinTemporada.length === 1 ? '' : 'n'}):<p>${algunos(r.sinTemporada, 30)}</p></div>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="boton" data-lst-guardar="1" ${r.filas.length ? '' : 'disabled'}>Guardar en el cuadro (${plural(r.filas.length, 'punto de venta', 'puntos de venta')})</button><button class="boton claro" data-lst-no="1">No guardarlo</button></div>
    </div>`;
  }
  function vistaListado() {
    const hist = D.listados.slice().reverse().map(l => `<p style="margin:3px 0">📋 <b>${esc(fechaDe(l.fecha))}</b> · ${esc(l.quien)} · «${esc(l.archivo)}»: ${plural(l.tiendas, 'punto de venta puesto al día', 'puntos de venta puestos al día')}</p>`).join('')
      || '<p class="nota" style="margin:0">Todavía no se ha metido ningún listado.</p>';
    $('#listado').innerHTML = `<div class="lst-pasos"><div class="caja"><h3><span class="num">1</span>Meter el listado del CRM</h3>
        <div class="lst-zona">📥 <b>Elige el Excel (.xlsx) o el .csv que os manda el CRM</b><br><input type="file" id="lst-archivo" accept=".xlsx,.csv,.txt"><br><span class="nota">O se le da a Claude: «te paso el listado de clientes del CRM».</span></div>
        <span class="error" id="lst-error" role="alert"></span></div>
      ${est.lst ? cajaListado(est.lst) : ''}
      <div class="caja"><h3>Listados ya metidos</h3>${hist}${D.listados.length ? '<button class="mini negro" data-lst-mapa="1" style="margin-top:8px">Verlo en el mapa</button>' : ''}</div>
      <p class="nota" id="lst-campana">La campaña de ahora: <b>${esc(tempNombre(D.campana))}</b>. Con ella se cuenta quién lleva más de un año sin comprar.${(() => { const u = (D.ajustes.campana_cambios || []).slice(-1)[0]; return u ? ` La cambió ${esc(u.quien)} el ${esc(fechaDe(u.fecha))}.` : ''; })()} Cuando empiece la siguiente, se le dice a Claude («ya estamos en la campaña de …»).</p></div>`;
    $('#lst-archivo').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const { filas, hoja } = await H_.leer(f);
        if (filas.length < 2) throw new Error('El archivo no trae filas de clientes (solo los títulos, o nada).');
        const cab = filas[0], cuerpo = filas.slice(1);
        est.lst = { archivo: f.name, hoja, cab, filas: cuerpo, cols: adivinaColumnas(cab) };
        vistaListado();
      } catch (er) { $('#lst-error').textContent = 'No se ha podido leer el archivo: ' + (er && er.message ? er.message : 'no se entiende'); }
    };
    document.querySelectorAll('#listado [data-col]').forEach(s => { s.onchange = () => { est.lst.cols[s.dataset.col] = +s.value; vistaListado(); }; });
  }
  function clicListado(e) {
    const b = e.target.closest('button');
    if (!b || !D) return;
    if (b.dataset.lstNo) { est.lst = null; return vistaListado(); }
    if (b.dataset.lstMapa) { est.zonaMapa = 'mundo'; est.paisMapa = 'Todos'; return ir('mapa'); }
    if (b.dataset.lstGuardar && est.lst) {
      const r = repasoListado(est.lst);
      if (!r.filas.length) return;
      return apuntarYPintar('listado_crm', { archivo: est.lst.archivo, filas: r.filas }, `el listado del CRM (${plural(r.filas.length, 'punto de venta', 'puntos de venta')})`, () => { est.lst = null; repintar(); });
    }
  }

  // ════════════════ Cómo buscamos ════════════════
  const TIPO_FUENTE = { instagram: '📸 Instagram', localizador: '🏷️ Localizador de tiendas', shopenauer: '🛍️ Shopenauer', otra: '🔎 Otra fuente' };
  const ENTRAN_TEXTO = {
    cadenas: ['Cadenas multimarca', 'Varias tiendas con el mismo nombre. Un pedido sirve para todas.'],
    solo_internet: ['Multimarca que solo vende por internet', 'Vende en todo el país, sin local.'],
    grandes_almacenes: ['Grandes almacenes', 'Tiendas grandes de muchas secciones y muchas marcas (los que ya son punto de venta se quedan como punto de venta).'],
    solo_hombre: ['Tiendas solo de hombre', 'Si venden hombre y mujer, entran siempre.'],
  };
  const QUE_VENDE_TEXTO = { primero_zapatos: 'Primero las que ya venden zapatos', solo_zapatos: 'Solo las que venden zapatos', da_igual: 'Da igual' };
  // El último cambio de unas reglas: «Cambiado por Candela el 04/12/2026»
  function ultimoCambio(claves) {
    const c = D.reglas.cambios.filter(x => Object.keys(x.campos).some(k => claves.includes(k))).pop();
    return c ? `<p class="ultimo">Último cambio: ${esc(c.quien)}, el ${esc(fechaDe(c.fecha))} a las ${esc(horaDe(c.fecha))}.</p>` : '';
  }
  const numero = (k, ancho) => { const [a, b] = L_.NUMEROS_DE_REGLA[k]; return `<input type="number" data-regla="${k}" min="${a}" max="${b}" step="1" value="${D.reglas[k] === null ? '' : D.reglas[k]}" ${ancho ? `style="width:${ancho}px"` : ''}>`; };
  function vistaBuscar() {
    const r = D.referencia, g = D.reglas;
    const quitando = id => est.quitando === id;
    const marcas = r.marcas.map(m => `<div class="mr${m.encendida ? '' : ' apagada'}"><span><b>${esc(m.nombre)}</b>${m.nota ? `<br><span class="nota">${esc(m.nota)}</span>` : ''}${m.puesta_por ? `<br><span class="nota puesta">La puso ${esc(m.puesta_por)}${m.puesta_el ? ` el ${esc(fechaCorta(m.puesta_el))}` : ''}.</span>` : ''}</span>`
      + `<span>${m.instagram ? esc(m.instagram) : '<span class="nota">— lo apunta Claude</span>'}</span>`
      + `<span class="est">${m.encendida ? '✔ Se usa al buscar' : '⏸ Apagada: no se usa'}${m.cambios.length ? `<br><span class="nota">${esc(m.cambios[m.cambios.length - 1].quien)}, ${esc(fechaDe(m.cambios[m.cambios.length - 1].fecha))}</span>` : ''}</span>`
      + (quitando('marca:' + m.id) ? `<button data-mr-quitar-si="${esc(m.id)}">Sí, quitarla</button><button data-quitar-no="1">No</button>`
        : `<button data-mr-on="${esc(m.id)}">${m.encendida ? '⏸ Apagar' : '▶ Encender'}</button><button data-mr-quitar="${esc(m.id)}">✕ Quitar</button>`) + '</div>').join('');
    const entran = g.entran || {};
    const tipos = `<div class="te"><span><b>Multimarca con tienda</b><br><span class="nota">La tienda normal: varias marcas y local en la calle.</span></span><span class="est">✔ Entran</span><span class="nota">siempre</span></div>`
      + L_.ENTRAN.map(k => `<div class="te"><span><b>${ENTRAN_TEXTO[k][0]}</b><br><span class="nota">${esc(ENTRAN_TEXTO[k][1])}</span></span><span class="est">${entran[k] ? '✔ Entran' : '✖ Fuera'}</span><button data-entran="${k}">${entran[k] ? 'Dejar fuera' : 'Que entren'}</button></div>`).join('');
    const encendidas = r.marcas.filter(m => m.encendida).map(m => m.nombre);
    const mejores = L_.mejoresPuntosDeVenta(D.tiendas, D.campana);
    const itemMejor = x => `<li><button class="mini" data-ficha="${esc(x.tienda.id)}" data-desde="buscar">${esc(x.tienda.nombre)}</button> · ${esc(x.tienda.ciudad || '')}${x.tienda.pais ? ', ' + esc(x.tienda.pais) : ''}`
      + `${L_.cuentaIg(x.tienda.instagram) ? ' · @' + esc(L_.cuentaIg(x.tienda.instagram)) : ''} · <span class="nota">${x.ultima ? 'última compra: ' + esc(L_.nombreTemporada(x.ultima)) : x.tienda.origen === 'propia' ? 'su tienda propia' : x.tienda.origen === 'web' || x.tienda.en_la_web ? 'en la web de Pedro García' : 'no sale en la web de Pedro García'}</span></li>`;
    const semillas = `<div class="te"><span><b>Las marcas de referencia</b><br><span class="nota">${encendidas.length ? esc(listaY(encendidas)) + ' (las de arriba).' : 'Ahora no hay ninguna encendida.'}</span></span><span class="est">✔ Se mira</span><span class="nota">siempre</span></div>`
      + `<div class="te"><span><b>Los mejores puntos de venta de Pedro García</b><br><span class="nota">Los activos (sin la alarma de más de un año sin comprar) que tienen Instagram, primero los que han comprado hace menos. Las tiendas buenas siguen a otras tiendas buenas.</span></span><span class="est">✔ Se mira</span><span class="nota">${plural(mejores.con.length, 'cuenta', 'cuentas')}</span></div>`
      + `<details class="mejores"><summary>Ver cuáles: ${plural(mejores.con.length, 'con Instagram', 'con Instagram')}${mejores.sin.length ? ` · ${plural(mejores.sin.length, 'activo', 'activos')} sin Instagram todavía` : ''}</summary>`
      + (mejores.con.length ? `<ol>${mejores.con.map(itemMejor).join('')}</ol>` : '<p class="nota">Ninguno tiene todavía su Instagram apuntado.</p>')
      + (mejores.sin.length ? `<p class="nota"><b>Les falta el Instagram</b> (Claude lo busca y lo apunta en su ficha; desde entonces se mira):</p><ol>${mejores.sin.map(itemMejor).join('')}</ol>` : '')
      + '</details>'
      + g.cuentas.map(c => `<div class="te"><span><b>${esc(c.nombre)}${c.instagram ? ' · ' + esc(c.instagram) : ''}</b><br><span class="nota">${esc(c.nota || '')}${c.nota ? ' ' : ''}Puesta por ${esc(c.puesta_por)} el ${esc(fechaCorta(c.puesta_el))}.</span></span><span class="est">${c.vale_sola ? '✔ Se mira · Vale sola (basta con ella)' : '✔ Se mira'}</span>`
        + (quitando('cuenta:' + c.id) ? `<span><button data-se-quitar-si="${esc(c.id)}">Sí, quitarla</button> <button data-quitar-no="1">No</button></span>` : `<button data-se-quitar="${esc(c.id)}">✕ Quitar</button>`) + '</div>').join('');
    const fuentes = D.fuentes.slice().sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
    const ultMarca = [...r.marcas.flatMap(m => m.cambios.map(c => ({ c, que: `${m.nombre}` }))), ...r.quitadas.map(q => ({ c: q, que: `quitó ${q.nombre}` }))].sort((a, b) => Date.parse(a.c.fecha) - Date.parse(b.c.fecha)).pop();
    const ultPrecio = r.cambios[r.cambios.length - 1];
    $('#buscar').innerHTML = `
      <p class="nota" style="margin:6px 0 0">Cada cambio se apunta con quién y cuándo, como todo lo demás. Claude lo lee antes de cada búsqueda.</p>
      <div class="bloque-b"><h3>① El nivel</h3>
        <p>Solo entran tiendas que vendan marcas de <b>${r.precio_minimo ? eur(r.precio_minimo) : '—'} o más</b> al público.</p>
        <label class="nivel">Precio mínimo al público <input id="nivel" type="number" min="1" step="10" value="${r.precio_minimo || ''}"> €</label>
        ${r.precio_minimo ? `<p class="nota">Por ejemplo, con ${eur(r.precio_minimo)}: un zapato de ${eur(r.precio_minimo - 20)} no llega; uno de ${eur(r.precio_minimo + 50)} sí.</p>` : ''}
        <p class="nota"><b>Siempre sin rebajas:</b> si el zapato está rebajado, cuenta el precio de antes (el tachado).</p>
        ${ultPrecio ? `<p class="ultimo">Último cambio: ${esc(ultPrecio.quien)}, el ${esc(fechaDe(ultPrecio.fecha))}: de ${ultPrecio.antes ? eur(ultPrecio.antes) : '—'} a ${eur(ultPrecio.ahora)}.</p>` : ''}
      </div>
      <div class="bloque-b"><h3>② Marcas de referencia</h3>
        <p>Claude busca las tiendas que llevan estas marcas: mira a quién siguen en Instagram y lo que pone en la web de cada tienda. <b>Las que llevan ${g.estrella_con || 2} o más salen con estrella ★.</b></p>
        <div class="mr cab"><span>Marca</span><span>Instagram</span><span>Estado</span><span></span><span></span></div>${marcas || '<p class="nota">No hay ninguna marca de referencia.</p>'}
        <div class="anadir"><input id="mr-nombre" aria-label="Nombre de la marca" placeholder="Nombre de la marca"><input id="mr-ig" aria-label="Su Instagram" placeholder="Su Instagram (@marca)"><button class="boton" id="mr-anadir">＋ Añadir marca</button></div>
        <p class="error" id="mr-error" role="alert"></p>
        ${r.quitadas.length ? `<p class="ultimo">Quitadas: ${r.quitadas.map(q => `${esc(q.nombre)} (${esc(q.quien)}, ${esc(fechaDe(q.fecha))})`).join(' · ')}.</p>` : ''}
        ${ultMarca ? `<p class="ultimo">Último cambio: ${esc(ultMarca.c.quien)}, el ${esc(fechaDe(ultMarca.c.fecha))} (${esc(ultMarca.que)}).</p>` : ''}
      </div>
      <div class="bloque-b"><h3>③ Qué tiendas entran</h3>${tipos}
        <p class="nota">Siempre fuera: ${esc(listaY(L_.SIEMPRE_FUERA))}.</p>${ultimoCambio(['entran'])}
      </div>
      <div class="bloque-b"><h3>④ Dónde mira Claude en Instagram</h3>
        <p>Claude mira a quién siguen estas cuentas. Ahí salen las boutiques.</p>${semillas}
        <div class="anadir"><input id="se-nombre" aria-label="Un showroom o un agente" placeholder="Un showroom o un agente, por ejemplo @showroom"><button class="boton" id="se-anadir">＋ Añadir cuenta</button></div>
        <p class="error" id="se-error" role="alert"></p>
        <label class="regla-n">Solo investiga las tiendas que siguen ${numero('minimo_cuentas')} o más de estas cuentas</label>
        <p class="nota">Con 2, salen menos tiendas pero mejores: así se encontraron las de Pasarela.${g.cuentas.some(c => c.vale_sola) ? ` Menos las que dicen «Vale sola (basta con ella)» (${esc(listaY(g.cuentas.filter(c => c.vale_sola).map(c => c.nombre)))}): un showroom del nivel de Pedro García sigue sobre todo a tiendas buenas, y las que sigue se miden aunque no las siga otra cuenta.` : ''}</p>${ultimoCambio(['minimo_cuentas'])}
      </div>
      <div class="bloque-b"><h3>⑤ Orden y fechas</h3>
        <label class="regla-n">Qué vende <select data-regla="que_vende">${L_.QUE_VENDE.map(k => `<option value="${k}" ${g.que_vende === k ? 'selected' : ''}>${QUE_VENDE_TEXTO[k]}</option>`).join('')}</select></label>
        <label class="regla-n">Estrella ★ si lleva ${numero('estrella_con')} o más marcas de referencia</label>
        <label class="regla-n">Sigue abierta si su última reseña o publicación es de hace menos de ${numero('abierta_meses')} meses</label>
        <label class="regla-n">Volver a mirar cada tienda cada ${numero('volver_a_mirar_meses')} meses</label>
        ${ultimoCambio(['que_vende', 'estrella_con', 'abierta_meses', 'volver_a_mirar_meses'])}
      </div>
      <div class="bloque-b"><h3>⑥ Fuentes ya miradas</h3>
        <p>Lo que ya se ha mirado, para no mirarlo dos veces. Claude lo apunta solo cada vez que busca.</p>
        <div class="fu cab"><span>Fuente</span><span>País</span><span>Tiendas que entran</span><span>Qué pasó</span></div>
        ${fuentes.map(f => `<div class="fu"><span><b>${esc(f.cuenta)}</b><br><span class="nota">${TIPO_FUENTE[f.tipo] || ''} · ${esc(fechaDe(f.fecha))} · ${esc(f.quien)}</span></span><span>${esc(f.pais || 'Todo el mundo')}</span>`
          + `<span class="${f.en_marcha || f.tiendas_salieron ? '' : 'cero'}">${f.en_marcha ? '⏳ mirando' : f.tiendas_salieron === 0 ? '0 — no sirve' : f.tiendas_salieron}</span><span>${esc(f.nota || '')}</span></div>`).join('') || '<p class="nota">Todavía no se ha mirado ninguna fuente.</p>'}
      </div>`;
    document.querySelectorAll('#buscar [data-regla]').forEach(x => { x.onchange = () => cambiaRegla(x); });
    $('#nivel').onchange = () => {
      const v = Number($('#nivel').value);
      if (!(v > 0) || !Number.isInteger(v)) { avisar('⚠ El precio mínimo tiene que ser un número de euros mayor que 0, sin decimales.', true); return vistaBuscar(); }
      if (v === r.precio_minimo) return;
      apuntarYPintar('precio_minimo_cambia', { precio: v }, `el precio mínimo: ${eur(v)}`);
    };
  }
  const REGLA_NOMBRE = { volver_a_mirar_meses: 'los meses para volver a mirar', abierta_meses: 'los meses para saber si sigue abierta',
    estrella_con: 'las marcas para la estrella', minimo_cuentas: 'las cuentas que tienen que seguirla', que_vende: 'qué vende' };
  function cambiaRegla(x) {
    const k = x.dataset.regla, v = k === 'que_vende' ? x.value : Number(x.value);
    const mal = L_.fallaRegla(k, v, true);
    if (mal || x.value === '') { avisar('⚠ No se ha guardado: ' + (mal ? mal.replace(/«([a-z_]+)»/g, (m, c) => REGLA_NOMBRE[c] || c.replace(/_/g, ' ')) : 'falta el número') + '.', true); return vistaBuscar(); }
    if (v === D.reglas[k]) return;
    apuntarYPintar('regla_cambia', { campos: { [k]: v } }, 'la regla de búsqueda');
  }
  function clicBuscar(e) {
    const b = e.target.closest('button');
    if (!b || !D) return;
    const d = b.dataset, r = D.referencia;
    if (d.quitarNo) { est.quitando = null; return vistaBuscar(); }
    if (d.mrOn) {
      const m = r.marcas.find(x => x.id === d.mrOn);
      return apuntarYPintar('marca_cambia', { marca_id: m.id, campos: { encendida: !m.encendida } }, `${m.encendida ? 'apagar' : 'encender'} ${m.nombre}`);
    }
    if (d.mrQuitar) { est.quitando = 'marca:' + d.mrQuitar; return vistaBuscar(); }
    if (d.mrQuitarSi) { const m = r.marcas.find(x => x.id === d.mrQuitarSi); est.quitando = null; return apuntarYPintar('marca_quita', { marca_id: d.mrQuitarSi }, `quitar ${m ? m.nombre : 'la marca'}`); }
    if (d.seQuitar) { est.quitando = 'cuenta:' + d.seQuitar; return vistaBuscar(); }
    if (d.seQuitarSi) { const c = D.reglas.cuentas.find(x => x.id === d.seQuitarSi); est.quitando = null; return apuntarYPintar('cuenta_quita', { cuenta_id: d.seQuitarSi }, `quitar ${c ? c.nombre : 'la cuenta'}`); }
    if (d.entran) return apuntarYPintar('regla_cambia', { campos: { entran: { [d.entran]: !(D.reglas.entran || {})[d.entran] } } }, `qué tiendas entran: ${ENTRAN_TEXTO[d.entran][0].toLowerCase()}`);
    if (b.id === 'mr-anadir') {
      const err = t => { $('#mr-error').textContent = t; };
      const n = $('#mr-nombre').value.trim(), ig = arroba($('#mr-ig').value.trim());
      if (!n) return err('Escribe primero el nombre de la marca.');
      if (ig && !RE_IG.test(ig)) return err('El Instagram tiene que ser como «@marca».');
      if (r.marcas.some(m => L_.claveNombre(m.nombre) === L_.claveNombre(n))) return err(`${n} ya está en la lista.`);
      const conIg = ig && r.marcas.find(m => L_.cuentaIg(m.instagram) === L_.cuentaIg(ig));
      if (conIg) return err(`El Instagram ${ig} ya es de ${conIg.nombre}, que ya está en la lista.`);
      const base = L_.sinTildes(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'marca';
      const id = r.marcas.some(m => m.id === base) ? idNuevo(base) : base;
      return apuntarYPintar('marca_nueva', { marca: { id, nombre: n, instagram: ig || null, encendida: true } }, `la marca ${n}. Claude la usa desde la próxima búsqueda`);
    }
    if (b.id === 'se-anadir') {
      const err = t => { $('#se-error').textContent = t; };
      const txt = $('#se-nombre').value.trim();
      if (!txt) return err('Escribe primero el nombre o el Instagram de la cuenta.');
      const m = /@([A-Za-z0-9._]+)/.exec(txt);
      const ig = m ? '@' + m[1] : null;
      const nombre = (txt.replace(/@[A-Za-z0-9._]+/, '').replace(/[·,\s]+$/, '').trim()) || ig;
      if (D.reglas.cuentas.some(c => L_.claveNombre(c.nombre) === L_.claveNombre(nombre) || (ig && L_.cuentaIg(c.instagram) === L_.cuentaIg(ig)))) return err(`${nombre} ya está en la lista.`);
      const marca = r.marcas.find(m => (ig && L_.cuentaIg(m.instagram) === L_.cuentaIg(ig)) || L_.claveNombre(m.nombre) === L_.claveNombre(nombre));
      if (marca) return err(`${marca.nombre} ya es una marca de referencia (②): Claude ya mira su Instagram siempre.`);
      return apuntarYPintar('cuenta_nueva', { cuenta: { id: idNuevo('cuenta-' + nombre), nombre, instagram: ig, nota: '' } }, `la cuenta ${nombre}`);
    }
  }

  // ════════════════ Pedírselo a Claude ════════════════
  function vistaClaude() {
    const nombres = l => l.slice(0, 12).map(t => `<button data-ficha="${esc(t.id)}" data-desde="claude">${esc(t.nombre)}</button>`).join(' · ') + (l.length > 12 ? ` y ${l.length - 12} más` : '');
    const pe = L_.pendientes(D, hoy());   // lo mismo que cuenta «node programa/comprobar.js pendientes»
    const mirar = pe.volver_a_mirar, ig = pe.buscar_por_instagram, tocan = pe.sin_mirar;
    const meses = D.reglas.volver_a_mirar_meses;
    let h = mirar.length ? `🔄 <b>Para volver a mirar: ${plural(mirar.length, 'tienda', 'tiendas')}.</b> <span class="pend-lista">${nombres(mirar)}</span><br><span class="nota">Claude las mira al decirle «mira las pendientes», y en cada ficha sale lo que ha cambiado.</span>`
      : '🔄 Nada pendiente de volver a mirar.' + (mirando ? '' : ' En cada ficha está el botón «Volver a mirar esta tienda».');
    h += ig.length ? `<br><br>📸 <b>Buscar por su Instagram: ${plural(ig.length, 'tienda', 'tiendas')}.</b> <span class="pend-lista">${nombres(ig)}</span><br><span class="nota">Claude mira a quién siguen y quién les sigue, despacio y solo mirando.</span>`
      : '<br><br>📸 Nada pendiente de buscar por Instagram.' + (mirando ? '' : ' En cada ficha está el botón «Buscar tiendas por su Instagram».');
    if (tocan.length) h += `<br><br>⚠ <b>Hace más de ${plural(meses, 'mes', 'meses')} que no se ${tocan.length === 1 ? 'mira' : 'miran'}: ${plural(tocan.length, 'candidata', 'candidatas')}.</b> <span class="pend-lista">${nombres(tocan)}</span> <button class="mini negro" id="pedir-vencidas">Pedir a Claude que las vuelva a mirar</button>`;
    $('#pend-mirar').innerHTML = h;
    pintaIdeas();
    const b = $('#pedir-vencidas');
    if (b) b.onclick = () => apuntarYPintar('pedido', { pedido: 'volver_a_mirar', tiendas: tocan.map(t => t.id) }, `volver a mirar ${plural(tocan.length, 'candidata', 'candidatas')}`);
  }

  // «💡 Ideas»: las de datos/ideas.json, para valorarlas y, si gustan, pedírselas a su Claude con el texto de cada una
  function pintaIdeas() {
    const r = L_.ideas(leido && leido.base ? leido.base.ideas : null);
    let h = '<h2 class="serif">💡 Ideas</h2><p class="nota">Ideas para mejorar el cuadro. Si os gusta una, copiad su texto y pegadlo en vuestro Claude: os la hace con vuestra cuenta.</p>';
    h += r.lista.map((i, n) => `<div class="idea"><h3>💡 ${esc(i.titulo)}</h3><p><b>Qué es:</b> ${esc(i.que_es)}</p><p><b>Un ejemplo:</b> ${esc(i.ejemplo)}</p>`
      + (i.bloques.length ? `<p><b>${esc(i.titulo_bloques)}</b></p><ul class="bloques">${i.bloques.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '')
      + `<p><b>El texto para tu Claude:</b></p><textarea readonly rows="7" data-idea-texto="${n}" aria-label="El texto para tu Claude: ${esc(i.titulo)}">${esc(i.texto_para_claude)}</textarea>`
      + `<p><button class="mini" data-idea-copiar="${n}">📋 Copiar el texto</button> <span class="nota" data-idea-copiada="${n}" role="status"></span></p></div>`).join('')
      || '<p class="nota">Todavía no hay ninguna idea.</p>';
    if (r.noSeLee) h += `<p>⏳ <b>Las ideas aún no se pueden leer</b> (${C_.NO_SE_LEE}). Espera un poco y pulsa «${VOLVER_A_LEER}».</p>`;
    else if (r.roto) h += '<p>⚠ <b>El archivo de las ideas está roto: no se puede leer.</b> Díselo a Claude.</p>';
    else if (r.incompletas) h += `<p>⚠ ${plural(r.incompletas, 'idea no está completa', 'ideas no están completas')} y no ${r.incompletas === 1 ? 'sale' : 'salen'}. Díselo a Claude.</p>`;
    $('#ideas').innerHTML = h;
  }
  async function copiarIdea(n) {
    const t = $(`[data-idea-texto="${n}"]`), dice = $(`[data-idea-copiada="${n}"]`);
    if (!t || !dice) return;
    try { await navigator.clipboard.writeText(t.value); dice.textContent = '✔ Copiado. Pégalo en tu Claude.'; } catch (e) {
      t.focus(); t.select();
      dice.textContent = '⚠ No se ha podido copiar: el texto ya está marcado. ' + (EN_WINDOWS ? 'Pulsa Ctrl y C a la vez.' : 'Pulsa ⌘ (command) y C a la vez.');
    }
  }

  // ════════════════ «🤖 Conectar con Claude» ════════════════
  /* Dos pasos: bajarse Claude (el de su ordenador) y pegarle un texto. El texto es para su ordenador (Mac o Windows) y para
     quien es (Candela es la dueña: la carpeta está en su «Mi unidad»; a Claudia y a Zahara se la ha compartido Candela, y les
     sale en «Compartido conmigo» hasta que tienen el acceso directo). Lo demás lo hace su Claude: encontrar la carpeta, el
     acceso directo si falta, y decirle dónde se elige el modelo. Si no se sabe quién es o qué ordenador tiene, se pregunta antes. */
  const DUENA = 'Candela';
  let sistemaConectar = SISTEMA;
  const eligiendo = { quien: false, sis: false };   // tras «Cambiar»: se vuelve a preguntar, sin borrar nada hasta que elija
  function textoConectar(quien, sis) {
    const mac = sis === 'mac', duena = quien === DUENA;
    const donde = mac ? 'en el Mac, en la carpeta ~/Library/CloudStorage/GoogleDrive-<mi correo>/, dentro de «Mi unidad» (o «My Drive»)'
      : 'en Windows, en la unidad de Google Drive (normalmente G:), dentro de «Mi unidad» (o «My Drive»)';
    const falta = duena
      ? 'Es mía: la subí yo a mi Drive. Si no la encuentras, dime en una frase qué pasa y qué hago.'
      : `Me la ha compartido ${DUENA}, así que en Google Drive me sale en «Compartido conmigo». Si no está en «Mi unidad», ponle tú un acceso directo en «Mi unidad» si puedes; si no, dime el clic exacto: en drive.google.com, «Compartido conmigo» → clic derecho en la carpeta → «Organizar» → «Añadir acceso directo» → «Mi unidad» → «Añadir». A los pocos segundos sale en mi ordenador.`;
    return `Hola, Claude. Soy ${quien} y tengo ${mac ? 'un Mac' : 'un ordenador con Windows'}. Trabajo con el cuadro «Puntos de venta Pedro García»: buscamos tiendas que puedan vender Pedro García y apuntamos lo que sabemos de cada una. Prepárate para ayudarme y hazlo tú todo lo que puedas. Yo solo pulso lo que tú no puedes (mis contraseñas y «Permitir»). Háblame en español sencillo, un paso cada vez.\n\n`
      + '1. Si desde aquí no puedes mirar mis carpetas ni hacer cosas en mi ordenador, dime exactamente qué pulso para dártelo, y seguimos.\n'
      + `2. Busca la carpeta «Puntos de venta Pedro García» de mi Google Drive: ${donde}. ${falta}\n`
      + '3. Cuando la tengas, trabaja con esa carpeta. Si hace falta que te dé permiso, dime qué pulso.\n'
      + '4. Dime dónde elijo el modelo y el esfuerzo: quiero Opus 5.5 con esfuerzo Alto. Si se me acaban los tokens muy rápido, para lo sencillo, esfuerzo Medio.\n'
      + '5. Lee su CLAUDE.md y explícame en 3 líneas qué te puedo pedir: buscar tiendas, mirar su Instagram, rellenar sus fichas…';
  }
  function pintaConectar() {
    const quien = eligiendo.quien ? '' : quienSoy(), sis = eligiendo.sis ? '' : sistemaConectar, listo = !!(quien && sis);
    $('#conectar-quien').hidden = !!quien;
    $('#conectar-sistema').hidden = !!sis;
    $('#conectar-pasos').hidden = !listo;
    $('#conectar-cambiar').hidden = !listo;
    $('#conectar-copiado').textContent = '';
    $('#conectar-para').textContent = listo ? `Para ${quien}, con ${sis === 'mac' ? 'Mac' : 'Windows'}.` : '';
    if (!listo) return;
    $('#conectar-boton-bajar').innerHTML = sis === 'mac' ? 'pulsa <b>«Download for macOS»</b> (bajar para Mac).'
      : 'en la fila <b>«Windows»</b>, pulsa <b>«Download»</b> (bajar). Si tu Windows es ARM, la fila <b>«Windows (arm 64)»</b>.';
    const texto = textoConectar(quien, sis);
    $('#conectar-texto').value = texto;
    // La aplicación de Claude (Mac y Windows) abre una conversación nueva con el texto ya escrito: no lo envía, lo envía ella
    $('#conectar-abrir').href = 'claude://claude.ai/new?q=' + encodeURIComponent(texto);
    $('#conectar-pegar').textContent = `En Claude, pégalo (${sis === 'mac' ? '⌘ y V' : 'Ctrl y V'} a la vez) y pulsa Enviar.`;
  }
  function abrirConectar() {
    const d = $('#conectar');
    sistemaConectar = SISTEMA;
    eligiendo.quien = eligiendo.sis = false;
    pintaConectar();
    if (!d.open) d.showModal();
    const f = d.querySelector('#conectar-quien:not([hidden]) button, #conectar-sistema:not([hidden]) button, #conectar-abrir');
    if (f) f.focus();
  }
  function clicConectar(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.conectarQuien) { eligiendo.quien = false; ponerPersona(b.dataset.conectarQuien); pintaConectar(); }
    else if (b.dataset.conectarSistema) { eligiendo.sis = false; sistemaConectar = b.dataset.conectarSistema; pintaConectar(); }
    else if (b.id === 'conectar-cambiar') { eligiendo.quien = eligiendo.sis = true; pintaConectar(); }
    else if (b.id === 'conectar-copiar') return copiarConectar();
    else if (b.id === 'conectar-cerrar') return $('#conectar').close();
    else return;
    const f = $('#conectar').querySelector('#conectar-quien:not([hidden]) button, #conectar-sistema:not([hidden]) button, #conectar-abrir');
    if (f) f.focus();
  }
  // Si no se puede copiar (Chrome no deja), el texto queda marcado para copiarlo a mano
  async function copiarConectar() {
    const t = $('#conectar-texto'), dice = $('#conectar-copiado');
    try { await navigator.clipboard.writeText(t.value); dice.textContent = '✔ Copiado. Ahora pégalo en Claude.'; } catch (e) {
      t.focus(); t.select();
      dice.textContent = '⚠ No se ha podido copiar: el texto ya está marcado. ' + (sistemaConectar === 'mac' ? 'Pulsa ⌘ (command) y C a la vez.' : 'Pulsa Ctrl y C a la vez.');
    }
  }

  // ════════════════ Los PDF ════════════════
  /* Cada ficha va en una hoja A4. Antes de imprimir se mide cada hoja: si una ficha es más larga que la hoja
     (muchas marcas, muchos puntos de venta cerca), se encoge lo justo para que quepa.
     La hoja no deja margen de página: así Chrome no tiene sitio para poner la fecha ni la ruta del archivo. */
  const ALTO_HOJA = 297 * 96 / 25.4;   // 297 mm en puntos de pantalla
  let tituloAntes = null;
  async function imprimirFicha(t) {
    const f0 = (t.fotos || [])[0];
    if (f0) await urlFoto(t.id, f0.archivo);
    imprimir([t], nombreDeArchivo('Ficha - ' + t.nombre + ' - ' + t.ciudad), true);
  }
  function imprimir(lista, nombrePdf, conFoto) {
    const cab = `<div class="cab">${D_.logo()}<span class="mayus">Puntos de venta en el mundo</span></div>`;
    const imp = $('#imprimir');
    pdfConFoto = !!conFoto;
    try { imp.innerHTML = lista.map(t => `<div class="hoja">${cab}${htmlFicha(t, false, true)}</div>`).join(''); } finally { pdfConFoto = false; }
    const imgs = [...imp.querySelectorAll('img')];
    // Con foto, se espera a que esté lista para medir la hoja
    if (imgs.length) Promise.all(imgs.map(i => i.decode().catch(() => {}))).then(() => medirEImprimir(imp, nombrePdf));
    else medirEImprimir(imp, nombrePdf);
  }
  function medirEImprimir(imp, nombrePdf) {
    imp.classList.add('midiendo');
    // Al encoger mucho, las letras se redondean y la hoja crece un poco: se vuelve a medir hasta que cabe
    imp.querySelectorAll('.hoja').forEach(h => {
      for (let i = 0; i < 6; i++) {
        const alto = h.getBoundingClientRect().height;
        if (alto <= ALTO_HOJA - 4) break;
        const z = parseFloat(h.style.zoom) || 1;
        h.style.zoom = String(Math.floor(z * (ALTO_HOJA - 8) / alto * 1000) / 1000);
      }
    });
    imp.classList.remove('midiendo');
    if (tituloAntes === null) tituloAntes = document.title;
    document.title = nombrePdf;   // Chrome lo propone como nombre del PDF
    window.print();
  }
  window.addEventListener('afterprint', () => {
    $('#imprimir').innerHTML = '';
    if (tituloAntes !== null) { document.title = tituloAntes; tituloAntes = null; }
  });
  const nombreDeArchivo = t => String(t).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  function nombrePdfLista(l) {
    const zona = est.zonaLista === 'mundo' ? 'todo el mundo' : L_.NOMBRE_ZONA[est.zonaLista];
    const que = { todas: '', cli: 'puntos de venta', cand: 'candidatas', mej: 'las mejores candidatas', dor: 'más de un año sin comprar' }[est.tipo];
    return nombreDeArchivo(['Puntos de venta Pedro García', est.paisLista !== 'Todos' ? est.paisLista : zona, que, plural(l.length, 'ficha', 'fichas')].filter(Boolean).join(' - '));
  }

  // ════════════════ Los clics ════════════════
  document.addEventListener('click', e => {
    if (e.detail > 1 && e.target.closest && e.target.closest('button,[role=button],a,.chip') && !e.target.closest('.leaflet-container')) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('click', e => {
    if (!D) return;
    const b = e.target.closest('[data-ficha],[data-dormidos],[data-pdf-ficha],[data-volver],[data-tipo],[data-nueva],[data-idea-copiar],#pdf-lista,#mirar-lista,#pestanas button,#ver button');
    if (!b) return;
    if (b.dataset.ideaCopiar) return copiarIdea(b.dataset.ideaCopiar);
    if (b.dataset.nueva) { if (est.vista !== 'nueva') est.antesDeNueva = est.vista; return ir('nueva'); }
    if (b.id === 'mirar-lista') return pedirMirarLista();
    if (b.matches('#pestanas button')) return ir(b.dataset.v);
    if (b.matches('#ver button')) { est.ver = b.dataset.ver; return vistaMapa(); }
    if (b.id === 'pdf-lista') { const l = filtradas(); return imprimir(l, nombrePdfLista(l)); }
    if (b.dataset.ficha) return abrirFicha(b.dataset.ficha, b.dataset.desde || 'lista');
    if (b.dataset.dormidos !== undefined) { est.tipo = 'dor'; est.zonaLista = b.dataset.dormidos || 'mundo'; est.paisLista = b.dataset.pais || 'Todos'; est.agente = 'todos'; return ir('lista'); }
    if (b.dataset.pdfFicha) { const t = porId(b.dataset.pdfFicha); if (t) imprimirFicha(t); return; }
    if (b.dataset.volver) return ir(est.volverA, est.bajadaVolver);
    if (b.dataset.tipo) { est.tipo = b.dataset.tipo; est.zonaLista = 'mundo'; est.paisLista = 'Todos'; est.agente = 'todos'; return ir('lista'); }
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.fila[data-ficha]')) { e.preventDefault(); e.target.click(); }
  });

  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-conectar]')) abrirConectar(); });
  $('#conectar').addEventListener('click', clicConectar);
  $('#ficha').addEventListener('click', clicFicha);
  $('#v-agentes').addEventListener('click', clicAgentes);
  $('#listado').addEventListener('click', clicListado);
  $('#buscar').addEventListener('click', clicBuscar);
  $('#circulo-escritorio').innerHTML = D_.logo();
  arranque();
})();
