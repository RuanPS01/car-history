/*
 * Recebe o que o Android compartilha com o app instalado (manifest,
 * share_target). O sistema manda um POST com os arquivos; como não há
 * servidor, o service worker guarda tudo em um cache e abre a tela de
 * adicionar, que busca os arquivos lá (src/services/sharedFiles.ts).
 */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || !url.pathname.endsWith('/compartilhar')) return;
  event.respondWith(
    (async () => {
      const form = await event.request.formData();
      const cache = await caches.open('compartilhados');
      let n = Date.now();
      for (const file of form.getAll('arquivos')) {
        if (!(file instanceof File)) continue;
        await cache.put(
          new Request(`compartilhado/${n++}`),
          new Response(file, {
            headers: { 'content-type': file.type, 'x-nome': encodeURIComponent(file.name) },
          }),
        );
      }
      return Response.redirect('./#/adicionar', 303);
    })(),
  );
});
