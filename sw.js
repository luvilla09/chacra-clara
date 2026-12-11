// =====================================================================
// Chacra Clara - service worker (sw.js)
// ---------------------------------------------------------------------
// Guarda la página en el celular en la primera visita, para que las
// siguientes abran aunque no haya señal (modo avión incluido).
// Solo se usa cuando la página se publica por https; app.js no lo
// registra si se abre el archivo desde el disco.
//
// Al publicar una versión nueva, cambie el número de CACHE (por ejemplo
// "chacra-clara-v2"): así los celulares borran la copia vieja.
// =====================================================================

var CACHE = "chacra-clara-v4";

// Lo que se guarda. Con publicar.js todo va dentro de index.html: basta
// con la página. "./" es la carpeta donde está la página: el servidor
// responde con index.html. Se descarga UNA sola vez.
var PAGINA = "./";

// Instalación: descargar y guardar la página.
self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.add(PAGINA); })
      .then(function () { return self.skipWaiting(); }) // empezar a funcionar ya
  );
});

// Activación: borrar las copias de versiones anteriores.
self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches.keys().then(function (nombres) {
      return Promise.all(nombres.map(function (nombre) {
        if (nombre !== CACHE) return caches.delete(nombre);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Cada vez que se abre la página (con o sin "index.html", con o sin
// "?ref=..."): primero la copia guardada, que abre al instante con o sin
// señal. Si hay señal, se trae la versión nueva por detrás y se guarda
// para la próxima vez. Nada más pasa por aquí (por ejemplo, el enlace de
// WhatsApp sale a internet como siempre).
self.addEventListener("fetch", function (evento) {
  var pedido = evento.request;
  if (pedido.mode !== "navigate" || pedido.method !== "GET") return;
  // Solo la página misma: la carpeta o index.html (con o sin "?ref=...").
  // Si alguien abre directo otro archivo (la imagen para compartir, el
  // manifiesto), va a internet como siempre. Antes se guardaba ESE archivo
  // como si fuera la página, y la portada pasaba a mostrar la imagen.
  var carpeta = new URL(self.registration.scope).pathname;
  var ruta = new URL(pedido.url).pathname;
  if (ruta !== carpeta && ruta !== carpeta + "index.html") return;

  evento.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(PAGINA).then(function (guardada) {
        var deRed = fetch(pedido).then(function (respuesta) {
          // Se guarda solo si de verdad llegó una página (HTML).
          var tipo = (respuesta && respuesta.headers.get("content-type")) || "";
          if (respuesta && respuesta.ok && tipo.indexOf("text/html") !== -1) {
            cache.put(PAGINA, respuesta.clone());
          }
          return respuesta;
        });
        if (!guardada) return deRed;          // aún sin copia: ir a la red
        deRed.catch(function () {});           // sin señal: no pasa nada
        return guardada;
      });
    })
  );
});
