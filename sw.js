/* Puntos de venta Pedro García en el mundo · el cuadro como aplicación de Chrome.
   Guarda en el ordenador una copia del PROGRAMA (la página, el código, las letras y los iconos) para que el cuadro
   se abra sin internet. Solo el fondo del mapa necesita internet.
   Los DATOS no pasan nunca por aquí: el cuadro los lee de la carpeta de Google Drive, con el permiso de Chrome.
   Solo se guardan los archivos de esta lista; cualquier otra cosa (los datos, las fotos, el mapa) ni se toca ni se guarda.
   Cada vez que hay internet, el programa se pide nuevo a la web. La copia se hace entera, de una vez, al instalar
   cada versión: en la web, COPIA lleva la huella del programa y la página pide cada archivo con «?v=<huella>»
   (lo pone pruebas/preparar-la-publicacion.py), así nunca se mezcla un archivo de una versión con otro de otra. */
'use strict';
const PREFIJO = 'puntos-de-venta-pedro-garcia-programa-';
const COPIA = 'puntos-de-venta-pedro-garcia-programa-7932d213dd6e';
const VERSION = COPIA.slice(PREFIJO.length);
const PROGRAMA = [
  'cuadro.html',
  'manifest.webmanifest',
  'programa/cuadro.css',
  'programa/logica.js',
  'programa/dibujos.js',
  'programa/carpeta.js',
  'programa/hoja.js',
  'programa/pantalla.js',
  'programa/leaflet/leaflet.css',
  'programa/leaflet/leaflet.js',
  'programa/leaflet/images/layers.png',
  'programa/leaflet/images/layers-2x.png',
  'programa/leaflet/images/marker-icon.png',
  'programa/leaflet/images/marker-icon-2x.png',
  'programa/leaflet/images/marker-shadow.png',
  'programa/letras/assistant-latin.woff2',
  'programa/letras/assistant-latin-ext.woff2',
  'programa/letras/bodoni-latin.woff2',
  'programa/letras/bodoni-latin-ext.woff2',
  'programa/letras/bodoni-cursiva-latin.woff2',
  'programa/letras/bodoni-cursiva-latin-ext.woff2',
  'programa/iconos/icono.svg',
  'programa/iconos/icono-192.png',
  'programa/iconos/icono-512.png'
];

const dirDe = p => new URL(p, self.registration.scope).href;
const DEL_PROGRAMA = new Set(PROGRAMA.map(dirDe));
// La dirección sin «?…» ni «#…»: cuadro.html?algo es el mismo archivo
const limpia = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(COPIA).then(c => c.addAll(PROGRAMA.map(p => new Request(dirDe(p), { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIJO) && k !== COPIA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function delPrograma(pedido, dir) {
  const navega = pedido.mode === 'navigate';
  const nueva = fetch(navega ? dir : pedido, { cache: 'no-cache' }).then(r => {
    // Si la web manda a otra dirección (un dominio nuevo), a la página se le dice que vaya allí
    if (navega && r.redirected) return Response.redirect(r.url, 302);
    return r;
  });
  // Un archivo pedido para otra versión («?v=» distinta de la de esta copia) no se saca de la copia: sería mezclar
  const v = new URL(pedido.url).searchParams.get('v');
  if (v && v !== VERSION) return nueva;
  const guardada = await (await caches.open(COPIA)).match(dir);
  if (!guardada) return nueva;
  // Primero la web, para tener siempre lo último; sin internet (o si la web falla), la copia de esta misma versión
  return nueva.then(r => (r && r.ok ? r : guardada), () => guardada);
}

self.addEventListener('fetch', e => {
  const p = e.request;
  if (p.method !== 'GET') return;
  let dir = limpia(p.url);
  if (dir === dirDe('./') || dir === dirDe('index.html')) dir = dirDe('cuadro.html');   // la dirección corta abre el cuadro
  if (!DEL_PROGRAMA.has(dir)) return;   // ni datos, ni fotos, ni el mapa: eso no se toca
  e.respondWith(delPrograma(p, dir));
});
