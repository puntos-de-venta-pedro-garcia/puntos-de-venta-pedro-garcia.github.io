/* Puntos de venta Pedro García en el mundo · la carpeta de los datos.
   Chrome deja a la página leer y escribir en una carpeta del ordenador (File System Access) cuando la persona
   la elige y pulsa «Permitir». La carpeta elegida se recuerda (IndexedDB) para no tener que buscarla otra vez:
   al volver a abrir el cuadro, basta con pulsar «Abrir los datos» y, si Chrome lo pregunta, «Permitir». */
(function (raiz) {
  'use strict';
  const BD = 'puntos-de-venta-pedro-garcia';
  const ALMACEN = 'carpeta';
  const CLAVE = 'datos';
  const BASE = ['tiendas.json', 'agentes.json', 'paises.json', 'ajustes.json'];
  const NOMBRE_CARPETA = 'Puntos de venta Pedro García';

  const puede = () => typeof raiz.showDirectoryPicker === 'function';

  function abrirBD() {
    return new Promise((ok, mal) => {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  }
  // La carpeta que se eligió la otra vez, o null
  async function recordada() {
    try {
      const bd = await abrirBD();
      return await new Promise((ok, mal) => {
        const r = bd.transaction(ALMACEN).objectStore(ALMACEN).get(CLAVE);
        r.onsuccess = () => ok(r.result || null);
        r.onerror = () => mal(r.error);
      });
    } catch (e) { return null; }
  }
  // Guardarla para la próxima vez. Si Chrome no deja guardarla, el cuadro funciona igual (se elige cada vez).
  async function recordar(carpeta) {
    try {
      const bd = await abrirBD();
      await new Promise((ok, mal) => {
        const t = bd.transaction(ALMACEN, 'readwrite');
        t.objectStore(ALMACEN).put(carpeta, CLAVE);
        t.oncomplete = ok;
        t.onerror = () => mal(t.error);
      });
      return true;
    } catch (e) { return false; }
  }
  async function olvidar() {
    try {
      const bd = await abrirBD();
      await new Promise(ok => { const t = bd.transaction(ALMACEN, 'readwrite'); t.objectStore(ALMACEN).delete(CLAVE); t.oncomplete = ok; t.onerror = ok; });
    } catch (e) { /* no había nada que olvidar */ }
    await olvidarCopia();
  }

  // 'granted' si ya se puede usar; si pedir = true, Chrome pregunta (hace falta haber pulsado un botón)
  async function permiso(carpeta, pedir) {
    const o = { mode: 'readwrite' };
    let p = await carpeta.queryPermission(o);
    if (p !== 'granted' && pedir) p = await carpeta.requestPermission(o);
    return p;
  }
  async function elegir() {
    return raiz.showDirectoryPicker({ id: 'puntos-de-venta-pedro-garcia', mode: 'readwrite' });
  }

  class CarpetaEquivocada extends Error {}

  async function hijo(dir, nombre) {
    try { return await dir.getDirectoryHandle(nombre); } catch (e) { return null; }
  }
  // Acepta la carpeta «Puntos de venta Pedro García» o su carpeta «datos»
  async function carpetaDatos(carpeta) {
    const datos = await hijo(carpeta, 'datos');
    if (datos && await hijo(datos, 'base')) return datos;
    if (await hijo(carpeta, 'base')) return carpeta;
    // Se ha elegido la de fuera (por ejemplo «Mi unidad» entera, o la carpeta con números que sale al abrir el .zip): se dice el clic exacto
    const nombre = carpeta.name || '';
    if (await hijo(carpeta, NOMBRE_CARPETA)) throw new CarpetaEquivocada(`Has elegido «${nombre}», y la carpeta del cuadro está dentro. Pulsa otra vez «Abrir los datos», entra en «${nombre}» (doble clic) y elige «${NOMBRE_CARPETA}».`);
    if (/^(mi unidad|my drive)$/i.test(nombre)) throw new CarpetaEquivocada(`Has elegido «${nombre}» entera, y ahí no está la carpeta del cuadro. Pulsa otra vez «Abrir los datos» y elige «${NOMBRE_CARPETA}», dentro de «Mi unidad».`);
    throw new CarpetaEquivocada(`Esta carpeta («${nombre}») no es la del cuadro. Pulsa otra vez «Abrir los datos» y elige Google Drive → Mi unidad → «${NOMBRE_CARPETA}».`);
  }
  /* Lee un archivo. Si en «antes» (lo leído la otra vez: {m, s, t}) está con la misma hora y el mismo tamaño, no se vuelve
     a leer: se usa aquel texto (en Drive, mirar la hora de un archivo es un momento; leerlo entero, no).
     Devuelve {m, s, t, nuevo} (nuevo: si de verdad se ha leído). Si no se puede, lanza el error de Chrome. */
  async function leerSiCambio(fh, antes) {
    const f = await fh.getFile();
    if (antes && typeof antes.t === 'string' && antes.m === f.lastModified && antes.s === f.size) return { m: antes.m, s: antes.s, t: antes.t, nuevo: false };
    return { m: f.lastModified, s: f.size, t: await f.text(), nuevo: true };
  }

  /* Lee los archivos de cambios de 16 en 16: en Google Drive, uno detrás de otro tarda mucho (606 archivos: 16 s uno a uno,
     1,6 s de 16 en 16). Devuelve, en el mismo orden, { persona, archivo, texto, m } o, si no se ha podido leer,
     { persona, archivo, error }. Con «antes», los que no han cambiado no se leen otra vez; en «archivos» quedan todos. */
  const A_LA_VEZ = 16;
  async function leerALaVez(lista, antes, archivos) {
    const leidos = new Array(lista.length);
    let siguiente = 0, nuevos = 0;
    await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, lista.length) }, async () => {
      while (siguiente < lista.length) {
        const i = siguiente++, { persona, archivo, f } = lista[i], k = CAMBIOS + persona + '/' + archivo;
        try {
          const r = await leerSiCambio(f, antes && antes.get(k));
          if (r.nuevo) nuevos++;
          if (archivos) archivos.set(k, { m: r.m, s: r.s, t: r.t });
          leidos[i] = { persona, archivo, texto: r.t, m: r.m };
        } catch (e) { leidos[i] = { persona, archivo, error: NO_SE_LEE }; }
      }
    }));
    return { leidos, nuevos };
  }
  const NO_SE_LEE = 'puede que Drive aún lo esté bajando o que otro programa lo tenga abierto';
  const CAMBIOS = 'cambios/';
  const REF = 'marcas-de-referencia.json', REGLAS = 'como-buscamos.json', IDEAS = 'ideas.json';
  const DE_DATOS = [REF, REGLAS];

  /* Junta lo leído (los textos de cada archivo) en lo que usa la página: lo mismo si viene de la carpeta que de la copia
     guardada en este ordenador. Si un archivo de la base falta o está roto, lanza el error que dice cuál. */
  function armar(nombre, textos, cambios, avisos) {
    const leido = {};
    for (const n of BASE) {
      const x = textos.get('base/' + n);
      if (!x) throw new Error(`Falta el archivo datos/base/${n}.`);
      try { leido[n] = JSON.parse(x.t); } catch (e) { throw new Error(`El archivo datos/base/${n} está roto: no se puede leer.`); }
    }
    // Lo que tiene que traer cada archivo lo mira la página después, con Logica.fallaBase (lo mismo que el comprobador)
    // Las marcas de referencia y el precio mínimo (datos/marcas-de-referencia.json), y cómo busca Claude (datos/como-buscamos.json)
    const deDatos = n => {
      const x = textos.get(n);
      if (!x) throw new Error(`Falta el archivo datos/${n}.`);
      try { return JSON.parse(x.t); } catch (e) { throw new Error(`El archivo datos/${n} está roto: no se puede leer.`); }
    };
    const referencia = deDatos(REF), reglas = deDatos(REGLAS);
    // Las ideas (datos/ideas.json): si no está, no hay ideas; si no se entiende o Drive aún no la ha bajado, lo dice «💡 Ideas»
    // (cada cosa con su aviso) y lo demás se abre igual
    const xi = textos.get(IDEAS);
    let ideas = null;
    if (xi && xi.no_se_lee) ideas = { no_se_lee: true };
    else if (xi) try { ideas = JSON.parse(xi.t); } catch (e) { ideas = { roto: true }; }
    return {
      nombre,
      base: {
        tiendas: (leido['tiendas.json'] || {}).tiendas,
        agentes: (leido['agentes.json'] || {}).agentes,
        paises: (leido['paises.json'] || {}).paises,
        ajustes: leido['ajustes.json'] || {},
        referencia,
        reglas,
        ideas,
      },
      cambios,
      avisos,
    };
  }

  /* Lee la base y los cambios de cada persona. «antes»: lo leído la otra vez (de la copia de este ordenador, o null):
     lo que no ha cambiado no se vuelve a leer. Todo se lee a la vez (la base, y los cambios de 16 en 16).
     Devuelve {base: {tiendas, agentes, paises, ajustes, referencia, reglas, ideas}, cambios: [{persona, archivo, texto, m} o {persona, archivo, error}],
     avisos: [{que, texto}], nombre, archivos (los textos de todo, para la copia), nuevos (cuántos archivos se han leído de verdad),
     igual (true si no ha cambiado nada desde «antes»)}.
     Si falta, está roto o no se puede leer un archivo de la base, lanza un error que dice cuál: sin la base no hay cuadro.
     Un archivo de cambios que no se puede leer no para el cuadro: va con su error y sale en los avisos. */
  async function leer(carpeta, antes) {
    const datos = await carpetaDatos(carpeta);
    const base = await hijo(datos, 'base');
    const archivos = new Map();
    let nuevos = 0;
    // La base y lo de datos/, a la vez
    const uno = async (dir, nombre, clave, siFalta) => {
      let fh;
      try { fh = await dir.getFileHandle(nombre); } catch (e) {
        if (e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) { if (siFalta) return siFalta(); throw new Error(`Falta el archivo datos/${clave}.`); }
        throw new Error(`No se ha podido leer el archivo datos/${clave} (${NO_SE_LEE}). Espera un poco y pulsa «Abrir los datos» otra vez.`);
      }
      let r;
      try { r = await leerSiCambio(fh, antes && antes.get(clave)); } catch (e) {
        if (siFalta) { archivos.set(clave, { no_se_lee: true }); return; }
        throw new Error(`No se ha podido leer el archivo datos/${clave} (${NO_SE_LEE}). Espera un poco y pulsa «Abrir los datos» otra vez.`);
      }
      if (r.nuevo) nuevos++;
      archivos.set(clave, { m: r.m, s: r.s, t: r.t });
    };
    // Las claves se ponen en orden antes de leer (el mapa sale siempre igual, lea lo que lea antes)
    const fijos = BASE.map(n => 'base/' + n).concat(DE_DATOS);
    fijos.forEach(k => archivos.set(k, null));
    await Promise.all(BASE.map(n => uno(base, n, 'base/' + n))
      .concat(DE_DATOS.map(n => uno(datos, n, n)))
      .concat([uno(datos, IDEAS, IDEAS, () => null)]));

    // Los cambios: datos/cambios/<persona>/<archivo>.json. Lo que esté en otro sitio no se lee, y se avisa.
    // Las carpetas de las personas se miran a la vez; los archivos salen en el orden de las carpetas.
    const avisos = [];
    const ignorado = (donde) => avisos.push({ que: 'fuera_de_sitio', texto: `${donde} no está en la carpeta de una persona (datos/cambios/<persona>/): no se lee.` });
    const dirCambios = await hijo(datos, 'cambios');
    const porPersona = [];
    if (dirCambios) {
      for await (const [persona, d] of dirCambios.entries()) {
        if (persona.startsWith('.')) continue;   // archivos ocultos del sistema
        if (d.kind !== 'directory') { if (persona.toLowerCase().endsWith('.json')) ignorado(`El archivo datos/cambios/${persona}`); continue; }
        porPersona.push((async () => {
          const l = [], fuera = [];
          for await (const [archivo, f] of d.entries()) {
            if (archivo.startsWith('.')) continue;
            if (f.kind !== 'file') { fuera.push(`La carpeta datos/cambios/${persona}/${archivo}`); continue; }
            if (!archivo.toLowerCase().endsWith('.json')) continue;
            l.push({ persona, archivo, f });
          }
          return { l, fuera };
        })());
      }
    }
    const porLeer = [];
    for (const { l, fuera } of await Promise.all(porPersona)) { porLeer.push(...l); fuera.forEach(ignorado); }
    const r = await leerALaVez(porLeer, antes, archivos);
    nuevos += r.nuevos;
    for (const k of fijos) if (archivos.get(k) === null) archivos.delete(k);
    // ¿Igual que la otra vez? Ningún archivo leído de nuevo, y los mismos archivos (ni uno más ni uno menos)
    const igual = !!antes && nuevos === 0 && !r.leidos.some(c => c.error) && antes.size === archivos.size && [...archivos.keys()].every(k => antes.has(k));
    return Object.assign(armar(carpeta.name, archivos, r.leidos, avisos), { archivos, nuevos, igual });
  }

  /* ── La copia de este ordenador ──
     Lo último que se leyó de la carpeta se guarda en el propio Chrome (IndexedDB, en una base aparte), para que el cuadro
     se abra al momento con ello mientras mira en Drive si hay algo nuevo. Solo se usa con la misma carpeta. Si Chrome no
     deja guardarla, el cuadro funciona igual (lee de Drive cada vez). */
  const BD_COPIA = 'puntos-de-venta-pedro-garcia-copia', ALMACEN_COPIA = 'copia';
  function abrirCopia() {
    return new Promise((ok, mal) => {
      const r = indexedDB.open(BD_COPIA, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN_COPIA);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
      r.onblocked = () => mal(new Error('bloqueada'));
    });
  }
  // {carpeta, archivos, avisos, leida_el} de la carpeta «carpeta», o null (si no hay, es de otra carpeta, o no se entiende)
  async function copia(carpeta) {
    try {
      const bd = await abrirCopia();
      const c = await new Promise((ok, mal) => {
        const r = bd.transaction(ALMACEN_COPIA).objectStore(ALMACEN_COPIA).get(CLAVE);
        r.onsuccess = () => ok(r.result || null);
        r.onerror = () => mal(r.error);
      });
      bd.close();
      if (!c || !(c.archivos instanceof Map) || !c.carpeta || !carpeta || !await c.carpeta.isSameEntry(carpeta)) return null;
      return c;
    } catch (e) { return null; }
  }
  // Lo que usa la página, desde la copia (como leer); null si la copia no sirve
  function desdeCopia(c) {
    try {
      const cambios = [];
      for (const [k, x] of c.archivos) {
        if (!k.startsWith(CAMBIOS)) continue;
        const resto = k.slice(CAMBIOS.length), i = resto.indexOf('/');
        cambios.push({ persona: resto.slice(0, i), archivo: resto.slice(i + 1), texto: x.t, m: x.m });
      }
      return Object.assign(armar(c.carpeta.name, c.archivos, cambios, Array.isArray(c.avisos) ? c.avisos : []), { archivos: c.archivos });
    } catch (e) { return null; }
  }
  // Guarda lo leído de la carpeta (lo que no se ha podido leer no se guarda: la próxima vez se lee). Devuelve si se ha podido.
  async function guardarCopia(carpeta, l) {
    try {
      const archivos = new Map([...l.archivos].filter(([, x]) => x && typeof x.t === 'string'));
      const bd = await abrirCopia();
      await new Promise((ok, mal) => {
        const t = bd.transaction(ALMACEN_COPIA, 'readwrite');
        t.objectStore(ALMACEN_COPIA).put({ carpeta, archivos, avisos: l.avisos, leida_el: new Date().toISOString() }, CLAVE);
        t.oncomplete = ok;
        t.onerror = () => mal(t.error);
        t.onabort = () => mal(t.error);
      });
      bd.close();
      return true;
    } catch (e) { return false; }
  }
  async function olvidarCopia() {
    try {
      const bd = await abrirCopia();
      await new Promise(ok => { const t = bd.transaction(ALMACEN_COPIA, 'readwrite'); t.objectStore(ALMACEN_COPIA).delete(CLAVE); t.oncomplete = ok; t.onerror = ok; });
      bd.close();
    } catch (e) { /* no había copia */ }
  }

  /* Escribe un cambio nuevo: datos/cambios/<persona>/<archivo>. Cada persona escribe solo en su carpeta, y cada
     cambio es un archivo nuevo: nunca se pisa uno que ya está (así dos personas a la vez no chocan en Drive). */
  // Un nombre de carpeta que vale en Windows y en Mac: sin \ / : * ? " < > |, sin empezar por punto ni acabar en punto o espacio
  const nombreQueVale = n => typeof n === 'string' && /^[^\\/:*?"<>|.\s](?:[^\\/:*?"<>|]*[^\\/:*?"<>|.\s])?$/.test(n);
  async function escribir(carpeta, persona, archivo, contenido) {
    if (!nombreQueVale(persona) || !/^[^\\/:*?"<>|]+\.json$/.test(archivo)) throw new Error('El nombre de la persona o del archivo no vale.');
    const datos = await carpetaDatos(carpeta);
    const dir = await (await datos.getDirectoryHandle('cambios', { create: true })).getDirectoryHandle(persona, { create: true });
    let ya = true;
    try { await dir.getFileHandle(archivo); } catch (e) { if (e && e.name === 'NotFoundError') ya = false; else throw e; }
    if (ya) throw new Error('Ya hay un cambio con ese nombre. Vuelve a probar.');
    // Chrome crea el archivo vacío antes de escribir: si escribir falla, se quita, para que no quede un cambio vacío («roto»)
    const quitar = async () => { try { await dir.removeEntry(archivo); } catch (e) { /* no estaba */ } };
    let w;
    try { w = await (await dir.getFileHandle(archivo, { create: true })).createWritable(); } catch (e) { await quitar(); throw e; }
    try { await w.write(contenido); await w.close(); } catch (e) {
      try { await w.abort(); } catch (e2) { /* ya cerrado */ }
      await quitar();
      throw e;
    }
  }

  /* Los cambios que han llegado después de abrir (Drive los ha bajado mientras tanto): los que no están en «conocidos»
     («persona/archivo»). Se mira justo antes de escribir, para probar el cambio con todo lo que hay ahora. */
  async function cambiosNuevos(carpeta, conocidos) {
    const nuevos = [];
    const datos = await carpetaDatos(carpeta);
    const dirCambios = await hijo(datos, 'cambios');
    if (!dirCambios) return nuevos;
    for await (const [persona, d] of dirCambios.entries()) {
      if (persona.startsWith('.') || d.kind !== 'directory') continue;
      for await (const [archivo, f] of d.entries()) {
        if (archivo.startsWith('.') || f.kind !== 'file' || !archivo.toLowerCase().endsWith('.json') || conocidos.has(persona + '/' + archivo)) continue;
        nuevos.push({ persona, archivo, f });
      }
    }
    return (await leerALaVez(nuevos)).leidos.filter(c => !c.error);   // el que no se lee (aún bajando) se lee la próxima vez
  }

  /* El diario de una persona (Logica.planDelDiario dice qué hacer): escribe el diario nuevo, lo vuelve a leer y, si no
     dice exactamente lo mismo, lo quita (nada se ha borrado todavía). Los archivos de «borrar» ya van, iguales, dentro
     de un diario que lleva un día en Drive. Solo en la carpeta de la persona que apunta. Devuelve lo que se ha hecho. */
  async function hacerDiario(carpeta, persona, plan) {
    const hecho = { escrito: null, borrados: 0 };
    if (!nombreQueVale(persona) || !plan) return hecho;
    const datos = await carpetaDatos(carpeta);
    const dir = await (await datos.getDirectoryHandle('cambios')).getDirectoryHandle(persona);
    for (const a of plan.borrar || []) {
      if (!/^[^\\/:*?"<>|]+\.json$/.test(a)) continue;
      try { await dir.removeEntry(a); hecho.borrados++; } catch (e) { /* ya no estaba, o Drive lo tiene abierto: la próxima vez */ }
    }
    if (plan.escribir) {
      const { archivo, texto: t } = plan.escribir;
      await escribir(carpeta, persona, archivo, t);
      let igual = false;
      try { igual = (await (await dir.getFileHandle(archivo)).getFile().then(f => f.text())) === t; } catch (e) { /* se mira abajo */ }
      if (!igual) { try { await dir.removeEntry(archivo); } catch (e) { /* no estaba */ } throw new Error('El diario no se ha escrito bien: se ha quitado.'); }
      hecho.escrito = archivo;
    }
    return hecho;
  }

  /* Una foto de una tienda: datos/fotos/<id de la tienda>/<archivo>. Devuelve el archivo (File), o null si no está
     (Drive aún no la ha bajado, o se borró). Solo se piden al abrir la ficha. */
  async function foto(carpeta, tiendaId, archivo) {
    const vale = n => typeof n === 'string' && /^[^\\/:*?"<>|.][^\\/:*?"<>|]*$/.test(n);
    if (!vale(tiendaId) || !vale(archivo)) return null;
    try {
      const datos = await carpetaDatos(carpeta);
      const d = await (await datos.getDirectoryHandle('fotos')).getDirectoryHandle(tiendaId);
      return await (await d.getFileHandle(archivo)).getFile();
    } catch (e) { return null; }
  }

  raiz.Carpeta = { puede, recordada, recordar, olvidar, permiso, elegir, leer, escribir, cambiosNuevos, foto, nombreQueVale, CarpetaEquivocada, NO_SE_LEE,
    copia, desdeCopia, guardarCopia, olvidarCopia, hacerDiario };
})(this);
