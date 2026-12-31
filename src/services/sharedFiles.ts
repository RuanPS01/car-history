/** Arquivos que chegaram pelo "Compartilhar" do celular (ver public/share-target.js). */
const CACHE = 'compartilhados';

/** Entrega os arquivos uma vez só e esvazia a caixa de entrada. */
export async function takeSharedFiles(): Promise<File[]> {
  if (!('caches' in window) || !(await caches.has(CACHE))) return [];
  const cache = await caches.open(CACHE);
  const files: File[] = [];
  for (const request of await cache.keys()) {
    const res = await cache.match(request);
    if (res) {
      const blob = await res.blob();
      const name = decodeURIComponent(res.headers.get('x-nome') ?? 'arquivo');
      files.push(new File([blob], name, { type: res.headers.get('content-type') ?? blob.type }));
    }
    await cache.delete(request);
  }
  return files;
}
