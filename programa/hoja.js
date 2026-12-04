/* Puntos de venta Pedro García en el mundo · leer una hoja de cálculo (el listado de clientes del CRM).
   Sin programas de fuera: un .xlsx es un .zip con archivos XML dentro. Se abre el .zip, se descomprime con lo que
   ya trae Chrome (DecompressionStream) y se lee la primera hoja. También lee .csv (con «;», «,» o tabuladores).
   Devuelve una lista de filas; cada fila, una lista de textos. */
(function (raiz) {
  'use strict';

  class HojaQueNoSeLee extends Error {}

  async function inflar(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  // Los archivos de dentro del .zip: nombre → contenido
  async function abrirZip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf);
    let fin = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 22 - 65535); i--) { if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; } }
    if (fin < 0) throw new HojaQueNoSeLee('no es un .xlsx');
    const n = v.getUint16(fin + 10, true);
    let p = v.getUint32(fin + 16, true);
    const archivos = new Map();
    const dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new HojaQueNoSeLee('el .xlsx está roto');
      const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true);
      const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const nombre = dec.decode(u.subarray(p + 46, p + 46 + ln));
      p += 46 + ln + le + lc;
      if (v.getUint32(local, true) !== 0x04034b50) throw new HojaQueNoSeLee('el .xlsx está roto');
      const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      archivos.set(nombre, { metodo, datos: u.subarray(ini, ini + tam) });
    }
    return {
      async texto(nombre) {
        const a = archivos.get(nombre);
        if (!a) return null;
        if (a.metodo === 0) return dec.decode(a.datos);
        if (a.metodo === 8) return dec.decode(await inflar(a.datos));
        throw new HojaQueNoSeLee('el .xlsx usa una compresión que no se conoce');
      },
    };
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const hijos = (el, nombre) => [...el.getElementsByTagNameNS('*', nombre)];
  // «AB12» → 27 (la columna, empezando en 0)
  function columna(ref) {
    const m = /^([A-Z]+)/.exec(ref || '');
    if (!m) return -1;
    let n = 0;
    for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  // El texto de una celda compartida: sus trozos (<t> y <r><t>), sin la lectura fonética (<rPh>) que añade Excel en japonés
  const textoDe = si => [...si.childNodes].map(n => (n.localName === 't' ? n.textContent
    : n.localName === 'r' ? hijos(n, 't').map(t => t.textContent).join('') : '')).join('');
  /* Lee todas las hojas (pestañas) y se queda con la que tiene más filas: el CRM puede traer una pestaña de portada.
     Devuelve {filas, hoja: nombre de la pestaña}. */
  async function leerXlsx(buf) {
    const z = await abrirZip(buf);
    const libro = await z.texto('xl/workbook.xml');
    if (!libro) throw new HojaQueNoSeLee('no es un .xlsx');
    const hojas = hijos(xml(libro), 'sheet');
    if (!hojas.length) throw new HojaQueNoSeLee('el .xlsx no tiene hojas');
    const rels = await z.texto('xl/_rels/workbook.xml.rels');
    const relaciones = rels ? hijos(xml(rels), 'Relationship') : [];
    const comp = await z.texto('xl/sharedStrings.xml');
    const compartidos = comp ? hijos(xml(comp), 'si').map(textoDe) : [];
    let mejor = null;
    for (let i = 0; i < hojas.length; i++) {
      const h = hojas[i];
      const rid = h.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || h.getAttribute('r:id');
      let ruta = `xl/worksheets/sheet${i + 1}.xml`;
      const r = rid && relaciones.find(x => x.getAttribute('Id') === rid);
      if (r) { const t = r.getAttribute('Target'); ruta = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
      const texto = await z.texto(ruta);
      if (!texto) continue;
      const filas = leerHoja(texto, compartidos).filter(f => f.some(c => c !== ''));
      if (!mejor || filas.length > mejor.filas.length) mejor = { filas, hoja: h.getAttribute('name') || '' };
    }
    if (!mejor) throw new HojaQueNoSeLee('no se encuentra ninguna hoja');
    return mejor;
  }
  function leerHoja(hoja, compartidos) {
    const filas = [];
    for (const row of hijos(xml(hoja), 'row')) {
      const fila = [];
      let pos = 0;
      for (const c of hijos(row, 'c')) {
        const col = columna(c.getAttribute('r'));
        if (col >= 0) pos = col;
        const tipo = c.getAttribute('t');
        const v = hijos(c, 'v')[0];
        let valor = '';
        if (tipo === 's') valor = v ? compartidos[+v.textContent] || '' : '';
        else if (tipo === 'inlineStr') { const is = hijos(c, 'is')[0]; valor = is ? textoDe(is) : ''; }
        else valor = v ? v.textContent : '';
        fila[pos] = valor.trim();
        pos++;
      }
      filas.push(Array.from(fila, x => x || ''));
    }
    return filas;
  }
  /* El .csv de Excel en español no siempre va en UTF-8: el de Windows va en Windows-1252 y el del Excel viejo de Mac,
     en MacRoman. Si no es UTF-8 válido, se lee de las dos maneras y se queda la que da más letras españolas
     (á, é, ñ…); si empatan, la de Windows. */
  const ESPANOLAS = /[áéíóúüñçàèìòùÁÉÍÓÚÜÑÇÀÈÌÒÙ¿¡]/g;
  function textoCsv(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { /* no es UTF-8 */ }
    const win = new TextDecoder('windows-1252').decode(buf);
    let mac = '';
    try { mac = new TextDecoder('macintosh').decode(buf); } catch (e) { return win; }
    const n = t => (t.match(ESPANOLAS) || []).length;
    return n(mac) > n(win) ? mac : win;
  }
  function leerCsv(texto) {
    texto = texto.replace(/^﻿/, '');
    // Excel a veces pone en la primera línea «sep=;»: dice el separador y no es una fila
    const dice = /^sep=(.)[ \t]*\r?\n/i.exec(texto);
    if (dice) texto = texto.slice(dice[0].length);
    const primera = texto.split(/\r?\n/)[0] || '';
    const cuenta = ch => primera.split(ch).length;
    const sep = dice ? dice[1] : [';', '\t', ','].reduce((a, b) => (cuenta(b) > cuenta(a) ? b : a));
    const filas = [];
    let fila = [], campo = '', comillas = false;
    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      if (comillas) {
        if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (ch === '"') comillas = false; else campo += ch;
      } else if (ch === '"' && campo.trim() === '') { comillas = true; campo = ''; }
      else if (ch === sep) { fila.push(campo.trim()); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texto[i + 1] === '\n') i++;
        fila.push(campo.trim()); filas.push(fila); fila = []; campo = '';
      } else campo += ch;
    }
    if (campo !== '' || fila.length) { fila.push(campo.trim()); filas.push(fila); }
    return filas;
  }
  // Lee el archivo elegido: .xlsx o .csv. Las filas vacías no cuentan. Devuelve {filas, hoja}.
  async function leer(archivo) {
    const nombre = (archivo.name || '').toLowerCase();
    let r;
    if (nombre.endsWith('.xlsx')) r = await leerXlsx(await archivo.arrayBuffer());
    else if (nombre.endsWith('.csv') || nombre.endsWith('.txt')) r = { filas: leerCsv(textoCsv(await archivo.arrayBuffer())), hoja: '' };
    else throw new HojaQueNoSeLee('El cuadro lee archivos .xlsx o .csv. Si el CRM lo manda en .xls, ábrelo en Excel y guárdalo como .xlsx.');
    return { filas: r.filas.filter(f => f.some(c => c !== '')), hoja: r.hoja };
  }

  raiz.Hoja = { leer, leerCsv, textoCsv, HojaQueNoSeLee };
})(this);
