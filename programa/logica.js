/* Puntos de venta Pedro García en el mundo · la lógica, sin pantalla.
   Temporadas, distancias, juntar la base con los cambios de cada persona, filtros y orden.
   Se usa en la página y en las pruebas (Node). */
(function (raiz) {
  'use strict';

  // ── Las zonas del mapa: [código, nombre, recuadro del mapa [[sur, oeste], [norte, este]]] ──
  const ZONAS = [
    ['mundo', '🌍 Todo el mundo', [[-50, -170], [72, 180]]],
    ['ibe', 'España, Portugal y Andorra', [[36, -9.6], [43.9, 4.4]]],
    ['eur', 'Europa', [[35, -11], [66, 32]]],
    ['nam', 'Norteamérica', [[24, -125], [55, -65]]],
    ['lat', 'Latinoamérica y Caribe', [[-55, -110], [30, -34]]],
    ['rus', 'Rusia', [[41, 27], [78, 180]]],
    ['asi', 'Asia', [[-10, 60], [50, 146]]],
    ['med', 'Oriente Medio', [[12, 26], [42, 63]]],
    ['afr', 'África', [[-35, -18], [37, 52]]],
    ['oce', 'Oceanía e islas del Pacífico', [[-47, 110], [20, 210]]],
  ];
  const NOMBRE_ZONA = Object.fromEntries(ZONAS.map(z => [z[0], z[1]]));

  // ── Temporadas: V-2023 = «verano 2023»; INV-23/24 = «invierno 23/24» ──
  const RE_VERANO = /^V-(\d{4})$/;
  const RE_INVIERNO = /^INV-(\d{2})\/(\d{2})$/;
  function esTemporada(t) {
    if (typeof t !== 'string') return false;
    if (RE_VERANO.test(t)) return true;
    const m = RE_INVIERNO.exec(t);
    return !!m && (+m[1] + 1) % 100 === +m[2];
  }
  // Un número por temporada, en orden: invierno 26/27 (4053) va justo antes del verano 2027 (4054)
  function numTemporada(t) {
    if (!esTemporada(t)) return null;
    const v = RE_VERANO.exec(t);
    if (v) return +v[1] * 2;
    const i = RE_INVIERNO.exec(t);
    return (2000 + +i[2]) * 2 - 1;
  }
  function nombreTemporada(t) {
    if (!esTemporada(t)) return '';
    const v = RE_VERANO.exec(t);
    if (v) return 'verano ' + v[1];
    const i = RE_INVIERNO.exec(t);
    return 'invierno ' + i[1] + '/' + i[2];
  }
  function ultimaTemporada(lista) {
    const buenas = (lista || []).filter(esTemporada);
    if (!buenas.length) return '';
    return buenas.reduce((a, b) => (numTemporada(b) > numTemporada(a) ? b : a));
  }
  function textoAnios(n) { return n + (n === 1 ? ' año' : ' años'); }

  /* Cómo va de compras un punto de venta, según la campaña que se vende ahora.
     nivel: 'alarma' = lleva más de un año sin comprar (dos temporadas o más sin comprar)
            'aviso'  = solo se ha saltado la campaña de ahora
            ''       = compra, o no se sabe (sin temporadas) */
  function estadoCompra(tienda, campana) {
    // Lo que se sabe: las temporadas de Pasarela y la última del listado del CRM. Cuenta la más nueva de todas.
    const temps = [].concat((tienda && tienda.pasarela && tienda.pasarela.temporadas) || [],
      tienda && tienda.crm && tienda.crm.ultima ? [tienda.crm.ultima] : []);
    const ultima = ultimaTemporada(temps);
    const nc = numTemporada(campana);
    if (!ultima || nc === null) return { ultima: '', nivel: '', anios: 0 };
    const d = nc - numTemporada(ultima);
    return {
      ultima,
      nivel: d >= 2 ? 'alarma' : d === 1 ? 'aviso' : '',
      anios: d > 0 ? Math.floor(d / 2) : 0,
    };
  }

  // ── Distancia en km entre dos puntos {lat, lng} ──
  function km(a, b) {
    const r = Math.PI / 180;
    const d1 = (b.lat - a.lat) * r, d2 = (b.lng - a.lng) * r;
    const h = Math.sin(d1 / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(d2 / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /* Minutos andando (aprox.): no hay servicio de rutas. Se mide en línea recta y se cuenta que por las calles
     se anda un 30 % más (DESVIO), a 5 km/h. Siempre se dice «a unos». */
  const KMH_ANDANDO = 5, DESVIO = 1.3;
  const minutosAndando = d => Math.max(1, Math.ceil(d * DESVIO / KMH_ANDANDO * 60));
  const sinTildes = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  // La misma ciudad aunque se escriba distinto: «Donostia / San Sebastián» = «Donostia-San Sebastián», «İstanbul» = «Istanbul»
  // y la misma ciudad en español, en inglés o en su idioma: «Nueva York» = «New York», «Milán» = «Milano», «Múnich» = «München»
  const CIUDAD_IGUAL = {};
  for (const [c, otras] of Object.entries({
    newyork: ['nuevayork'], london: ['londres'], milano: ['milan'], firenze: ['florencia', 'florence'], venezia: ['venecia', 'venice'],
    torino: ['turin'], napoli: ['napoles'], genova: ['genoa', 'genes'], bologna: ['bolonia'], padova: ['padua'], mantova: ['mantua'],
    roma: ['rome'], munchen: ['munich', 'muenchen'], koln: ['colonia', 'cologne', 'koeln'], nurnberg: ['nuremberg', 'nuernberg'],
    frankfurt: ['francfort'], hamburg: ['hamburgo'], dusseldorf: ['duesseldorf'], geneve: ['ginebra', 'geneva', 'genf'],
    zurich: ['zuerich'], luzern: ['lucerna', 'lucerne'], basel: ['basilea', 'bale'], wien: ['viena', 'vienna'], praha: ['praga', 'prague'],
    warszawa: ['varsovia', 'warsaw'], kobenhavn: ['københavn', 'copenhague', 'copenhagen'], stockholm: ['estocolmo'],
    lisboa: ['lisbon', 'lisbonne'], porto: ['oporto'], athina: ['atenas', 'athens', 'athenes'], thessaloniki: ['tesalonica', 'salonica'],
    bruxelles: ['bruselas', 'brussels', 'brussel'], antwerpen: ['amberes', 'antwerp', 'anvers'], denhaag: ['lahaya', 'thehague'],
    marseille: ['marsella'], nice: ['niza'], bordeaux: ['burdeos'], strasbourg: ['estrasburgo'], edinburgh: ['edimburgo'],
    moskva: ['moscu', 'moscow'], tokyo: ['tokio'], beijing: ['pekin'], philadelphia: ['filadelfia'], neworleans: ['nuevaorleans'],
    // y las abreviaturas, solo como primera palabra: «Mt Pleasant» = «Mount Pleasant», «St. Louis» = «Saint Louis»
    mount: ['mt'], saint: ['st'], sainte: ['ste'], fort: ['ft'],
  })) for (const o of [c, ...otras]) CIUDAD_IGUAL[o] = c;
  const memoCiudad = new Map();
  const claveCiudad = t => {
    const k = String(t == null ? '' : t);
    let v = memoCiudad.get(k);
    if (v === undefined) {
      // Por palabras enteras, al principio: «Nueva York (NY)» → «newyork» + «ny»; «Romentino» o «Nizas» no se tocan
      const p = sinTildes(k).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      for (let n = Math.min(3, p.length); n >= 1; n--) {
        const o = p.slice(0, n).join('');
        if (CIUDAD_IGUAL[o]) { p.splice(0, n, CIUDAD_IGUAL[o]); break; }
      }
      v = p.join('');
      if (memoCiudad.size > 50000) memoCiudad.clear();
      memoCiudad.set(k, v);
    }
    return v;
  };
  const mismaCiudad = (a, b) => !!claveCiudad(a.ciudad) && claveCiudad(a.ciudad) === claveCiudad(b.ciudad) && a.pais === b.pais;

  // 0,996 km → «1,0 km» (no «1000 m»); 0,004 km → «menos de 10 m»
  function textoDistancia(d) {
    const m = Math.round(d * 100) * 10;
    if (m >= 1000) return d.toFixed(1).replace('.', ',') + ' km';
    return m < 10 ? 'menos de 10 m' : m + ' m';
  }
  /* El punto de venta abierto de Pedro García más cercano a una tienda. Solo un dato, sin aviso ni umbral.
     Una tienda sin su sitio exacto está puesta en el centro de su ciudad: ese punto no sirve para medir dentro de la ciudad.
     Por eso, si a una de las dos le falta el sitio y están en la misma ciudad, se dice solo eso (misma_ciudad), sin distancia;
     y si están en ciudades distintas, la distancia va en km (los minutos andando solo con las dos en su sitio exacto). */
  function masCercano(tienda, todas) {
    if (!tienda || typeof tienda.lat !== 'number' || typeof tienda.lng !== 'number') return null;
    const exacta = tienda.sitio_exacto !== false;
    let mejor = null, enLaCiudad = null;
    for (const c of todas) {
      if (c === tienda || c.id === tienda.id || c.tipo !== 'punto_de_venta' || cerrada(c) || typeof c.lat !== 'number' || typeof c.lng !== 'number') continue;
      const d = km(tienda, c), ambas = exacta && c.sitio_exacto !== false;
      if (!ambas && mismaCiudad(tienda, c)) { if (!enLaCiudad) enLaCiudad = c; continue; }
      if (!mejor || d < mejor.distancia) mejor = { tienda: c, distancia: d, exacta: ambas };
    }
    // En la misma ciudad sin poder medir, cuenta como lo más cerca, salvo que haya uno medido a menos de un kilómetro
    if (enLaCiudad && !(mejor && mejor.exacta && mejor.distancia < 1)) return { tienda: enLaCiudad, distancia: null, exacta: false, misma_ciudad: true };
    return mejor;
  }
  // 4,8 km → «4,8 km»; 1234,5 km → «1.235 km»
  const textoKm = d => (d < 10 ? d.toFixed(1).replace('.', ',') : String(Math.round(d)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')) + ' km';
  // La línea discreta de una candidata: «A unos 12 min andando del punto de venta de Pedro García más cercano: X» (en km si pasa de 60 min)
  function textoMasCercano(m) {
    if (!m) return '';
    if (m.misma_ciudad) return `En su misma ciudad hay un punto de venta de Pedro García: ${m.tienda.nombre}`;
    const min = minutosAndando(m.distancia);
    return `${m.exacta && min <= 60 ? (min === 1 ? 'A 1 min andando' : `A unos ${min} min andando`) : 'A unos ' + textoKm(m.distancia)} del punto de venta de Pedro García más cercano: ${m.tienda.nombre}`;
  }

  // ── Juntar la base con los cambios de cada persona ──
  const TIPOS = ['punto_de_venta', 'candidata'];
  // Lo que un cambio puede tocar de una tienda. Lo que viene de Pasarela o de la web no se toca.
  const CAMPOS_QUE_CAMBIAN = ['tipo', 'nombre', 'direccion', 'ciudad', 'pais', 'lat', 'lng', 'sitio_exacto', 'marcas',
    'instagram', 'telefono', 'correo', 'quien_manda', 'vende', 'precio_zapato', 'precio_de_donde', 'categoria', 'de_las_mejores',
    'sigue_abierta', 'de_donde', 'que_es', 'web', 'fotos', 'farfetch',
    // un punto de venta que vende Pedro García pero no sale en su web (con el enlace de su web donde lo vende)
    'no_sale_en_la_web_de_pg', 'prueba',
    // una candidata que ha dejado de pasar: se aparta con su motivo, sin borrar nada (con false, vuelve)
    'descartada', 'motivo_descarte',
    // si sale en la lista de la web de Pedro García (su nombre y dirección allí, y cuándo se leyó); null: ya no sale
    'en_la_web'];
  const QUE_SE_ENTIENDE = ['tienda_nueva', 'tienda_cambia', 'fuente_mirada', 'marca_nueva', 'marca_cambia', 'marca_quita', 'precio_minimo_cambia',
    // fase 2: lo que se escribe desde el cuadro
    'nota', 'nota_quita', 'contacto', 'contacto_quita', 'porque_dejo', 'pedido', 'pedido_cierra',
    'agente_nuevo', 'agente_cambia', 'agente_baja', 'listado_crm', 'regla_cambia', 'cuenta_nueva', 'cuenta_cambia', 'cuenta_quita', 'campana_cambia',
    // fase 3: dos tiendas que se parecen, ya miradas («¿es la misma?»)
    'es_la_misma'];
  // Qué clase de sitio se mira para buscar tiendas (las «Fuentes ya miradas»)
  const TIPOS_DE_FUENTE = ['instagram', 'localizador', 'shopenauer', 'otra'];
  const CATEGORIAS = ['A', 'B', 'C'];
  const FUENTES = ['marca', 'instagram', 'shopenauer', 'mano', 'web', 'crm', 'web_pg'];
  // De dónde viene cada tienda. Las de la base (Pasarela, la web, la propia) no pueden pasar a candidata;
  // las que meten las personas con un cambio llevan origen 'cambios'.
  const ORIGENES_DE_LA_BASE = ['pasarela', 'web', 'propia'];

  // Un día de verdad, «2026-12-06» (no vale el 30 de febrero)
  function diaValido(f) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof f === 'string' ? f : '');
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  // La fecha y hora de un cambio, con su zona horaria («Z» o «+01:00»): así se ordenan bien los de distintos países
  const RE_FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
  const fechaValida = f => typeof f === 'string' && RE_FECHA_HORA.test(f) && diaValido(f) && !isNaN(Date.parse(f));

  // Cómo tiene que ser cada dato que se puede cambiar ('' si está bien)
  const texto = v => v === null || typeof v === 'string';
  const lleno = v => typeof v === 'string' && v.trim() !== '';
  const enlaceValido = v => typeof v === 'string' && /^https:\/\/\S+$/.test(v);
  const COMO_ES = {
    tipo: v => TIPOS.includes(v) ? '' : 'no dice si es punto de venta o candidata',
    nombre: v => typeof v === 'string' && v.trim() ? '' : 'le falta el nombre',
    pais: v => typeof v === 'string' && v.trim() ? '' : 'le falta el país',
    lat: v => typeof v === 'number' && isFinite(v) && Math.abs(v) <= 90 ? '' : 'no tiene bien su sitio en el mapa',
    lng: v => typeof v === 'number' && isFinite(v) && Math.abs(v) <= 360 ? '' : 'no tiene bien su sitio en el mapa',
    sitio_exacto: v => typeof v === 'boolean' ? '' : '«sitio_exacto» tiene que ser true o false',
    de_las_mejores: v => typeof v === 'boolean' ? '' : '«de_las_mejores» tiene que ser true o false',
    no_sale_en_la_web_de_pg: v => typeof v === 'boolean' ? '' : '«no_sale_en_la_web_de_pg» tiene que ser true o false',
    prueba: v => v === null || enlaceValido(v) ? '' : '«prueba» tiene que ser el enlace de su web donde vende Pedro García, que empiece por https://',
    descartada: v => typeof v === 'boolean' ? '' : '«descartada» tiene que ser true o false',
    marcas: v => v === null || (Array.isArray(v) && v.every(m => typeof m === 'string')) ? '' : 'las marcas no son una lista',
    precio_zapato: v => v === null || (typeof v === 'number' && isFinite(v) && v >= 0) ? '' : 'el precio del zapato tiene que ser un número',
    sigue_abierta: v => v === null || (v && typeof v === 'object' && !Array.isArray(v) && texto(v.como === undefined ? null : v.como)
      && (v.fecha === undefined || v.fecha === null || diaExacto(v.fecha))
      && (v.enlace === undefined || v.enlace === null || enlaceValido(v.enlace))
      && (v.cerrada === undefined || typeof v.cerrada === 'boolean')) ? '' : '«sigue_abierta» tiene que traer la fecha (año-mes-día), cómo se comprobó, si lleva enlace que empiece por https:// y, si está cerrada, «cerrada»: true',
    categoria: v => v === null || CATEGORIAS.includes(v) ? '' : 'la categoría tiene que ser A, B o C',
    de_donde: v => v === null || (v && typeof v === 'object' && !Array.isArray(v) && FUENTES.includes(v.fuente)
      && texto(v.detalle === undefined ? null : v.detalle)) ? '' : '«de_donde» tiene que decir la fuente (' + FUENTES.join(', ') + ')',
    web: v => v === null || enlaceValido(v) ? '' : 'la web tiene que empezar por https://',
    // Si vende en Farfetch: su número de tienda en Farfetch y el enlace de la lista de Farfetch donde sale
    farfetch: v => v === null || (v && typeof v === 'object' && !Array.isArray(v) && typeof v.id === 'string' && /^\d+$/.test(v.id) && enlaceValido(v.enlace)
      && Object.keys(v).every(k => ['id', 'enlace'].includes(k))) ? '' : '«farfetch» es null o {"id", "enlace"}: su número de tienda en Farfetch y el enlace (https://…) donde sale',
    en_la_web: v => v === null || (v && typeof v === 'object' && !Array.isArray(v) && lleno(v.nombre) && texto(v.direccion === undefined ? null : v.direccion)
      && (v.leida_el === undefined || diaExacto(v.leida_el)) && Object.keys(v).every(k => ['nombre', 'direccion', 'leida_el'].includes(k)))
      ? '' : '«en_la_web» es null o {"nombre", "direccion", "leida_el"}: cómo sale en la web de Pedro García y el día que se leyó (año-mes-día)',
    fotos: v => fallaFotos(v),
  };
  /* Las fotos de una tienda: de 0 a 5, en datos/fotos/<id de la tienda>/.
     Cada una: {archivo: 'foto-1.jpg', de_donde: {fuente: google_maps | web | instagram, enlace: 'https://…'}, fecha: '2026-12-04'} */
  const FUENTES_DE_FOTO = ['google_maps', 'web', 'instagram'];
  const RE_FOTO = /^[^\\/:*?"<>|.][^\\/:*?"<>|]*\.(jpe?g|png|webp)$/i;
  function fallaFotos(v) {
    if (v === null) return '';
    if (!Array.isArray(v) || v.length > 5) return 'las fotos tienen que ser una lista de 5 como mucho';
    for (const f of v) {
      if (!f || typeof f !== 'object' || Array.isArray(f)) return 'cada foto tiene que traer archivo, de dónde sale y la fecha';
      if (typeof f.archivo !== 'string' || !RE_FOTO.test(f.archivo)) return 'el archivo de cada foto es solo su nombre, .jpg, .png o .webp (va en datos/fotos/<id de la tienda>/)';
      const d = f.de_donde;
      // El enlace puede faltar (null): de una foto de Google Maps no siempre hay una dirección que se pueda abrir
      if (!d || typeof d !== 'object' || !FUENTES_DE_FOTO.includes(d.fuente) || !(d.enlace === null || d.enlace === undefined || enlaceValido(d.enlace))) return 'cada foto tiene que decir de dónde sale (google_maps, web o instagram) y, si lo hay, su enlace (https://…)';
      if (!diaExacto(f.fecha)) return 'la fecha de cada foto tiene que ser año-mes-día';
      if (f.que_se_ve !== undefined && f.que_se_ve !== null && !(texto(f.que_se_ve) && f.que_se_ve.length <= 160)) return '«que_se_ve» es un texto corto (160 letras como mucho)';
      if (Object.keys(f).some(k => !['archivo', 'de_donde', 'fecha', 'que_se_ve'].includes(k)) || Object.keys(d).some(k => !['fuente', 'enlace'].includes(k))) return 'cada foto solo lleva archivo, de_donde (fuente y enlace), fecha y, si se quiere, que_se_ve';
    }
    if (new Set(v.map(f => f.archivo.normalize('NFC').toLowerCase())).size !== v.length) return 'dos fotos con el mismo archivo';
    return '';
  }
  ['direccion', 'ciudad', 'instagram', 'telefono', 'correo', 'quien_manda', 'vende', 'precio_de_donde', 'que_es', 'motivo_descarte'].forEach(k => {
    COMO_ES[k] = v => texto(v) ? '' : `«${k}» tiene que ser un texto`;
  });

  // Qué le falta a una tienda para salir en el cuadro ('' si está bien)
  function fallaTienda(t) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return 'no es una tienda';
    if (typeof t.id !== 'string' || !t.id.trim()) return 'le falta el id';
    for (const k of ['tipo', 'nombre', 'pais', 'lat', 'lng']) { const f = COMO_ES[k](t[k]); if (f) return f; }
    for (const k of CAMPOS_QUE_CAMBIAN) { if (t[k] !== undefined) { const f = COMO_ES[k](t[k]); if (f) return f; } }
    if (t.no_sale_en_la_web_de_pg === true) {
      if (t.tipo !== 'punto_de_venta') return '«no_sale_en_la_web_de_pg» solo vale para un punto de venta';
      if (!enlaceValido(t.prueba)) return 'un punto de venta que no sale en la web de Pedro García trae la «prueba»: el enlace de su web donde vende Pedro García';
      // con su dirección: sin ella, una tienda vecina a menos de 100 m parecería este punto de venta
      if (!lleno(t.direccion)) return 'un punto de venta que no sale en la web de Pedro García trae su dirección (calle y número)';
    }
    if (t.prueba !== undefined && t.prueba !== null && typeof t.no_sale_en_la_web_de_pg !== 'boolean') return '«prueba» va solo con «no_sale_en_la_web_de_pg»';
    if (t.en_la_web) {
      if (t.tipo !== 'punto_de_venta') return '«en_la_web» solo vale para un punto de venta (una candidata que sale en la web se pasa a punto de venta en el mismo cambio, con «tipo»)';
      if (t.no_sale_en_la_web_de_pg === true) return 'no puede salir y no salir en la web de Pedro García a la vez: con «en_la_web», «no_sale_en_la_web_de_pg» va en false';
    }
    if (t.descartada === true) {
      if (t.tipo !== 'candidata') return 'solo se descarta una candidata (para pasarla a punto de venta, pon también «descartada»: false)';
      if (!lleno(t.motivo_descarte)) return 'una candidata descartada trae el «motivo_descarte»: por qué ya no pasa';
    }
    if (t.motivo_descarte !== undefined && t.motivo_descarte !== null && typeof t.descartada !== 'boolean') return '«motivo_descarte» va solo con «descartada»';
    return '';
  }
  const copia = o => JSON.parse(JSON.stringify(o));
  // El texto sin la marca invisible (BOM, U+FEFF) que algunos programas ponen al principio de un archivo UTF-8
  const sinBom = t => (typeof t === 'string' && t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t);

  // ── Marcas de referencia (datos/marcas-de-referencia.json) ──
  // Lo que un cambio puede tocar de una marca: apagarla es «encendida: false»
  const CAMPOS_DE_MARCA = ['nombre', 'instagram', 'localizador', 'encendida', 'nota'];
  const COMO_ES_MARCA = {
    nombre: v => lleno(v) ? '' : 'le falta el nombre',
    instagram: v => v === null || (typeof v === 'string' && /^@[A-Za-z0-9._]+$/.test(v)) ? '' : 'el Instagram tiene que ser como «@cuenta»',
    localizador: v => v === null || enlaceValido(v) ? '' : 'la web del localizador tiene que empezar por https://',
    encendida: v => typeof v === 'boolean' ? '' : '«encendida» tiene que ser true o false',
    nota: v => texto(v) ? '' : 'la nota tiene que ser un texto',
  };
  function fallaMarca(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return 'no es una marca';
    if (!lleno(m.id)) return 'le falta el id';
    const con = Object.assign({ instagram: null, localizador: null, encendida: true, nota: null }, m);   // lo que no trae, sin poner (y encendida)
    for (const k of CAMPOS_DE_MARCA) { const f = COMO_ES_MARCA[k](con[k]); if (f) return f; }
    return '';
  }
  const precioValido = v => typeof v === 'number' && isFinite(v) && v > 0;
  // Una «fuente ya mirada»: qué cuenta o localizador, de qué país, cuántas tiendas salieron
  function fallaFuente(f) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return 'no dice qué fuente se miró';
    if (!TIPOS_DE_FUENTE.includes(f.tipo)) return 'el tipo de fuente tiene que ser ' + TIPOS_DE_FUENTE.join(', ');
    if (!lleno(f.cuenta)) return 'falta qué cuenta o qué localizador se miró';
    if (!(f.pais === undefined || f.pais === null || lleno(f.pais))) return 'el país tiene que ser un texto';
    if (!(Number.isInteger(f.tiendas_salieron) && f.tiendas_salieron >= 0)) return '«tiendas_salieron» tiene que ser un número entero';
    if (!(f.nota === undefined || texto(f.nota))) return 'la nota tiene que ser un texto';
    if (!(f.en_marcha === undefined || typeof f.en_marcha === 'boolean')) return '«en_marcha» tiene que ser true o false';
    return '';
  }

  // ── Fase 2: el seguimiento de una candidata ──
  // Los pasos para abrir un cliente, en orden, y «no quiere, de momento»
  const PASOS = ['sin', 'con', 'int', 'vio', 'abi', 'no'];
  const COMO_CONTACTO = ['llamada', 'visita', 'correo', 'whatsapp', 'instagram', 'coleccion', 'feria'];
  const PEDIDOS = ['volver_a_mirar', 'buscar_por_instagram'];
  const diaExacto = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && diaValido(v);
  const textoOpcional = v => v === undefined || v === null || typeof v === 'string';
  function fallaContacto(c, paso, proximo) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return 'no trae el contacto';
    if (!diaExacto(c.dia)) return 'el día del contacto tiene que ser año-mes-día';
    if (!COMO_CONTACTO.includes(c.como)) return 'cómo fue el contacto tiene que ser ' + COMO_CONTACTO.join(', ');
    if (!textoOpcional(c.con)) return '«con» tiene que ser un texto';
    if (!(typeof c.dijo === 'string' && typeof c.quedo === 'string') || !(lleno(c.dijo) || lleno(c.quedo))) return 'falta qué ha dicho la tienda o cómo habéis quedado';
    if (!PASOS.includes(paso)) return 'el paso tiene que ser ' + PASOS.join(', ');
    if (proximo !== null && proximo !== undefined) {
      if (typeof proximo !== 'object' || Array.isArray(proximo) || !lleno(proximo.que)) return 'el próximo paso tiene que decir qué hay que hacer';
      if (!(proximo.dia === null || proximo.dia === undefined || diaExacto(proximo.dia))) return 'el día del próximo paso tiene que ser año-mes-día';
    }
    return '';
  }

  // ── Fase 2: los agentes ──
  const CAMPOS_DE_AGENTE = ['nombre', 'correo', 'paises'];
  function fallaCampoAgente(k, v, paises) {
    if (k === 'nombre') return lleno(v) ? '' : 'le falta el nombre';
    if (k === 'correo') return v === null || v === '' || (typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) ? '' : 'el correo no está bien escrito';
    if (k === 'paises') {
      if (!Array.isArray(v) || !v.length || !v.every(lleno)) return 'tiene que llevar al menos un país';
      const raros = v.filter(p => !paises[p]);
      return raros.length ? `estos países no están en paises.json: ${raros.join(', ')}` : '';
    }
    return 'no se puede cambiar';
  }

  // ── Fase 2: «Cómo buscamos» (datos/como-buscamos.json y sus cambios) ──
  const ENTRAN = ['cadenas', 'solo_internet', 'grandes_almacenes', 'solo_hombre'];
  const QUE_VENDE = ['primero_zapatos', 'solo_zapatos', 'da_igual'];
  const NUMEROS_DE_REGLA = { minimo_cuentas: [1, 10], estrella_con: [1, 10], abierta_meses: [1, 60], volver_a_mirar_meses: [1, 60] };
  const CAMPOS_DE_REGLA = ['entran', 'que_vende', ...Object.keys(NUMEROS_DE_REGLA)];
  function fallaRegla(k, v, parcial) {
    if (k === 'entran') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return '«entran» tiene que decir qué tiendas entran';
      const ks = Object.keys(v);
      if (ks.some(x => !ENTRAN.includes(x))) return '«entran» solo puede llevar ' + ENTRAN.join(', ');
      if (!parcial && ENTRAN.some(x => !(x in v))) return '«entran» tiene que llevar ' + ENTRAN.join(', ');
      if (!ks.length || ks.some(x => typeof v[x] !== 'boolean')) return 'cada clase de tienda de «entran» tiene que ser true o false';
      return '';
    }
    if (k === 'que_vende') return QUE_VENDE.includes(v) ? '' : '«que_vende» tiene que ser ' + QUE_VENDE.join(', ');
    if (NUMEROS_DE_REGLA[k]) {
      const [a, b] = NUMEROS_DE_REGLA[k];
      return Number.isInteger(v) && v >= a && v <= b ? '' : `«${k}» tiene que ser un número entero entre ${a} y ${b}`;
    }
    return 'no se puede cambiar';
  }
  function fallaCuenta(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return 'no es una cuenta';
    if (!lleno(c.id)) return 'le falta el id';
    if (!lleno(c.nombre)) return 'le falta el nombre';
    if (!(c.instagram === undefined || c.instagram === null || (typeof c.instagram === 'string' && /^@[A-Za-z0-9._]+$/.test(c.instagram)))) return 'el Instagram tiene que ser como «@cuenta»';
    if (!textoOpcional(c.nota)) return 'la nota tiene que ser un texto';
    if (!(c.vale_sola === undefined || typeof c.vale_sola === 'boolean')) return '«vale_sola» tiene que ser true o false';
    return '';
  }

  // ── Fase 2: el listado de clientes del CRM ──
  /* La temporada como la escriba el CRM: «V-2027», «Verano 2027», «SS27», «PV 2027», «INV-26/27», «Invierno 26/27»,
     «FW26», «AW 2026», «OI26»… Devuelve la temporada del cuadro («V-2027», «INV-26/27») o '' si no se entiende. */
  function leerTemporada(t) {
    const s0 = sinTildes(t).toUpperCase().replace(/\s+/g, ' ').trim();
    if (esTemporada(s0)) { const y = +s0.match(/\d{2,4}/)[0], yy = y < 100 ? 2000 + y : y; return yy >= 2000 && yy < 2099 ? s0 : ''; }
    // «Inv. 26/27», «V.2027», «S/S 27», «Otoño/Invierno 2026»: los puntos y las barras entre palabras cuentan como un espacio
    const s = s0.replace(/\./g, ' ').replace(/\s*\/\s*(?=[A-Z])/g, ' ').replace(/\s+/g, ' ').trim();
    const anio = a => (a.length === 2 ? 2000 + +a : +a);
    let m = /^(V|VERANO|SS|S S|PV|P V|PRIMAVERA ?-? ?VERANO|SPRING ?-? ?SUMMER|SUMMER) ?-? ?(\d{2}|\d{4})$/.exec(s);
    if (m) { const y = anio(m[2]); return y >= 2000 && y < 2100 ? 'V-' + y : ''; }
    m = /^(INV|INVIERNO|FW|F W|AW|A W|OI|O I|OTONO ?-? ?INVIERNO|FALL ?-? ?WINTER|AUTUMN ?-? ?WINTER|WINTER) ?-? ?(\d{2}|\d{4})(?: ?[-\/] ?(\d{2}|\d{4}))?$/.exec(s);
    if (m) {
      const y = anio(m[2]);
      if (m[3] !== undefined && anio(m[3]) !== y + 1) return '';
      if (y < 2000 || y > 2098) return '';
      const dos = n => String(n % 100).padStart(2, '0');
      return `INV-${dos(y)}/${dos(y + 1)}`;
    }
    return '';
  }
  // El nombre de una tienda para casarlo con el listado: sin tildes, sin signos y sin «S.L.», «S.A.», «SRL»…
  const memoNombre = new Map();
  function claveNombre(t) {
    const k = String(t == null ? '' : t);
    let v = memoNombre.get(k);
    if (v === undefined) { v = claveNombreYa(k); if (memoNombre.size > 50000) memoNombre.clear(); memoNombre.set(k, v); }
    return v;
  }
  function claveNombreYa(t) {
    const s = sinTildes(t).replace(/[,.\s]+(s\.?\s?l\.?\s?u?|s\.?\s?a\.?|s\.?\s?r\.?\s?l\.?|gmbh|ltd|llc|inc|sarl|bv)\.?$/, '');
    return s.replace(/[^\p{L}\p{N}]/gu, '');   // letras de cualquier alfabeto (griego, japonés, «ø»…) y números
  }
  /* El nombre sin las palabras de tienda, para casar una candidata con un punto de venta:
     «The Maple's Store» → «maples»; «boutique store» → '' (solo palabras de tienda: no sirve para casar). */
  const PALABRAS_DE_TIENDA = new Set(['the', 'boutique', 'shop', 'store']);
  const memoCorto = new Map();
  function palabrasCortas(t) {
    const k = String(t == null ? '' : t);
    let v = memoCorto.get(k);
    if (v === undefined) {
      const s = sinTildes(k).replace(/[,.\s]+(s\.?\s?l\.?\s?u?|s\.?\s?a\.?|s\.?\s?r\.?\s?l\.?|gmbh|ltd|llc|inc|sarl|bv)\.?$/, '');
      v = s.split(/[^\p{L}\p{N}]+/u).filter(w => w && !PALABRAS_DE_TIENDA.has(w));
      if (memoCorto.size > 50000) memoCorto.clear();
      memoCorto.set(k, v);
    }
    return v;
  }
  const nombreCorto = t => palabrasCortas(t).join('');
  /* Un nombre dentro del otro, por palabras enteras y al principio o al final: «Casa Verdi» está en «Casa Verdi
     Rimini»; «Oro» no está en «Orova & Co». Lo que se compara tiene que tener 4 letras o más. */
  function nombreDentro(a, b) {
    if (a.join('') === b.join('')) return a.length > 0;
    const [c, l] = a.length <= b.length ? [a, b] : [b, a];
    if (!c.length || c.length === l.length || c.join('').length < 4) return false;
    return c.every((w, i) => w === l[i]) || c.every((w, i) => w === l[l.length - c.length + i]);
  }
  // Dos ciudades que son la misma aunque una lleve más («Donostia» y «Donostia-San Sebastián», «Palma» y «Palma de Mallorca»)
  const ciudadParecida = (a, b) => !!a && !!b && (a === b || a.includes(b) || b.includes(a));
  /* Los puntos de venta que casan con una fila del listado: mismo nombre (el del cuadro o el de la web).
     La ciudad solo sirve para elegir cuando hay varios con ese nombre. */
  function casarFila(nombre, ciudad, tiendas) {
    const k = claveNombre(nombre);
    if (!k) return [];
    const porNombre = tiendas.filter(t => t.tipo === 'punto_de_venta'
      && (claveNombre(t.nombre) === k || (t.en_la_web && claveNombre(t.en_la_web.nombre) === k)));
    const kc = claveCiudad(ciudad);
    if (porNombre.length <= 1 || !kc) return porNombre;
    const enLaCiudad = porNombre.filter(t => ciudadParecida(kc, claveCiudad(t.ciudad)));
    return enLaCiudad.length ? enLaCiudad : porNombre;
  }
  /* ¿Ya está esta tienda en el cuadro? Una tienda, una ficha. Se mira en la misma ciudad (las cadenas tienen el mismo
     nombre en ciudades distintas): el mismo nombre corto, el mismo Instagram, la misma web o la misma dirección.
     Devuelve la que ya está, o null. */
  const claveWeb = w => String(w || '').trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  // Un punto de venta quitado del cuadro, tal como lo guarda ajustes.json: con nombre y país (para compararlo como una tienda)
  function objetoQuitado(q) {
    return q && typeof q === 'object' && !Array.isArray(q) && typeof q.nombre === 'string' && typeof q.pais === 'string';
  }
  // «2026-12-05» → «05/12/2026» (lo que no es una fecha, nada)
  function fechaCorta(f) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f || ''));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }
  /* ¿Es uno de los quitados del cuadro, aunque se escriba de otra manera? Lo es si es la misma tienda (repetidaDe), si tiene su
     mismo número de tienda en Farfetch, o si comparte una palabra de su nombre que no sea de las de siempre («boutique», «calzados», «moda»…) y está en la misma
     ciudad o a menos de 25 km (el nombre de la empresa o el de la tienda, con las palabras en otro orden, o la ciudad en otra lengua). */
  const PALABRAS_DE_SIEMPRE = new Set(['boutique', 'tienda', 'tiendas', 'calzados', 'calzado', 'zapateria', 'zapatos', 'moda', 'modas', 'shoes',
    'store', 'shop', 'company', 'complementos', 'pedro', 'garcia', 'gallery', 'concept', 'grupo']);
  const palabrasDe = n => new Set(sinTildes(n).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !PALABRAS_DE_SIEMPRE.has(w)));
  function quitadoParecido(t, quitados) {
    const ya = repetidaDe(t, quitados);
    if (ya) return ya;
    // Su mismo número de tienda en Farfetch
    const ff = t.farfetch && t.farfetch.id;
    const porFarfetch = ff ? quitados.find(q => q.farfetch_id === ff) : null;
    if (porFarfetch) return porFarfetch;
    const cerca = q => (q.pais === t.pais && ciudadParecida(claveCiudad(q.ciudad), claveCiudad(t.ciudad)))
      || (typeof q.lat === 'number' && typeof t.lat === 'number' && km(q, t) < 25);
    // Las candidatas quitadas de Farfetch, por su nombre entero o con algo más delante o detrás («Casa Ejemplo» y
    // «Casa Ejemplo Uk», «Pan e Vino» y «Pan & Vino»), en su ciudad o cerca (aunque la ciudad se escriba
    // de otra manera: «Orense», «Vilnius»). No por una palabra suelta: sus nombres llevan palabras de muchas tiendas
    // («óptica», «maison», el de su ciudad) y pararían a otras que sí son de moda.
    const sinUniones = n => palabrasCortas(n).filter(w => !UNIONES.has(w));
    const corto = sinUniones(t.nombre);
    const deFarfetch = quitados.find(q => q.origen === 'farfetch' && cerca(q) && nombreDeQuitada(q, t, sinUniones(q.nombre), corto));
    if (deFarfetch) return deFarfetch;
    const mias = palabrasDe(t.nombre);
    if (!mias.size) return null;
    return quitados.find(q => q.origen !== 'farfetch' && cerca(q) && [...palabrasDe(q.nombre)].concat(q.en_la_web ? [...palabrasDe(q.en_la_web.nombre)] : []).some(w => mias.has(w))) || null;
  }
  const UNIONES = new Set(['e', 'y', 'i', 'and', 'et', 'und', 'en', 'di', 'de', 'do', 'da', 'del', 'la', 'le', 'il']);
  /* ¿El nombre de una quitada de Farfetch (a) y el de una tienda (b) son la misma tienda? El mismo nombre, o uno dentro
     del otro (nombreDentro) si lo que sobra solo es un número, un código de país, su ciudad o, si el nombre nuevo es más
     largo, lo que dice qué vendía la quitada: «Casa Ejemplo Uk» y «Rosa Kids» siguen fuera, pero «Rosa
     Donna», «Rosa Moda» o un «Lino» de moda en Nueva York entran (si la quitada era «Lino Kids»). */
  const SOBRA_SIEMPRE = new Set(['uk', 'uae', 'usa', 'us', 'ny', 'nyc', 'eu', 'it', 'fr', 'de', 'es', 'pt', 'gr', 'lt', 'pl', 'cy', 'at']);
  const SOBRA_SI_ES_MAS_LARGO = new Set(['kids', 'kid', 'baby', 'babies', 'bambino', 'bambini', 'bimbi', 'bimbo', 'junior', 'kinder', 'kindermode',
    'enfant', 'enfants', 'ninos', 'nino', 'ottica', 'optica', 'opticas', 'optique', 'opticians', 'eyewear', 'occhiali', 'lunetier', 'lunettes',
    'gioielli', 'gioielleria', 'jewellery', 'jewelry', 'joyeria', 'joias', 'bijoux', 'relogios', 'orologi', 'watches', 'montres', 'relojeria']);
  function nombreDeQuitada(q, t, a, b) {
    if (!a.length || !b.length) return false;
    if (a.join('') === b.join('')) return true;
    if (!nombreDentro(a, b)) return false;
    const [c, l] = a.length <= b.length ? [a, b] : [b, a];
    const sobra = c.every((w, i) => w === l[i]) ? l.slice(c.length) : l.slice(0, l.length - c.length);
    const ciudad = new Set([...palabrasCortas(q.ciudad), ...palabrasCortas(t.ciudad)]);
    const masLargo = b.length > a.length;
    return sobra.every(w => /^\d+$/.test(w) || SOBRA_SIEMPRE.has(w) || ciudad.has(w) || (masLargo && SOBRA_SI_ES_MAS_LARGO.has(w)));
  }
  function repetidaDe(t, tiendas) {
    const kn = claveNombre(t.nombre), ki = cuentaIg(t.instagram), kw = claveWeb(t.web), kd = claveNombre(t.direccion);
    const kweb = t.en_la_web ? claveNombre(t.en_la_web.nombre) : '';   // su nombre en la web de Pedro García, si sale
    const kf = t.farfetch && t.farfetch.id;   // su número de tienda en Farfetch: el mismo, la misma tienda
    const nombresDe = o => [claveNombre(o.nombre), o.en_la_web ? claveNombre(o.en_la_web.nombre) : ''].filter(Boolean);
    return tiendas.find(o => o !== t && o.id !== t.id && o.pais === t.pais && ciudadParecida(claveCiudad(o.ciudad), claveCiudad(t.ciudad))
      && ((kn && nombresDe(o).includes(kn)) || (kweb && nombresDe(o).includes(kweb))
        || (ki && cuentaIg(o.instagram) === ki) || (kw && claveWeb(o.web) === kw)
        || (kd && kd.length > 6 && claveNombre(o.direccion) === kd)
        || (kf && o.farfetch && o.farfetch.id === kf && !(claveDireccion(t.direccion) && claveDireccion(o.direccion) && claveDireccion(o.direccion) !== claveDireccion(t.direccion))))) || null;
  }

  /* La dirección para comparar: el número y la calle (lo de antes de la primera coma), sin tildes ni signos,
     con las palabras de calle acortadas igual («Avenue» = «Ave»). Vacía si no lleva número. */
  const CALLE = { avenue: 'ave', av: 'ave', avda: 'ave', avenida: 'ave', street: 'st', road: 'rd', boulevard: 'blvd', drive: 'dr',
    place: 'pl', plaza: 'pl', placa: 'pl', calle: 'c', carrer: 'c', strasse: 'str', piazza: 'pza', corso: 'cso', rue: 'r' };
  function claveDireccion(d) {
    const p = sinTildes(d).replace(/ß/g, 'ss').split(',');
    // «Piazza Inventata, 3» y «Calle Mayor, 5 bis»: el número va detrás de la coma
    const s = p[0] + (p.length > 1 && /^\s*\d+[\s\-\/]?[a-z]{0,3}\s*$/.test(p[1]) ? ' ' + p[1] : '');
    if (!/(^|[^\p{L}\p{N}])\d+([^\p{L}\p{N}]|$)/u.test(s)) return '';
    return s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(w => CALLE[w] || w).join('');
  }
  // La cuenta de Instagram de un texto («Instagram @tienda (seguidos)», «@Tienda» o «tienda»), sin @ y en minúsculas
  function cuentaIg(s) {
    const t = String(s || '').trim();
    const u = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(t);
    if (u) return u[1].replace(/\.+$/, '').toLowerCase();
    const m = /@([A-Za-z0-9._]+)/.exec(t);
    if (m) return m[1].replace(/\.+$/, '').toLowerCase();
    return /^[A-Za-z0-9._]+$/.test(t) ? t.toLowerCase() : '';
  }
  /* Tiendas que se parecen a una que se va a meter a mano (además de las repetidas de verdad): el mismo Instagram o la
     misma web en otra ciudad, la misma calle y número, el mismo nombre en otra ciudad del país, o un nombre que está
     dentro del otro en la misma ciudad. No se rechaza: se pregunta «¿es esta?». Devuelve [{tienda, porque}]. */
  function parecidasA(t, tiendas) {
    const kn = claveNombre(t.nombre), ki = cuentaIg(t.instagram), kw = claveWeb(t.web), kd = claveDireccion(t.direccion);
    const out = [];
    for (const o of tiendas) {
      if (o === t || o.id === t.id) continue;
      const nombres = [claveNombre(o.nombre), o.en_la_web ? claveNombre(o.en_la_web.nombre) : ''].filter(Boolean);
      const mismaCiudad = o.pais === t.pais && ciudadParecida(claveCiudad(o.ciudad), claveCiudad(t.ciudad));
      let porque = '';
      if (ki && cuentaIg(o.instagram) === ki) porque = 'el mismo Instagram';
      else if (kw && claveWeb(o.web) === kw) porque = 'la misma web';
      else if (kd && o.pais === t.pais && claveDireccion(o.direccion) === kd) porque = 'la misma dirección';
      else if (kn && o.pais === t.pais && nombres.includes(kn)) porque = 'el mismo nombre';
      else if (kn && mismaCiudad && nombres.some(n => { const [c, l] = n.length < kn.length ? [n, kn] : [kn, n]; return c.length >= 5 && l.includes(c); })) porque = 'un nombre parecido';
      if (porque) out.push({ tienda: o, porque });
    }
    return out;
  }

  /* La misma tienda con la ciudad escrita de otra manera («New York» y «Nueva York», «Manhattan»): el mismo Instagram
     o la misma web, a menos de 2 km. Una tienda con varias tiendas comparte el Instagram (una en Sorrento y otra en
     Nápoles, a 25 km), y dos con direcciones distintas son dos tiendas. */
  function repetidaLejos(t, tiendas) {
    const ki = cuentaIg(t.instagram), kw = claveWeb(t.web), kd = claveDireccion(t.direccion);
    if (!ki && !kw) return null;
    return tiendas.find(o => o !== t && o.id !== t.id && o.pais === t.pais
      && ((ki && cuentaIg(o.instagram) === ki) || (kw && claveWeb(o.web) === kw))
      && km(o, t) < 2
      && !(kd && claveDireccion(o.direccion) && claveDireccion(o.direccion) !== kd)) || null;
  }

  /* ¿Esta candidata ya es un punto de venta? Una tienda, una ficha. Los puntos de venta tienen su dirección exacta (de la
     web de Pedro García o de Pasarela): manda la dirección. Dos direcciones con calle y número distintas son dos tiendas,
     aunque estén pegadas (tiendas vecinas de una calle o de un centro comercial). Casa con un punto de venta (abierto) si:
     1. está a menos de 100 m (solo si las dos tienen el sitio exacto, y sin dos direcciones distintas);
     2. o tiene la misma dirección (calle y número);
     3. o, como segunda comprobación y sin dos direcciones distintas: el mismo Instagram o la misma web en la misma ciudad
        (o a menos de 2 km); o el mismo nombre corto (sin «the», «boutique», «shop», «store»), o uno dentro del otro por
        palabras enteras, en la misma ciudad.
     Devuelve {tienda, porque}; o {tienda, otra_ciudad: true, porque} si es otra tienda de la misma casa en el mismo país
     (el mismo Instagram o la misma web en otro sitio, o el mismo nombre de 5 letras o más): no es un fallo, ella sigue
     siendo candidata y su ficha lo dice; o null. */
  const CERCA_KM = 0.1;
  function yaEsPuntoDeVenta(c, tiendas) {
    const pc = palabrasCortas(c.nombre), kn = pc.join(''), ki = cuentaIg(c.instagram), kw = claveWeb(c.web), kc = claveCiudad(c.ciudad), kd = claveDireccion(c.direccion);
    const exacta = x => x.sitio_exacto !== false && typeof x.lat === 'number' && typeof x.lng === 'number';
    const distintas = p => { const o = kd && claveDireccion(p.direccion); return !!o && o !== kd; };
    const pdvs = tiendas.filter(p => p !== c && p.id !== c.id && p.tipo === 'punto_de_venta' && !cerrada(p));
    // 1 y 2: el sitio (el más cerca, si hay varios)
    let cerca = null, dist = Infinity;
    if (exacta(c)) for (const p of pdvs) { if (exacta(p) && !distintas(p)) { const d = km(c, p); if (d < CERCA_KM && d < dist) { cerca = p; dist = d; } } }
    if (cerca) return { tienda: cerca, porque: `a ${Math.round(dist * 1000)} m` };
    if (kd) { const p = pdvs.find(o => o.pais === c.pais && claveDireccion(o.direccion) === kd); if (p) return { tienda: p, porque: 'la misma dirección' }; }
    // 3: su número de tienda en Farfetch (el mismo número es la misma tienda, salvo con otra dirección: una boutique de
    // Farfetch con varias tiendas tiene un solo número)
    const kf = c.farfetch && c.farfetch.id;
    if (kf) { const p = pdvs.find(o => o.farfetch && o.farfetch.id === kf && !distintas(o)); if (p) return { tienda: p, porque: 'el mismo número de tienda en Farfetch' }; }
    // 4: el Instagram, la web y el nombre
    let otra = null;
    for (const p of pdvs) {
      const mismoPais = p.pais === c.pais, enLaCiudad = mismoPais && ciudadParecida(claveCiudad(p.ciudad), kc);
      const juntas = enLaCiudad || (mismoPais && exacta(c) && exacta(p) && km(c, p) < 2);
      const casa = ki && cuentaIg(p.instagram) === ki ? 'el mismo Instagram' : kw && claveWeb(p.web) === kw ? 'la misma web' : '';
      const nombres = [palabrasCortas(p.nombre), p.en_la_web ? palabrasCortas(p.en_la_web.nombre) : []].filter(n => n.length);
      if (casa && juntas && !distintas(p)) return { tienda: p, porque: casa };
      if (pc.length && enLaCiudad && !distintas(p) && nombres.some(n => nombreDentro(n, pc))) return { tienda: p, porque: 'el mismo nombre en la misma ciudad' };
      if (!otra && mismoPais && (casa || (kn.length >= 5 && nombres.some(n => n.join('') === kn)))) otra = { tienda: p, otra_ciudad: true, porque: casa || 'se llaman igual' };
    }
    return otra;
  }
  const parDe = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  // Las que no cuentan: las cerradas y las candidatas que ya son un punto de venta (salen en «todas», con su aviso)
  // Una candidata que ha dejado de pasar (tienda_cambia con descartada: true y su motivo); con false, vuelve
  const descartada = t => !!(t && t.tipo === 'candidata' && t.descartada === true);
  // Un punto de venta que no sale en la lista de la web de Pedro García. Una sola regla para todos: los clientes de Pasarela
  // que no casan con la web (por dirección o nombre, al preparar la base: «en_la_web»), los clientes abiertos, los metidos
  // a mano y los que mete la búsqueda (esos, además, con «no_sale_en_la_web_de_pg» y el enlace de su prueba).
  const noSaleEnLaWeb = t => !!(t && t.tipo === 'punto_de_venta' && t.origen !== 'propia' && !t.en_la_web && !cerrada(t) && !fueraDeLaWeb(t));
  // Una tienda que solo estaba por la web de Pedro García (de la base, o metida al volver a leerla: «de_donde» web_pg)
  // y que la web ya no pone («en_la_web»: null). Un cliente (del CRM o abierto) o uno con la prueba de que vende Pedro García
  // («no_sale_en_la_web_de_pg») sigue contando, con el aviso de arriba.
  const fueraDeLaWeb = t => !!(t && t.tipo === 'punto_de_venta' && !t.en_la_web && !t.crm && !t.abierta && t.no_sale_en_la_web_de_pg !== true
    && (t.origen === 'web' || (t.de_donde && t.de_donde.fuente === 'web_pg')));
  // Las que no cuentan (ni en el mapa, ni en las cuentas, ni en las listas): cerradas, descartadas, las que ya son un
  // punto de venta y las que la web de Pedro García ya no pone
  const apartada = t => cerrada(t) || descartada(t) || fueraDeLaWeb(t) || !!(t && t.ya_es);

  // Lo que se apunta de cada tienda en el cuadro (empieza vacío)
  function vacia(t) {
    return Object.assign(t, { cambios: [], notas: [], contactos: [], pedidos: [], porque: null, crm: null, mirada: null, instagram_mirado: null });
  }
  /* base: {tiendas: [...], agentes: [...], paises: {país: zona}, ajustes: {...}, referencia: {...}, reglas: {...}}
     cambios: [{persona, archivo, texto}] tal y como se leen de datos/cambios/<persona>/<archivo>
     Devuelve {tiendas, agentes, agentes_de_baja, paises, ajustes, referencia, reglas, fuentes, listados, aplicados, leidos (los cambios
     leídos, contando uno a uno los de un paquete), avisos}.
     Nunca cambia lo que recibe. */
  /* Un paquete: muchos cambios juntos en un solo archivo. En Google Drive, mil archivos sueltos tardan más de un minuto
     en leerse, y uno solo, un momento. Hay dos: el de la preparación (preparacion.json, en la carpeta de quien preparó
     el cuadro) y el diario de cada persona (diario-….json: lo escribe el cuadro cuando una persona pasa de 50 cambios
     sueltos; ver planDelDiario). Un paquete solo lleva cambios de la persona de su carpeta. Cada cambio de dentro lleva
     su nombre de archivo, y dice, como siempre, quién lo hizo y cuándo:
       {"formato": 1, "que": "paquete", "id", "fecha" (la del cambio más nuevo), "quien", "que_es",
        "cambios": [{"archivo": "….json", "cambio": {…el cambio…}}, …]}
     Un cambio que está a la vez en un paquete y suelto (o en dos paquetes) cuenta una vez: lo hace juntar, por su id.
     Devuelve la lista de cambios con los del paquete sueltos ({persona, archivo, cambio}); lo que no vale, a los avisos. */
  function abrirPaquetes(cambios, avisos) {
    const lista = [];
    for (const a of (cambios || [])) {
      if (!a || a.error || typeof a.texto !== 'string') { lista.push(a); continue; }
      // Se lee aquí una sola vez (un paquete puede pesar más de 1 MB); el que está roto, sigue y lo dice juntar
      let p;
      try { p = JSON.parse(sinBom(a.texto)); } catch (e) { lista.push(a); continue; }
      if (!p || typeof p !== 'object' || p.que !== 'paquete') { lista.push({ persona: a.persona, archivo: a.archivo, cambio: p }); continue; }
      const donde = `${a.persona}/${a.archivo}`;
      if (!Array.isArray(p.cambios) || sinTildes(String(p.quien || '')) !== sinTildes(a.persona)) {
        avisos.push({ que: 'roto', archivo: donde, texto: `El archivo ${donde} no es un paquete de cambios del cuadro (falta la lista de cambios, o quién lo hizo no es el de la carpeta).` });
        continue;
      }
      for (const [i, x] of p.cambios.entries()) {
        const archivo = x && typeof x.archivo === 'string' && /^[^\\/:*?"<>|]+\.json$/i.test(x.archivo) ? x.archivo : `${a.archivo} (el ${i + 1}.º)`;
        lista.push(x && x.cambio && typeof x.cambio === 'object' ? { persona: a.persona, archivo, cambio: x.cambio } : { persona: a.persona, archivo, error: 'dentro del paquete no hay un cambio' });
      }
    }
    return lista;
  }
  /* El diario de una persona: cuando pasa de DIARIO_TOPE cambios sueltos, el cuadro (abierto por ella, con su carpeta)
     los junta en un archivo nuevo, diario-<cuándo>.json, con los de sus diarios de antes. No borra nada al momento:
     los sueltos (y los diarios viejos) que ya van, iguales, dentro de un diario se borran cuando ese diario lleva
     DIARIO_ESPERA en Drive (así los otros ordenadores ya lo tienen antes de que desaparezcan los sueltos).
     archivos: [{archivo, texto, m (la hora del archivo, en ms)}] de la carpeta de esa persona. Nunca toca lo que no
     entiende: un archivo roto, un cambio de otra persona o el paquete de la preparación se quedan como están.
     Devuelve {escribir: {archivo, texto} o null, borrar: [archivo, …]}. */
  const DIARIO_TOPE = 50, DIARIO_ESPERA = 24 * 3600 * 1000;
  const ARCHIVO_DE_DIARIO = /^diario-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d(-\d+)?\.json$/;
  function planDelDiario(persona, archivos, ahora) {
    const yo = sinTildes(persona);
    const esMio = c => c && typeof c === 'object' && c.formato === 1 && typeof c.id === 'string' && fechaValida(c.fecha) && typeof c.quien === 'string' && sinTildes(c.quien) === yo;
    const nombreQueVale = n => typeof n === 'string' && /^[^\\/:*?"<>|]+\.json$/i.test(n);
    const sueltos = [], diarios = [];
    for (const a of (archivos || [])) {
      if (!a || typeof a.texto !== 'string' || !nombreQueVale(a.archivo)) continue;
      let p;
      try { p = JSON.parse(sinBom(a.texto)); } catch (e) { continue; }
      if (p && p.que === 'paquete') {
        if (!ARCHIVO_DE_DIARIO.test(a.archivo) || !Array.isArray(p.cambios) || sinTildes(String(p.quien || '')) !== yo) continue;
        const dentro = new Map();
        let entero = true;
        for (const x of p.cambios) {
          if (x && nombreQueVale(x.archivo) && esMio(x.cambio)) dentro.set(x.archivo, JSON.stringify(x.cambio)); else entero = false;
        }
        // Cuándo se escribió, por su nombre (igual en todos los ordenadores; la hora del archivo puede cambiar al bajarlo)
        const x = /^diario-(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)(?:-(\d+))?\.json$/.exec(a.archivo);
        const cuando = Date.parse(`${x[1]}:${x[2]}:${x[3]}Z`);
        if (!Number.isFinite(cuando)) continue;
        diarios.push({ archivo: a.archivo, m: Number(a.m) || 0, cuando, n: Number(x[4] || 0), dentro, entero, cambios: p.cambios });
      } else if (esMio(p) && !ARCHIVO_DE_DIARIO.test(a.archivo)) sueltos.push({ archivo: a.archivo, igual: JSON.stringify(p), cambio: p });
    }
    const borrar = new Set();
    // Lo que ya va, igual, en un diario que lleva un día en Drive (por la hora del archivo y por la de su nombre).
    // Qué diario es más viejo lo dice su nombre, que es igual en todos los ordenadores.
    const masViejo = (o, d) => o.cuando < d.cuando || (o.cuando === d.cuando && o.n < d.n);
    for (const d of diarios) {
      if (!(d.m > 0 && ahora - d.m >= DIARIO_ESPERA && ahora - d.cuando >= DIARIO_ESPERA)) continue;
      for (const s of sueltos) if (d.dentro.get(s.archivo) === s.igual) borrar.add(s.archivo);
      for (const o of diarios) {
        if (o === d || !o.entero || !masViejo(o, d)) continue;
        if ([...o.dentro].every(([k, v]) => d.dentro.get(k) === v)) borrar.add(o.archivo);
      }
    }
    // ¿Cuántos sueltos no van todavía en ningún diario?
    const enAlguno = s => diarios.some(d => d.dentro.get(s.archivo) === s.igual);
    const fuera = sueltos.filter(s => !enAlguno(s));
    let escribir = null;
    if (fuera.length > DIARIO_TOPE) {
      // El diario nuevo lleva todo: lo de los diarios de antes y los sueltos. Si un mismo nombre dice dos cosas, no se junta nada.
      const todos = new Map();
      let choca = false;
      const mete = (archivo, cambio) => {
        const v = JSON.stringify(cambio);
        if (todos.has(archivo) && JSON.stringify(todos.get(archivo)) !== v) choca = true; else todos.set(archivo, cambio);
      };
      for (const d of diarios) for (const x of d.cambios) if (x && nombreQueVale(x.archivo) && esMio(x.cambio)) mete(x.archivo, x.cambio);
      for (const s of sueltos) mete(s.archivo, s.cambio);
      if (!choca) {
        const lista = [...todos].sort((a, b) => (a[1].fecha < b[1].fecha ? -1 : a[1].fecha > b[1].fecha ? 1 : a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
        let archivo = `diario-${new Date(ahora).toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
        for (let n = 2; diarios.some(d => d.archivo === archivo) || sueltos.some(s => s.archivo === archivo); n++) archivo = archivo.replace(/(-\d+)?\.json$/, `-${n}.json`);
        const fecha = lista.reduce((m, [, c]) => (Date.parse(c.fecha) > Date.parse(m) ? c.fecha : m), lista[0][1].fecha);
        escribir = { archivo, texto: JSON.stringify({ formato: 1, que: 'paquete', id: archivo.slice(0, -5), fecha, quien: persona,
          que_es: 'Los cambios de esta persona, juntos en un solo archivo para que el cuadro abra deprisa. Cada uno dice quién lo hizo y cuándo. Lo escribe el cuadro: no se toca.',
          cambios: lista.map(([archivo, cambio]) => ({ archivo, cambio })) }) + '\n' };
      }
    }
    return { escribir, borrar: [...borrar] };
  }
  function juntar(base, cambios) {
    const avisos = [];
    const tiendas = [];
    const porId = new Map();
    const paises = Object.assign({}, base.paises || {});
    // Los puntos de venta que se quitaron del cuadro a propósito (ajustes.json, «quitados»): no salen aunque una base
    // vieja aún los traiga, y no se vuelven a meter, ni a mano
    const quitados = (base.ajustes && Array.isArray(base.ajustes.quitados) ? base.ajustes.quitados : []).filter(objetoQuitado);
    const quitadoPorId = new Map(quitados.filter(q => q.id).map(q => [q.id, q]));
    for (const t of (base.tiendas || [])) {
      if (t && quitadoPorId.has(t.id)) continue;
      const f = fallaTienda(t);
      if (f) { avisos.push({ que: 'base', texto: `Una tienda de la base no sale: ${f} (${(t && t.nombre) || (t && t.id) || 'sin nombre'}).` }); continue; }
      if (porId.has(t.id)) { avisos.push({ que: 'base', texto: `La tienda ${t.id} está dos veces en la base: sale solo la primera.` }); continue; }
      const c = vacia(copia(t));
      tiendas.push(c);
      porId.set(c.id, c);
    }

    // Los agentes de partida
    const agentes = [], agentes_de_baja = [];
    const agentePorId = new Map();
    for (const a of (Array.isArray(base.agentes) ? base.agentes : [])) {
      const f = !a || typeof a !== 'object' || !lleno(a.id) ? 'le falta el id' : fallaCampoAgente('nombre', a.nombre, paises) || fallaCampoAgente('paises', a.paises, paises);
      if (f) { avisos.push({ que: 'base', texto: `Un agente de la base no sale: ${f} (${(a && a.nombre) || (a && a.id) || 'sin nombre'}).` }); continue; }
      if (agentePorId.has(a.id)) { avisos.push({ que: 'base', texto: `El agente ${a.id} está dos veces en la base: sale solo el primero.` }); continue; }
      const n = Object.assign({ correo: null }, copia(a), { alta: null, cambios: [] });
      agentes.push(n);
      agentePorId.set(n.id, n);
    }
    // Un país lo lleva un solo agente: si se le da a uno, se le quita al que lo llevaba
    const quitarPaises = (ps, menos) => agentes.forEach(o => { if (o !== menos) o.paises = o.paises.filter(p => !ps.includes(p)); });

    // Cómo buscamos (datos/como-buscamos.json)
    // Sin el archivo (las pruebas), las reglas quedan sin poner y no se avisa; con el archivo, lo que esté mal se avisa.
    const conReglas = base.reglas !== undefined;
    const g0 = base.reglas && typeof base.reglas === 'object' ? base.reglas : {};
    const reglas = { cuentas: [], cuentas_quitadas: [], cambios: [] };
    for (const k of CAMPOS_DE_REGLA) {
      const f = fallaRegla(k, g0[k], false);
      if (f && !conReglas) reglas[k] = null;
      else if (f) { avisos.push({ que: 'base', texto: `El archivo datos/como-buscamos.json no trae bien una regla: ${f}.` }); reglas[k] = null; } else reglas[k] = copia(g0[k]);
    }
    const cuentaPorId = new Map();
    for (const c of (Array.isArray(g0.cuentas) ? g0.cuentas : [])) {
      const f = fallaCuenta(c) || (lleno(c.puesta_por) && diaValido(c.puesta_el) ? '' : 'falta quién la puso y cuándo (puesta_por, puesta_el)');
      if (f) { avisos.push({ que: 'base', texto: `Una cuenta de «Dónde mira Claude en Instagram» no sale: ${f} (${(c && c.nombre) || (c && c.id) || 'sin nombre'}).` }); continue; }
      if (cuentaPorId.has(c.id)) { avisos.push({ que: 'base', texto: `La cuenta ${c.id} está dos veces: sale solo la primera.` }); continue; }
      const n = Object.assign({ instagram: null, nota: '' }, copia(c));
      reglas.cuentas.push(n);
      cuentaPorId.set(n.id, n);
    }
    const listados = [];

    // Las marcas de referencia de partida
    const r0 = base.referencia && typeof base.referencia === 'object' ? base.referencia : {};
    const referencia = {
      precio_minimo: precioValido(r0.precio_minimo_al_publico) ? r0.precio_minimo_al_publico : null,
      regla: typeof r0.regla === 'string' ? r0.regla : '',
      marcas: [], quitadas: [], cambios: [],
    };
    const marcaPorId = new Map();
    for (const m of (Array.isArray(r0.marcas) ? r0.marcas : [])) {
      const f = fallaMarca(m) || (lleno(m.puesta_por) && diaValido(m.puesta_el) ? '' : 'falta quién la puso y cuándo (puesta_por, puesta_el)');
      if (f) { avisos.push({ que: 'base', texto: `Una marca de referencia no sale: ${f} (${(m && m.nombre) || (m && m.id) || 'sin nombre'}).` }); continue; }
      if (marcaPorId.has(m.id)) { avisos.push({ que: 'base', texto: `La marca de referencia ${m.id} está dos veces: sale solo la primera.` }); continue; }
      const n = Object.assign({ instagram: null, localizador: null, encendida: true, nota: '' }, copia(m), { cambios: [] });
      referencia.marcas.push(n);
      marcaPorId.set(n.id, n);
    }
    const fuentes = [];

    // Leer los cambios (los de un paquete, uno a uno, como si cada uno fuera su archivo)
    const leidos = [];
    const vistos = new Map();
    for (const a of abrirPaquetes(cambios, avisos)) {
      const donde = `${a.persona}/${a.archivo}`;
      if (a.error) { avisos.push({ que: 'roto', archivo: donde, texto: `El archivo ${donde} no se ha podido leer (${a.error}).` }); continue; }
      let c = a.cambio;
      // Sin la marca invisible del principio (BOM) que pone algún programa de Windows al guardar en UTF-8
      if (c === undefined) try { c = JSON.parse(sinBom(a.texto)); } catch (e) {
        avisos.push({ que: 'roto', archivo: donde, texto: `El archivo ${donde} está roto: no se puede leer.` });
        continue;
      }
      if (!c || typeof c !== 'object' || c.formato !== 1 || typeof c.id !== 'string' || !fechaValida(c.fecha) || typeof c.quien !== 'string') {
        avisos.push({ que: 'roto', archivo: donde, texto: `El archivo ${donde} no es un cambio del cuadro (falta el formato, el id, la fecha o quién lo hizo).` });
        continue;
      }
      if (sinTildes(c.quien) !== sinTildes(a.persona)) {
        avisos.push({ que: 'no_cuadra', archivo: donde, texto: `El cambio ${donde} dice que lo hizo ${c.quien}, pero está en la carpeta de ${a.persona}: no se aplica.` });
        continue;
      }
      if (!QUE_SE_ENTIENDE.includes(c.que)) {
        avisos.push({ que: 'no_entiendo', archivo: donde, texto: `El cambio ${donde} («${c.que}») es de una versión más nueva del cuadro: esta no lo sabe leer.` });
        continue;
      }
      // El id de un cambio es único dentro de la carpeta de cada persona. El mismo cambio dos veces (una copia
      // de Drive, «archivo (1).json») cuenta una vez; dos cambios distintos con el mismo id, se avisa.
      const clave = sinTildes(a.persona) + '\n' + c.id;
      const igual = JSON.stringify(c);
      if (vistos.has(clave)) {
        if (vistos.get(clave).igual !== igual) avisos.push({ que: 'repetido', archivo: donde, texto: `El cambio ${donde} tiene el mismo id («${c.id}») que ${vistos.get(clave).donde}, pero dice otra cosa: no se aplica.` });
        continue;
      }
      vistos.set(clave, { igual, donde });
      leidos.push({ c, donde, cuando: Date.parse(c.fecha), persona: sinTildes(a.persona) });
    }
    const orden = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    // Primero las tiendas nuevas (una tienda nunca se quita): así, si el reloj de un ordenador va atrasado, lo que se
    // apunta de una tienda que metió otro no se pierde. Lo demás, del más viejo al más nuevo.
    const alta = x => (x.c.que === 'tienda_nueva' ? 0 : 1);
    leidos.sort((x, y) => alta(x) - alta(y) || x.cuando - y.cuando || orden(x.persona, y.persona) || orden(x.c.id, y.c.id));

    // Aplicarlos, del más viejo al más nuevo
    let aplicados = 0;
    const noVale = (donde, texto) => avisos.push({ que: 'no_vale', archivo: donde, texto });
    const resueltas = new Map();   // parejas de tiendas ya miradas («es_la_misma»): «id|id» → {misma, quien, fecha}
    // La campaña que se vende ahora: la de ajustes.json, o la del último «campana_cambia» (cada temporada)
    const ajustes = Object.assign(copia(base.ajustes || {}), { campana_cambios: [] });
    const yaNoEsta = (donde, id) => {
      const q = quitadoPorId.get(id);
      return q ? `El cambio ${donde} es de ${q.nombre} (${q.ciudad || q.pais}), que se quitó del cuadro el ${fechaCorta(q.quitada_el)}: no se apunta nada suyo.`
        : `El cambio ${donde} es de una tienda que no está (${id}).`;
    };
    // La tienda de la que habla un cambio (o un aviso si no está)
    const noEsta = (donde, id) => avisos.push({ que: quitadoPorId.has(id) ? 'quitada' : 'no_vale', archivo: donde, texto: yaNoEsta(donde, id) });
    const tiendaDe = (c, donde) => {
      const t = porId.get(c.tienda_id);
      if (!t) noEsta(donde, c.tienda_id);
      return t || null;
    };
    const objeto = v => v && typeof v === 'object' && !Array.isArray(v);
    // ¿Es punto de venta ya? Una candidata lo es desde que su último contacto (por su día) dice «Cliente abierto»
    const ultimoContacto = t => t.contactos.reduce((u, k) => (!u || k.dia > u.dia || (k.dia === u.dia && Date.parse(k.fecha) >= Date.parse(u.fecha)) ? k : u), null);
    const esPuntoDeVenta = t => t.tipo === 'punto_de_venta' || (t.tipo === 'candidata' && (ultimoContacto(t) || {}).paso === 'abi');
    for (const { c, donde } of leidos) {
      if (c.que === 'tienda_nueva') {
        const t = c.tienda;
        const f = fallaTienda(t);
        if (f) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La tienda nueva de ${donde} no entra: ${f}.` }); continue; }
        // Una tienda nueva solo trae lo que una persona puede poner: nada de Pasarela ni de la web
        const sobra = Object.keys(t).filter(k => k !== 'id' && !CAMPOS_QUE_CAMBIAN.includes(k));
        if (sobra.length) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La tienda nueva de ${donde} trae lo que no se puede poner a mano (${sobra.join(', ')}): no entra.` }); continue; }
        if (porId.has(t.id)) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La tienda nueva de ${donde} ya existe (${t.id}): no se mete dos veces.` }); continue; }
        const quitada = quitadoPorId.get(t.id) || quitadoParecido(t, quitados);
        if (quitada) { avisos.push({ que: 'quitada', archivo: donde, texto: `La tienda nueva de ${donde} (${t.nombre}, ${t.ciudad || t.pais}) es ${quitada.nombre}, ${quitada.ciudad || quitada.pais}: se quitó del cuadro el ${fechaCorta(quitada.quitada_el)}. No se vuelve a meter.` }); continue; }
        if (t.descartada === true) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La tienda nueva de ${donde} viene descartada: una tienda que no pasa no se mete en el cuadro (se apunta en descartadas.md).` }); continue; }
        const ya = repetidaDe(t, tiendas);
        if (ya) {
          // Un punto de venta que ya estaba como candidata: se pasa la candidata a punto de venta (una tienda, una ficha).
          // (Las tiendas nuevas entran antes que los demás cambios: aquí aún no se sabe si la candidata está descartada.)
          const pasala = t.tipo === 'punto_de_venta' && ya.tipo === 'candidata'
            ? ` Si es la misma tienda y vende Pedro García, pasa esa candidata (${ya.id}) a punto de venta con un tienda_cambia («tipo», «no_sale_en_la_web_de_pg», «prueba» y, si no la tenía, «direccion»; si está descartada, también «descartada»: false).` : '';
          avisos.push({ que: 'repetida', archivo: donde, texto: `La tienda nueva de ${donde} (${t.nombre}, ${t.ciudad || t.pais}) ya está en el cuadro: es ${ya.nombre}, ${ya.ciudad || ya.pais} (${ya.tipo === 'candidata' ? 'candidata' : 'punto de venta'}). No se mete dos veces.${pasala}` });
          continue;
        }
        const n = vacia(copia(t));
        n.origen = 'cambios';
        n.alta = { quien: c.quien, fecha: c.fecha };
        tiendas.push(n);
        porId.set(n.id, n);
        aplicados++;
      } else if (c.que === 'tienda_cambia') {
        const t = porId.get(c.tienda_id);
        if (!t) { noEsta(donde, c.tienda_id); continue; }
        const campos = c.campos && typeof c.campos === 'object' && !Array.isArray(c.campos) ? c.campos : null;
        const nombres = campos ? Object.keys(campos) : [];
        const prohibidos = nombres.filter(k => !CAMPOS_QUE_CAMBIAN.includes(k));
        if (!nombres.length || prohibidos.length) {
          avisos.push({ que: 'no_vale', archivo: donde, texto: prohibidos.length ? `El cambio ${donde} toca lo que no se puede cambiar (${prohibidos.join(', ')}).` : `El cambio ${donde} no dice qué cambia.` });
          continue;
        }
        if ('tipo' in campos && campos.tipo !== t.tipo && ORIGENES_DE_LA_BASE.includes(t.origen)) {
          avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} quiere pasar a ${campos.tipo === 'candidata' ? 'candidata' : 'punto de venta'} una tienda de la base (${t.nombre}): no se puede.` });
          continue;
        }
        if (t.tipo === 'candidata' && !('tipo' in campos) && esPuntoDeVenta(t) && (campos.descartada === true || campos.no_sale_en_la_web_de_pg === true)) {
          avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} ${campos.descartada === true ? `descarta ${t.nombre}, que ya es cliente abierto (cuenta como punto de venta): no entra.` : `dice que ${t.nombre} no sale en la web de Pedro García, pero ya es cliente abierto: el cuadro ya lo dice solo. No hace falta.`}` });
          continue;
        }
        const nueva = Object.assign(copia(t), copia(campos));
        if ('en_la_web' in campos && t.origen === 'propia') { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} toca «en_la_web» de la tienda propia de la marca: no se puede.` }); continue; }
        // (si el cambio solo trae «en_la_web» a uno que no salía, el aviso claro es el de fallaTienda)
        if (campos.no_sale_en_la_web_de_pg === true && (t.origen === 'propia' || nueva.en_la_web)) {
          avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} dice que ${t.nombre} no sale en la web de Pedro García, pero sí sale${t.origen === 'propia' ? ' (es la tienda de la marca)' : ''}: no entra.` });
          continue;
        }
        const f = fallaTienda(nueva);
        if (f) { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} deja la tienda mal: ${f}.` }); continue; }
        if (['nombre', 'ciudad', 'pais', 'instagram', 'web', 'direccion', 'en_la_web'].some(k => k in campos)) {
          const ya = repetidaDe(nueva, tiendas);
          if (ya) { avisos.push({ que: 'repetida', archivo: donde, texto: `El cambio ${donde} dejaría ${t.nombre} igual que ${ya.nombre} (${ya.ciudad || ya.pais}), que ya está en el cuadro: no entra. Una tienda, una ficha.` }); continue; }
        }
        Object.assign(t, copia(campos));
        t.cambios.push({ quien: c.quien, fecha: c.fecha, campos: nombres, motivo: typeof c.motivo === 'string' ? c.motivo : '' });
        aplicados++;
      } else if (c.que === 'fuente_mirada') {
        const f = fallaFuente(c.fuente);
        if (f) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La fuente mirada de ${donde} no entra: ${f}.` }); continue; }
        const nf = Object.assign({ pais: null, nota: '', en_marcha: false }, copia(c.fuente), { quien: c.quien, fecha: c.fecha, veces: 1 });
        // La misma cuenta de Instagram escrita de otra manera («Instagram @x (seguidos)», «@x») es la misma fuente
        const clave = f => [f.tipo, (f.tipo === 'instagram' && cuentaIg(f.cuenta)) || sinTildes(f.cuenta), f.pais || ''].join('|');
        const i = fuentes.findIndex(f => clave(f) === clave(nf));
        if (i >= 0) {
          nf.veces = fuentes[i].veces + 1;
          // mientras se mira («⏳») cuenta lo último; acabada, las tiendas que entraron son las más que salieron en una vez
          if (!nf.en_marcha && !fuentes[i].en_marcha && fuentes[i].tiendas_salieron > nf.tiendas_salieron) { nf.tiendas_salieron = fuentes[i].tiendas_salieron; nf.cuenta = fuentes[i].cuenta; }
          fuentes.splice(i, 1);
        }
        fuentes.push(nf);
        aplicados++;
      } else if (c.que === 'marca_nueva') {
        const m = c.marca;
        const f = fallaMarca(m);
        if (f) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La marca de referencia nueva de ${donde} no entra: ${f}.` }); continue; }
        const sobra = Object.keys(m).filter(k => k !== 'id' && !CAMPOS_DE_MARCA.includes(k));
        if (sobra.length) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La marca de referencia nueva de ${donde} trae lo que no se puede poner (${sobra.join(', ')}): no entra.` }); continue; }
        if (marcaPorId.has(m.id)) { avisos.push({ que: 'no_vale', archivo: donde, texto: `La marca de referencia de ${donde} ya está (${m.id}): no se mete dos veces.` }); continue; }
        const n = Object.assign({ instagram: null, localizador: null, encendida: true, nota: '' }, copia(m), { puesta_por: c.quien, puesta_el: c.fecha.slice(0, 10), cambios: [] });
        referencia.marcas.push(n);
        marcaPorId.set(n.id, n);
        aplicados++;
      } else if (c.que === 'marca_cambia') {
        const m = marcaPorId.get(c.marca_id);
        if (!m) { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} es de una marca de referencia que no está (${c.marca_id}).` }); continue; }
        const campos = c.campos && typeof c.campos === 'object' && !Array.isArray(c.campos) ? c.campos : null;
        const nombres = campos ? Object.keys(campos) : [];
        const prohibidos = nombres.filter(k => !CAMPOS_DE_MARCA.includes(k));
        if (!nombres.length || prohibidos.length) {
          avisos.push({ que: 'no_vale', archivo: donde, texto: prohibidos.length ? `El cambio ${donde} toca lo que no se puede cambiar de una marca (${prohibidos.join(', ')}).` : `El cambio ${donde} no dice qué cambia.` });
          continue;
        }
        const mal = nombres.map(k => COMO_ES_MARCA[k](campos[k])).find(Boolean);
        if (mal) { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} deja mal la marca ${m.nombre}: ${mal}.` }); continue; }
        Object.assign(m, copia(campos));
        m.cambios.push({ quien: c.quien, fecha: c.fecha, campos: nombres });
        aplicados++;
      } else if (c.que === 'marca_quita') {
        const m = marcaPorId.get(c.marca_id);
        if (!m) { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} quita una marca de referencia que no está (${c.marca_id}).` }); continue; }
        referencia.marcas.splice(referencia.marcas.indexOf(m), 1);
        marcaPorId.delete(m.id);
        referencia.quitadas.push({ id: m.id, nombre: m.nombre, quien: c.quien, fecha: c.fecha });
        aplicados++;
      } else if (c.que === 'precio_minimo_cambia') {
        if (!precioValido(c.precio)) { avisos.push({ que: 'no_vale', archivo: donde, texto: `El cambio ${donde} no trae bien el precio mínimo (un número mayor que 0).` }); continue; }
        referencia.cambios.push({ quien: c.quien, fecha: c.fecha, antes: referencia.precio_minimo, ahora: c.precio });
        referencia.precio_minimo = c.precio;
        aplicados++;
      } else if (c.que === 'nota') {
        const t = tiendaDe(c, donde); if (!t) continue;
        if (!lleno(c.texto)) { noVale(donde, `La nota de ${donde} está vacía.`); continue; }
        t.notas.push({ id: c.id, quien: c.quien, fecha: c.fecha, texto: c.texto.trim() });
        aplicados++;
      } else if (c.que === 'nota_quita' || c.que === 'contacto_quita') {
        const t = tiendaDe(c, donde); if (!t) continue;
        const lista = c.que === 'nota_quita' ? t.notas : t.contactos;
        const i = lista.findIndex(n => n.id === c.de_id && sinTildes(n.quien) === sinTildes(c.de_quien));
        if (i < 0) { noVale(donde, `El cambio ${donde} quita ${c.que === 'nota_quita' ? 'una nota' : 'un contacto'} que no está.`); continue; }
        lista.splice(i, 1);
        aplicados++;
      } else if (c.que === 'contacto') {
        const t = tiendaDe(c, donde); if (!t) continue;
        if (t.tipo !== 'candidata' && !t.contactos.length) { noVale(donde, `El contacto de ${donde} es de ${t.nombre}, que no es una candidata: los contactos son para abrir clientes nuevos.`); continue; }
        const f = fallaContacto(c.contacto, c.paso, c.proximo);
        if (f) { noVale(donde, `El contacto de ${donde} no entra: ${f}.`); continue; }
        const k = c.contacto, pr = c.proximo;
        t.contactos.push({ id: c.id, quien: c.quien, fecha: c.fecha, dia: k.dia, como: k.como, con: lleno(k.con) ? k.con.trim() : '',
          dijo: k.dijo.trim(), quedo: k.quedo.trim(), paso: c.paso, proximo: pr ? { que: pr.que.trim(), dia: pr.dia || null } : null });
        aplicados++;
      } else if (c.que === 'porque_dejo') {
        const t = tiendaDe(c, donde); if (!t) continue;
        if (!esPuntoDeVenta(t) || typeof c.texto !== 'string') { noVale(donde, `El cambio ${donde} no entra: «por qué dejó de comprar» es de un punto de venta y es un texto.`); continue; }
        t.porque = lleno(c.texto) ? { texto: c.texto.trim(), quien: c.quien, fecha: c.fecha } : null;
        aplicados++;
      } else if (c.que === 'pedido') {
        if (!PEDIDOS.includes(c.pedido) || !Array.isArray(c.tiendas) || !c.tiendas.length || !c.tiendas.every(lleno)) {
          noVale(donde, `El pedido de ${donde} no entra: tiene que decir qué se pide (${PEDIDOS.join(', ')}) y de qué tiendas.`); continue;
        }
        const ts = [...new Set(c.tiendas)].map(id => porId.get(id)).filter(Boolean);
        const faltan = new Set(c.tiendas).size - ts.length;
        if (faltan) noVale(donde, `El pedido de ${donde} lleva ${faltan === 1 ? '1 tienda que no está' : faltan + ' tiendas que no están'}: se pide solo de las demás.`);
        if (!ts.length) continue;
        for (const t of ts) { t.pedidos = t.pedidos.filter(x => x.pedido !== c.pedido); t.pedidos.push({ pedido: c.pedido, quien: c.quien, fecha: c.fecha }); }
        aplicados++;
      } else if (c.que === 'pedido_cierra') {
        const t = tiendaDe(c, donde); if (!t) continue;
        const lo = c.lo_que_cambio === undefined ? [] : c.lo_que_cambio;
        if (!PEDIDOS.includes(c.pedido) || !['hecho', 'quitado'].includes(c.como) || !Array.isArray(lo) || !lo.every(lleno)) {
          noVale(donde, `El cambio ${donde} no entra: tiene que decir qué pedido (${PEDIDOS.join(', ')}), si está hecho o quitado y, si lleva lo que cambió, una lista de textos.`); continue;
        }
        t.pedidos = t.pedidos.filter(x => x.pedido !== c.pedido);
        if (c.como === 'hecho') t[c.pedido === 'volver_a_mirar' ? 'mirada' : 'instagram_mirado'] = { quien: c.quien, fecha: c.fecha, lo_que_cambio: lo.map(x => x.trim()) };
        aplicados++;
      } else if (c.que === 'agente_nuevo') {
        const a = c.agente;
        if (!objeto(a) || !lleno(a.id)) { noVale(donde, `El agente nuevo de ${donde} no entra: le falta el id.`); continue; }
        const sobra = Object.keys(a).filter(k => k !== 'id' && !CAMPOS_DE_AGENTE.includes(k));
        const f = sobra.length ? `trae lo que no se puede poner (${sobra.join(', ')})`
          : fallaCampoAgente('nombre', a.nombre, paises) || fallaCampoAgente('paises', a.paises, paises) || (a.correo === undefined ? '' : fallaCampoAgente('correo', a.correo, paises));
        if (f) { noVale(donde, `El agente nuevo de ${donde} no entra: ${f}.`); continue; }
        if (agentePorId.has(a.id)) { noVale(donde, `El agente de ${donde} ya está (${a.id}): no se mete dos veces.`); continue; }
        const n = { id: a.id, nombre: a.nombre.trim(), correo: lleno(a.correo) ? a.correo.trim() : null, paises: [...new Set(a.paises)], alta: { quien: c.quien, fecha: c.fecha }, cambios: [] };
        quitarPaises(n.paises, null);
        agentes.push(n);
        agentePorId.set(n.id, n);
        aplicados++;
      } else if (c.que === 'agente_cambia') {
        const a = agentePorId.get(c.agente_id);
        if (!a) { noVale(donde, `El cambio ${donde} es de un agente que no está (${c.agente_id}).`); continue; }
        const campos = objeto(c.campos) ? c.campos : null;
        const nombres = campos ? Object.keys(campos) : [];
        const prohibidos = nombres.filter(k => !CAMPOS_DE_AGENTE.includes(k));
        if (!nombres.length || prohibidos.length) { noVale(donde, prohibidos.length ? `El cambio ${donde} toca lo que no se puede cambiar de un agente (${prohibidos.join(', ')}).` : `El cambio ${donde} no dice qué cambia.`); continue; }
        const mal = nombres.map(k => fallaCampoAgente(k, campos[k], paises)).find(Boolean);
        if (mal) { noVale(donde, `El cambio ${donde} deja mal al agente ${a.nombre}: ${mal}.`); continue; }
        if ('nombre' in campos) a.nombre = campos.nombre.trim();
        if ('correo' in campos) a.correo = lleno(campos.correo) ? campos.correo.trim() : null;
        if ('paises' in campos) { a.paises = [...new Set(campos.paises)]; quitarPaises(a.paises, a); }
        a.cambios.push({ quien: c.quien, fecha: c.fecha, campos: nombres });
        aplicados++;
      } else if (c.que === 'agente_baja') {
        const a = agentePorId.get(c.agente_id);
        if (!a) { noVale(donde, `El cambio ${donde} da de baja a un agente que no está (${c.agente_id}).`); continue; }
        agentes.splice(agentes.indexOf(a), 1);
        agentePorId.delete(a.id);
        agentes_de_baja.push({ id: a.id, nombre: a.nombre, paises: a.paises, quien: c.quien, fecha: c.fecha });
        aplicados++;
      } else if (c.que === 'listado_crm') {
        if (!lleno(c.archivo) || !Array.isArray(c.filas) || !c.filas.length) { noVale(donde, `El listado del CRM de ${donde} no entra: le falta el nombre del archivo o las filas.`); continue; }
        const ultimas = new Map();   // si una tienda sale dos veces, cuenta su temporada más nueva
        let malas = 0;
        for (const r of c.filas) {
          const t = objeto(r) ? porId.get(r.tienda_id) : null;
          if (!t || !esPuntoDeVenta(t) || !esTemporada(r.ultima)) { malas++; continue; }
          const antes = ultimas.get(t);
          if (!antes || numTemporada(r.ultima) > numTemporada(antes)) ultimas.set(t, r.ultima);
        }
        // Manda lo más nuevo: un listado viejo metido después no le quita a una tienda la temporada de uno más nuevo
        for (const [t, ultima] of ultimas) if (!t.crm || numTemporada(ultima) >= numTemporada(t.crm.ultima)) t.crm = { ultima, quien: c.quien, fecha: c.fecha, archivo: c.archivo };
        const buenas = ultimas.size;
        if (malas) noVale(donde, `${malas === 1 ? '1 fila' : malas + ' filas'} del listado del CRM de ${donde} no se ${malas === 1 ? 'aplica' : 'aplican'}: la tienda no está o la temporada no está bien escrita.`);
        if (!buenas) continue;
        listados.push({ archivo: c.archivo, quien: c.quien, fecha: c.fecha, tiendas: buenas });
        aplicados++;
      } else if (c.que === 'campana_cambia') {
        if (!esTemporada(c.campana)) { noVale(donde, `El cambio de campaña de ${donde} no entra: la campaña se escribe como en el cuadro («V-2028» o «INV-27/28»).`); continue; }
        const antes = ajustes.campana_actual || null;
        if (antes && c.campana === antes) { aplicados++; continue; }   // ya era esa: no cambia nada
        if (antes && numTemporada(c.campana) < numTemporada(antes)) { noVale(donde, `El cambio de campaña de ${donde} no entra: ${nombreTemporada(c.campana)} es anterior a la de ahora (${nombreTemporada(antes)}). La campaña solo va hacia delante.`); continue; }
        if (antes && numTemporada(c.campana) - numTemporada(antes) > 1) avisos.push({ que: 'campana_salto', texto: `La campaña pasa de ${nombreTemporada(antes)} a ${nombreTemporada(c.campana)} (${donde}): se salta alguna temporada. Si no es así, hay que arreglar ese cambio.` });
        ajustes.campana_cambios.push({ antes, ahora: c.campana, quien: c.quien, fecha: c.fecha });
        ajustes.campana_actual = c.campana;
        aplicados++;
      } else if (c.que === 'regla_cambia') {
        const campos = objeto(c.campos) ? c.campos : null;
        const nombres = campos ? Object.keys(campos) : [];
        const prohibidos = nombres.filter(k => !CAMPOS_DE_REGLA.includes(k));
        if (!nombres.length || prohibidos.length) { noVale(donde, prohibidos.length ? `El cambio ${donde} toca lo que no es una regla de búsqueda (${prohibidos.join(', ')}).` : `El cambio ${donde} no dice qué regla cambia.`); continue; }
        const mal = nombres.map(k => fallaRegla(k, campos[k], true)).find(Boolean);
        if (mal) { noVale(donde, `El cambio ${donde} no entra: ${mal}.`); continue; }
        for (const k of nombres) reglas[k] = k === 'entran' ? Object.assign({}, reglas.entran || {}, copia(campos.entran)) : campos[k];
        reglas.cambios.push({ quien: c.quien, fecha: c.fecha, campos: copia(campos) });
        aplicados++;
      } else if (c.que === 'cuenta_nueva') {
        const k = c.cuenta;
        const sobra = objeto(k) ? Object.keys(k).filter(x => !['id', 'nombre', 'instagram', 'nota', 'vale_sola'].includes(x)) : [];
        const f = fallaCuenta(k) || (sobra.length ? `trae lo que no se puede poner (${sobra.join(', ')})` : '');
        if (f) { noVale(donde, `La cuenta nueva de ${donde} no entra: ${f}.`); continue; }
        if (cuentaPorId.has(k.id)) { noVale(donde, `La cuenta de ${donde} ya está (${k.id}): no se mete dos veces.`); continue; }
        const n = Object.assign({ instagram: null, nota: '' }, copia(k), { puesta_por: c.quien, puesta_el: c.fecha.slice(0, 10) });
        reglas.cuentas.push(n);
        cuentaPorId.set(n.id, n);
        aplicados++;
      } else if (c.que === 'es_la_misma') {
        const ids = Array.isArray(c.tiendas) ? c.tiendas : [];
        if (ids.length !== 2 || !ids.every(lleno) || ids[0] === ids[1] || typeof c.misma !== 'boolean') {
          noVale(donde, `El cambio ${donde} no entra: tiene que decir las dos tiendas («tiendas»: [id, id]) y si son la misma («misma»: true o false).`); continue;
        }
        const falta = ids.find(id => !porId.get(id));
        if (falta) { noVale(donde, `El cambio ${donde} es de una tienda que no está (${falta}).`); continue; }
        resueltas.set(parDe(ids[0], ids[1]), { misma: c.misma, quien: c.quien, fecha: c.fecha, ids });
        aplicados++;
      } else if (c.que === 'cuenta_cambia') {
        const k = cuentaPorId.get(c.cuenta_id);
        if (!k) { noVale(donde, `El cambio ${donde} cambia una cuenta que no está (${c.cuenta_id}).`); continue; }
        const campos = objeto(c.campos) ? c.campos : null;
        const nombres = campos ? Object.keys(campos) : [];
        const prohibidos = nombres.filter(x => !['nombre', 'instagram', 'nota', 'vale_sola'].includes(x));
        if (!nombres.length || prohibidos.length) { noVale(donde, prohibidos.length ? `El cambio ${donde} toca lo que no se puede cambiar de una cuenta (${prohibidos.join(', ')}).` : `El cambio ${donde} no dice qué cambia de la cuenta.`); continue; }
        const f = fallaCuenta(Object.assign({}, k, copia(campos)));
        if (f) { noVale(donde, `El cambio de la cuenta de ${donde} no entra: ${f}.`); continue; }
        Object.assign(k, copia(campos));
        (k.cambios = k.cambios || []).push({ quien: c.quien, fecha: c.fecha, campos: copia(campos) });
        aplicados++;
      } else if (c.que === 'cuenta_quita') {
        const k = cuentaPorId.get(c.cuenta_id);
        if (!k) { noVale(donde, `El cambio ${donde} quita una cuenta que no está (${c.cuenta_id}).`); continue; }
        reglas.cuentas.splice(reglas.cuentas.indexOf(k), 1);
        cuentaPorId.delete(k.id);
        reglas.cuentas_quitadas.push({ id: k.id, nombre: k.nombre, quien: c.quien, fecha: c.fecha });
        aplicados++;
      }
    }

    // El seguimiento de cada candidata: manda el último contacto (por su día; a igual día, el último apuntado).
    // Con el paso «Cliente abierto», la candidata pasa a punto de venta Pedro García.
    for (const t of tiendas) {
      t.contactos.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : Date.parse(a.fecha) - Date.parse(b.fecha)));
      const ult = t.contactos[t.contactos.length - 1];
      t.paso = ult ? ult.paso : t.tipo === 'candidata' ? 'sin' : null;
      t.proximo = ult ? ult.proximo : null;
      t.abierta = t.tipo === 'candidata' && t.paso === 'abi';
      if (t.abierta) t.tipo = 'punto_de_venta';
    }

    for (const t of tiendas) {
      t.zona = paises[t.pais] || '';
      if (!t.zona) avisos.push({ que: 'pais', texto: `${t.nombre}: el país «${t.pais}» no tiene zona en paises.json; sale solo en «Todo el mundo».` });
      // Las marcas de referencia (encendidas) que lleva, por su nombre y sin mirar tildes ni mayúsculas
      const suyas = new Set((Array.isArray(t.marcas) ? t.marcas : []).map(sinTildes));
      t.marcas_de_referencia = referencia.marcas.filter(m => m.encendida && suyas.has(sinTildes(m.nombre))).map(m => m.nombre);
    }
    for (const f of fuentes) {
      if (f.pais && !paises[f.pais]) avisos.push({ que: 'pais', texto: `La fuente mirada ${f.cuenta}: el país «${f.pais}» no está en paises.json.` });
    }
    /* Al final, con todo puesto: dos tiendas del mismo país con el mismo Instagram o la misma web, sin dos direcciones
       distintas, pueden ser la misma con la ciudad escrita de otra manera. No se quita ninguna: se avisa («¿es la misma?») */
    // (se agrupan por Instagram y por web para no comparar cada tienda con todas)
    /* Una candidata que ya es un punto de venta no cuenta (ni en el mapa, ni en las cuentas, ni en las listas de candidatas)
       hasta que alguien diga «son dos tiendas» (es_la_misma con misma: false). Si dicen que es la misma, se queda apartada
       sin avisar más. El mismo nombre en otra ciudad no es un aviso: su ficha dice que su otra tienda ya es punto de venta. */
    // (una candidata que ha pasado a «Cliente abierto» también se mira: si no, sería un punto de venta repetido)
    for (const t of tiendas) {
      if (!(t.tipo === 'candidata' || t.abierta) || cerrada(t) || descartada(t)) continue;
      const m = yaEsPuntoDeVenta(t, tiendas);
      if (!m) continue;
      const r = resueltas.get(parDe(t.id, m.tienda.id));
      if (r && !r.misma) continue;
      const donde = `${m.tienda.nombre} (${m.tienda.ciudad || m.tienda.pais})`;
      if (m.otra_ciudad) { t.otra_tienda = { id: m.tienda.id, nombre: m.tienda.nombre, ciudad: m.tienda.ciudad || m.tienda.pais, porque: m.porque }; continue; }
      t.ya_es = { id: m.tienda.id, nombre: m.tienda.nombre, ciudad: m.tienda.ciudad || '', porque: m.porque, resuelto: r ? { quien: r.quien, fecha: r.fecha } : null };
      if (!r) avisos.push({ que: 'ya_es_punto_de_venta', archivo: null, tiendas: [t.id, m.tienda.id],
        texto: `La candidata ${t.nombre} (${t.ciudad || t.pais}) parece el punto de venta ${donde} (${m.porque}). No cuenta como candidata hasta que alguien diga si son la misma tienda.` });
    }
    /* Dos candidatas que alguien ha dicho que son la misma tienda (es_la_misma con misma: true): cuenta la que se metió
       primero; la otra se queda apartada, como repetida, con su ficha (nada se borra). */
    for (const r of resueltas.values()) {
      if (!r.misma) continue;
      const [a, b] = r.ids.map(id => porId.get(id));
      if (!a || !b || a.tipo !== 'candidata' || b.tipo !== 'candidata' || a.ya_es || b.ya_es || descartada(a) || descartada(b)) continue;
      const cuando = t => (t.alta && Date.parse(t.alta.fecha)) || 0;
      const [vieja, nueva] = cuando(a) < cuando(b) || (cuando(a) === cuando(b) && a.id < b.id) ? [a, b] : [b, a];
      nueva.ya_es = { id: vieja.id, nombre: vieja.nombre, ciudad: vieja.ciudad || '', porque: 'la misma tienda', resuelto: { quien: r.quien, fecha: r.fecha }, repetida: true };
    }
    const grupos = new Map(), parejas = new Set();
    for (const t of tiendas) for (const k of ['i ' + cuentaIg(t.instagram), 'w ' + claveWeb(t.web)]) if (k.length > 2) (grupos.get(k) || grupos.set(k, []).get(k)).push(t);
    for (const [k, g] of grupos) {
      for (let x = 0; x < g.length; x++) for (let y = x + 1; y < g.length; y++) {
        const o = g[x], t = g[y], par = o.id + '|' + t.id;
        if (parejas.has(par) || resueltas.has(parDe(o.id, t.id)) || o.ya_es || t.ya_es || descartada(o) || descartada(t) || repetidaLejos(t, [o]) !== o) continue;
        parejas.add(par);
        avisos.push({ que: 'se_parece', archivo: null, tiendas: [o.id, t.id],
          texto: `${o.nombre} (${o.ciudad || o.pais}) y ${t.nombre} (${t.ciudad || t.pais}) tienen ${k[0] === 'i' ? 'el mismo Instagram' : 'la misma web'} y están a menos de 2 km: ¿son la misma tienda? Si son dos, poned la dirección de cada una.` });
      }
    }
    return { tiendas, agentes, agentes_de_baja, paises, ajustes, referencia, reglas, fuentes, listados, aplicados, leidos: leidos.length, avisos };
  }

  // ── Agentes: el de la candidata es el que lleva su país ──
  function agenteDe(tienda, agentes) {
    if (!tienda || !(tienda.tipo === 'candidata' || tienda.abierta)) return null;
    return (agentes || []).find(a => (a.paises || []).includes(tienda.pais)) || null;
  }

  // ── Tipo para la pantalla: 'cli' punto de venta, 'mej' candidata de las mejores, 'enc' candidata ──
  function forma(t) { return t.tipo === 'punto_de_venta' ? 'cli' : t.de_las_mejores ? 'mej' : 'enc'; }
  // Una tienda cerrada (su prueba de vida dice «cerrada»): se queda en el cuadro para que nadie la vuelva a meter,
  // pero no sale en el mapa, ni en las cuentas, ni en lo que toca mirar, ni cerca de nadie
  const cerrada = t => !!(t && t.sigue_abierta && typeof t.sigue_abierta === 'object' && t.sigue_abierta.cerrada === true);

  // ── Los países, con Estados Unidos delante y los demás por orden alfabético ──
  function paisesDe(tiendas) {
    return [...new Set(tiendas.map(t => t.pais))]
      .sort((a, b) => (a === 'Estados Unidos' ? -1 : b === 'Estados Unidos' ? 1 : a.localeCompare(b, 'es')));
  }

  /* Filtros de la lista. f = {zona, pais, tipo, agente}; tipo: todas | cli | cand | mej | dor
     campana: la que se vende ahora; agentes: para el filtro por agente */
  // El filtro «Farfetch» (mapa, listado por países y «Tiendas»): 'todas', 'si' (venden en Farfetch) o 'no'
  const pasaFarfetch = (t, que) => !que || que === 'todas' || (que === 'si') === !!t.farfetch;
  function filtrar(tiendas, f, campana, agentes) {
    return tiendas.filter(t =>
      (!f.zona || f.zona === 'mundo' || t.zona === f.zona) &&
      (!f.pais || f.pais === 'Todos' || t.pais === f.pais) &&
      (!f.tipo || f.tipo === 'todas' || (!apartada(t) && (
        (f.tipo === 'cli' && t.tipo === 'punto_de_venta') ||
        (f.tipo === 'cand' && t.tipo === 'candidata') ||
        (f.tipo === 'mej' && t.tipo === 'candidata' && !!t.de_las_mejores) ||
        (f.tipo === 'dor' && estadoCompra(t, campana).nivel === 'alarma')))) &&
      (!f.agente || f.agente === 'todos' || ((agenteDe(t, agentes) || {}).id === f.agente)) &&
      pasaFarfetch(t, f.farfetch));
  }

  /* Orden: 'mej' primero las mejores, luego los puntos de venta (los de más temporadas con compra delante) y las candidatas;
            'pr' zapato más caro; 'ciu' por ciudad. A igualdad, por nombre. */
  function ordenar(lista, orden) {
    const peso = t => (forma(t) === 'mej' ? 0 : forma(t) === 'cli' ? 1 : 2);
    const pedidos = t => temporadasConCompra(t);
    const precio = t => (typeof t.precio_zapato === 'number' ? t.precio_zapato : -1);
    const nombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
    const l = lista.slice();
    if (orden === 'pr') l.sort((a, b) => precio(b) - precio(a) || nombre(a, b));
    else if (orden === 'ciu') l.sort((a, b) => String(a.ciudad || '').localeCompare(String(b.ciudad || ''), 'es') || nombre(a, b));
    else l.sort((a, b) => peso(a) - peso(b) || pedidos(b) - pedidos(a) || precio(b) - precio(a) || nombre(a, b));
    return l;
  }

  /* «Cómo buscamos» ④: los mejores puntos de venta de Pedro García, cuyo Instagram mira Claude (decidido por el
     coordinador el 04/12/2026). Son los puntos de venta activos: sin la alarma de «más de un año sin comprar».
     Los que no tienen compras en Pasarela (los de la web de Pedro García, su tienda propia y los metidos porque venden
     Pedro García aunque no salgan en su web) se dan por activos.
     Orden: primero los que han comprado más recientemente (temporada más nueva; a igualdad, más temporadas con compra), luego los
     que no tienen compras en Pasarela; a igualdad, por nombre. Sin tope: Claude mira 6–8 cuentas al día, por orden.
     Devuelve { con: los que tienen Instagram, sin: los activos a los que aún les falta el Instagram }; cada uno es
     { tienda, ultima } (ultima: la temporada de su última compra, o '' si no se sabe). */
  function mejoresPuntosDeVenta(tiendas, campana) {
    const activos = (tiendas || []).filter(t => t.tipo === 'punto_de_venta' && !cerrada(t)).map(t => ({ tienda: t, e: estadoCompra(t, campana) }))
      .filter(x => x.e.nivel !== 'alarma');
    const num = x => (x.e.ultima ? numTemporada(x.e.ultima) : -Infinity);
    const pedidos = x => temporadasConCompra(x.tienda);
    activos.sort((a, b) => (num(b) - num(a)) || (pedidos(b) - pedidos(a)) || a.tienda.nombre.localeCompare(b.tienda.nombre, 'es'));
    const fuera = x => ({ tienda: x.tienda, ultima: x.e.ultima });
    return { con: activos.filter(x => cuentaIg(x.tienda.instagram)).map(fuera), sin: activos.filter(x => !cuentaIg(x.tienda.instagram)).map(fuera) };
  }

  // En cuántas temporadas compró Pedro García de verdad (lo que Pasarela da por vendido), sin repetir
  function temporadasConCompra(t) {
    const l = t && t.pasarela && Array.isArray(t.pasarela.temporadas) ? t.pasarela.temporadas : [];
    return new Set(l.filter(esTemporada)).size;
  }

  /* Lo que está pendiente, para la pestaña «Pedírselo a Claude» y para el comprobador:
     lo pedido desde el cuadro, las candidatas con la prueba de vida vieja (⑤ «sigue abierta») o sin mirar hace mucho
     (⑤ «volver a mirar»), las fuentes que ya se pueden volver a mirar y las que alguien está mirando ahora.
     Las tiendas cerradas no cuentan. j = lo que devuelve juntar. */
  function pendientes(j, hoy) {
    const g = j.reglas || {}, ped = (t, p) => t.pedidos.some(x => x.pedido === p);
    const cand = j.tiendas.filter(t => t.tipo === 'candidata' && !apartada(t));
    const vida = t => t.sigue_abierta && typeof t.sigue_abierta === 'object' ? t.sigue_abierta.fecha : null;
    return {
      volver_a_mirar: j.tiendas.filter(t => ped(t, 'volver_a_mirar')),
      buscar_por_instagram: j.tiendas.filter(t => ped(t, 'buscar_por_instagram')),
      vida_vieja: g.abierta_meses ? cand.filter(t => vida(t) && pasaronMeses(vida(t), g.abierta_meses, hoy)) : [],
      sin_mirar: g.volver_a_mirar_meses ? cand.filter(t => !ped(t, 'volver_a_mirar') && ultimaMirada(t) && pasaronMeses(ultimaMirada(t), g.volver_a_mirar_meses, hoy)) : [],
      fuentes_viejas: g.volver_a_mirar_meses ? j.fuentes.filter(f => !f.en_marcha && !esLaWebDePG(f) && pasaronMeses(f.fecha, g.volver_a_mirar_meses, hoy)) : [],
      en_marcha: j.fuentes.filter(f => f.en_marcha),
      web: webLeida(j, hoy),
    };
  }
  // Lo que apuntó quien preparó el cuadro (la primera búsqueda) se queda como historial, tal cual en sus archivos;
  // en la pantalla y en el comprobador sale con un nombre neutro. Las personas del cuadro son Candela, Claudia y Zahara.
  // Los nombres con que firmó la preparación están en los datos (ajustes.json, «de_la_preparacion»), no aquí: el programa se publica.
  const NOMBRE_DE_LA_PREPARACION = 'la primera búsqueda';
  /* Quién puede apuntar desde el cuadro: las personas de ajustes.json y, mientras la carpeta sea suya, su dueño (lo guarda
     su Chrome: ver «dueno» en pantalla.js). El dueño solo si firma como la preparación: así, a ellas, lo suyo les sale como «la primera búsqueda».
     Un nombre de la preparación no sale nunca como una de «personas» (lo suyo se escondería como «la primera búsqueda»): solo como dueño.
     «hanApuntado»: las carpetas de datos/cambios/ que tienen algo. Si alguien que no es la preparación ya ha apuntado (una de ellas
     o su Claude), la carpeta ya es suya: el dueño no sale. */
  function quienesApuntan(ajustes, dueno, hanApuntado) {
    const prep = ajustes && Array.isArray(ajustes.de_la_preparacion) ? ajustes.de_la_preparacion : [];
    const personas = ajustes && Array.isArray(ajustes.personas) ? ajustes.personas.filter(p => typeof p === 'string' && !prep.includes(p)) : [];
    const yaEsSuya = Array.isArray(hanApuntado) && hanApuntado.some(p => !prep.includes(p));
    return typeof dueno === 'string' && prep.includes(dueno) && !personas.includes(dueno) && !yaEsSuya ? personas.concat([dueno]) : personas;
  }
  const nombreQueSeVe = (q, deLaPreparacion) => (Array.isArray(deLaPreparacion) && deLaPreparacion.includes(q) ? NOMBRE_DE_LA_PREPARACION : q);
  // Devuelve los datos ya juntados con «quien» y «puesta_por» como se ven (cambia el objeto que recibe: es para enseñarlo)
  function conNombresQueSeVen(j) {
    const de = j && j.ajustes && Array.isArray(j.ajustes.de_la_preparacion) ? j.ajustes.de_la_preparacion : [];
    const anda = x => {
      if (Array.isArray(x)) x.forEach(anda);
      else if (x && typeof x === 'object') for (const k of Object.keys(x)) {
        if ((k === 'quien' || k === 'puesta_por') && typeof x[k] === 'string') x[k] = nombreQueSeVe(x[k], de);
        else if (x[k] && typeof x[k] === 'object') anda(x[k]);
      }
    };
    if (de.length) anda(j);
    return j;
  }
  // La lectura entera de la web de Pedro García se apunta con un «fuente_mirada» de su localizador, de todo el mundo
  // (instrucción 10). Tiene su propio aviso: no sale entre las fuentes que se pueden volver a mirar.
  const esLaWebDePG = f => !!(f && f.tipo === 'localizador' && !f.pais && /pedrogarcia\.com/i.test(f.cuenta || ''));
  // La web de Pedro García: el último día que se leyó entera (al preparar la base, o el «fuente_mirada» de la instrucción 10).
  // Un cambio suelto de una tienda no cuenta. Toca volver a leerla si la campaña ha cambiado después, o si ya ha pasado una temporada (6 meses).
  function webLeida(j, hoy) {
    const dias = j.tiendas.filter(t => t.origen === 'web' && t.leida_el).map(t => t.leida_el)
      .concat((j.fuentes || []).filter(f => esLaWebDePG(f) && !f.en_marcha && f.fecha).map(f => String(f.fecha).slice(0, 10)));
    const ultima = dias.length ? dias.reduce((a, b) => (b > a ? b : a)) : null;
    const campana = ultima && ((j.ajustes && j.ajustes.campana_cambios) || []).filter(c => String(c.fecha).slice(0, 10) > ultima).pop();
    return { ultima, toca: !ultima || !!campana || pasaronMeses(ultima, 6, hoy), campana: campana ? campana.ahora : null };
  }
  // Lo que nunca entra, sea cual sea «Cómo buscamos» ③ (la pantalla, el comprobador y las instrucciones dicen lo mismo)
  const SIEMPRE_FUERA = ['tiendas de una sola marca', 'franquicias', 'outlets', 'segunda mano', 'tiendas cerradas'];

  // ── Los países buscados: los que tienen al menos una «fuente ya mirada» ──
  const paisesBuscados = fuentes => new Set((fuentes || []).filter(f => lleno(f.pais)).map(f => f.pais));
  // ¿Han pasado `meses` desde `desde` (fecha ISO) hasta `hoy` (Date)?
  function pasaronMeses(desde, meses, hoy) {
    const d = new Date(Date.parse(desde));
    if (isNaN(d) || !Number.isInteger(meses)) return false;
    const dia = d.getDate();
    d.setMonth(d.getMonth() + meses);
    if (d.getDate() !== dia) d.setDate(0);   // 31/01 + 1 mes = 28/02, no 03/03
    return d <= hoy;
  }
  // La última vez que se miró una candidata: cuando entró o cuando se volvió a mirar
  function ultimaMirada(t) {
    const fs = [t.alta && t.alta.fecha, t.mirada && t.mirada.fecha].filter(Boolean);
    return fs.length ? fs.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null;
  }

  /* ¿Trae la base lo que hace falta para el cuadro? ('' si está bien; si no, qué archivo falla).
     Lo miran la página al abrir los datos (también «solo para mirar») y «node programa/comprobar.js». */
  function fallaBase(b) {
    if (!b || !Array.isArray(b.tiendas)) return 'El archivo datos/base/tiendas.json no trae la lista de tiendas.';
    if (!Array.isArray(b.agentes)) return 'El archivo datos/base/agentes.json no trae la lista de agentes.';
    if (!b.paises || typeof b.paises !== 'object' || Array.isArray(b.paises)) return 'El archivo datos/base/paises.json no trae la lista de países.';
    const r = b.referencia, g = b.reglas;
    if (!r || !Array.isArray(r.marcas) || typeof r.precio_minimo_al_publico !== 'number') return 'El archivo datos/marcas-de-referencia.json no trae la lista de marcas o el precio mínimo.';
    if (!g || typeof g !== 'object' || Array.isArray(g) || !Array.isArray(g.cuentas)) return 'El archivo datos/como-buscamos.json no trae las reglas de búsqueda.';
    if (!b.ajustes || typeof b.ajustes !== 'object' || !esTemporada(b.ajustes.campana_actual)) return 'El archivo datos/base/ajustes.json no dice bien la campaña que se vende ahora (campana_actual, por ejemplo «V-2027»).';
    return '';
  }

  /* Las ideas para valorar (datos/ideas.json, que puede no estar). Salen las que traen título, qué es, un ejemplo y el texto
     para copiar en su Claude. roto: el archivo no se entiende; incompletas: las que no salen porque les falta algo. */
  function ideas(j) {
    if (j == null) return { lista: [], roto: false, incompletas: 0 };
    if (j && j.no_se_lee === true) return { lista: [], roto: false, noSeLee: true, incompletas: 0 };   // Drive aún no la ha bajado
    const l = j && typeof j === 'object' && Array.isArray(j.ideas) ? j.ideas : null;
    if (!l) return { lista: [], roto: true, incompletas: 0 };
    const s = x => typeof x === 'string' && x.trim() !== '';
    const lista = l.filter(i => i && typeof i === 'object' && s(i.titulo) && s(i.que_es) && s(i.ejemplo) && s(i.texto_para_claude))
      // la lista de debajo, si la trae, con su título («titulo_bloques»; si no lo trae, «La lista:»)
      .map(i => Object.assign({}, i, { bloques: Array.isArray(i.bloques) ? i.bloques.filter(s) : [], titulo_bloques: s(i.titulo_bloques) ? i.titulo_bloques : 'La lista:' }));
    return { lista, roto: false, incompletas: l.length - lista.length };
  }

  const api = { ZONAS, NOMBRE_ZONA, esTemporada, fallaBase, ideas, quienesApuntan, pasaFarfetch, numTemporada, nombreTemporada, ultimaTemporada, textoAnios, estadoCompra,
    km, masCercano, textoMasCercano, textoDistancia, fallaTienda, fechaValida, diaValido, juntar, abrirPaquetes, planDelDiario, DIARIO_TOPE, DIARIO_ESPERA, CAMPOS_QUE_CAMBIAN, QUE_SE_ENTIENDE, FUENTES,
    agenteDe, forma, paisesDe, filtrar, ordenar, sinTildes, claveCiudad, mismaCiudad, TIPOS_DE_FUENTE, CATEGORIAS, CAMPOS_DE_MARCA,
    PASOS, COMO_CONTACTO, PEDIDOS, ENTRAN, QUE_VENDE, NUMEROS_DE_REGLA, CAMPOS_DE_REGLA, CAMPOS_DE_AGENTE, fallaRegla, fallaCampoAgente,
    minutosAndando, leerTemporada, claveNombre, casarFila, paisesBuscados, pasaronMeses, ultimaMirada, diaExacto,
    repetidaDe, repetidaLejos, parecidasA, mejoresPuntosDeVenta, temporadasConCompra, fechaCorta, quitadoParecido, sinBom, claveDireccion, cuentaIg, claveWeb, ciudadParecida, FUENTES_DE_FOTO, fallaFotos, cerrada, descartada, noSaleEnLaWeb, webLeida, nombreQueSeVe, conNombresQueSeVen, NOMBRE_DE_LA_PREPARACION, fueraDeLaWeb, apartada, pendientes, SIEMPRE_FUERA, claveCiudad, nombreCorto, nombreDentro, yaEsPuntoDeVenta };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(this);
