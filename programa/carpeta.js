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
    throw new CarpetaEquivocada('Esta carpeta no es la del cuadro. Elige la carpeta «Puntos de venta Pedro García».');
  }
  async function texto(dir, nombre) {
    const f = await dir.getFileHandle(nombre);
    return (await f.getFile()).text();
  }

  /* Lee los archivos de cambios de 16 en 16: en Google Drive, uno detrás de otro tarda mucho (606 archivos: 16 s uno a uno,
     1,6 s de 16 en 16). Devuelve, en el mismo orden, { persona, archivo, texto } o, si no se ha podido leer, { persona, archivo, error }. */
  const A_LA_VEZ = 16;
  async function leerALaVez(lista) {
    const leidos = new Array(lista.length);
    let siguiente = 0;
    await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, lista.length) }, async () => {
      while (siguiente < lista.length) {
        const i = siguiente++, { persona, archivo, f } = lista[i];
        try { leidos[i] = { persona, archivo, texto: await (await f.getFile()).text() }; } catch (e) { leidos[i] = { persona, archivo, error: NO_SE_LEE }; }
      }
    }));
    return leidos;
  }
  const NO_SE_LEE = 'puede que Drive aún lo esté bajando o que otro programa lo tenga abierto';

  /* Lee la base y los cambios de cada persona.
     Devuelve {base: {tiendas, agentes, paises, ajustes, referencia}, cambios: [{persona, archivo, texto} o {persona, archivo, error}],
     avisos: [{que, texto}], nombre}.
     Si falta, está roto o no se puede leer un archivo de la base, lanza un error que dice cuál: sin la base no hay cuadro.
     Un archivo de cambios que no se puede leer no para el cuadro: va con su error y sale en los avisos. */
  async function leer(carpeta) {
    const datos = await carpetaDatos(carpeta);
    const base = await hijo(datos, 'base');
    const leido = {};
    for (const nombre of BASE) {
      let t;
      try { t = await texto(base, nombre); } catch (e) {
        if (e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) throw new Error(`Falta el archivo datos/base/${nombre}.`);
        throw new Error(`No se ha podido leer el archivo datos/base/${nombre} (${NO_SE_LEE}). Espera un poco y pulsa «Abrir los datos» otra vez.`);
      }
      try { leido[nombre] = JSON.parse(t); } catch (e) { throw new Error(`El archivo datos/base/${nombre} está roto: no se puede leer.`); }
    }
    // Lo que tiene que traer cada archivo lo mira la página después, con Logica.fallaBase (lo mismo que el comprobador)

    // Las marcas de referencia y el precio mínimo (datos/marcas-de-referencia.json),
    // y cómo busca Claude (datos/como-buscamos.json)
    async function deDatos(nombre) {
      try { return JSON.parse(await texto(datos, nombre)); } catch (e) {
        if (e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) throw new Error(`Falta el archivo datos/${nombre}.`);
        if (e instanceof SyntaxError) throw new Error(`El archivo datos/${nombre} está roto: no se puede leer.`);
        throw new Error(`No se ha podido leer el archivo datos/${nombre} (${NO_SE_LEE}). Espera un poco y pulsa «Abrir los datos» otra vez.`);
      }
    }
    const REF = 'marcas-de-referencia.json', REGLAS = 'como-buscamos.json';
    const referencia = await deDatos(REF);
    const reglas = await deDatos(REGLAS);
    // Las ideas (datos/ideas.json): si no está, no hay ideas; si no se entiende o Drive aún no la ha bajado, lo dice «💡 Ideas»
    // (cada cosa con su aviso) y lo demás se abre igual
    let ideas = null;
    try { ideas = JSON.parse(await texto(datos, 'ideas.json')); } catch (e) {
      ideas = e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError') ? null : e instanceof SyntaxError ? { roto: true } : { no_se_lee: true };
    }

    // Los cambios: datos/cambios/<persona>/<archivo>.json. Lo que esté en otro sitio no se lee, y se avisa.
    const cambios = [], avisos = [];
    const ignorado = (donde) => avisos.push({ que: 'fuera_de_sitio', texto: `${donde} no está en la carpeta de una persona (datos/cambios/<persona>/): no se lee.` });
    const dirCambios = await hijo(datos, 'cambios');
    const porLeer = [];
    if (dirCambios) {
      for await (const [persona, d] of dirCambios.entries()) {
        if (persona.startsWith('.')) continue;   // archivos ocultos del sistema
        if (d.kind !== 'directory') { if (persona.toLowerCase().endsWith('.json')) ignorado(`El archivo datos/cambios/${persona}`); continue; }
        for await (const [archivo, f] of d.entries()) {
          if (archivo.startsWith('.')) continue;
          if (f.kind !== 'file') { ignorado(`La carpeta datos/cambios/${persona}/${archivo}`); continue; }
          if (!archivo.toLowerCase().endsWith('.json')) continue;
          porLeer.push({ persona, archivo, f });
        }
      }
    }
    cambios.push(...await leerALaVez(porLeer));
    return {
      nombre: carpeta.name,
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
    return (await leerALaVez(nuevos)).filter(c => !c.error);   // el que no se lee (aún bajando) se lee la próxima vez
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

  raiz.Carpeta = { puede, recordada, recordar, olvidar, permiso, elegir, leer, escribir, cambiosNuevos, foto, nombreQueVale, CarpetaEquivocada, NO_SE_LEE };
})(this);
