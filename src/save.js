// Salvamento local (IndexedDB): guarda o progresso e as fotos do cartão. Nada sai do navegador.
export const SLOTS = ['auto', '1', '2', '3'];
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp; const db = () => (dbp ??= (() => { const r = indexedDB.open('photophobia', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'slot' }); return req(r); })());
async function run(mode, fn) { const tx = (await db()).transaction('saves', mode), r = req(fn(tx.objectStore('saves'))); await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); }); return r; }
export const write = (data) => run('readwrite', (s) => s.put(data));
export const read = (slot) => run('readonly', (s) => s.get(slot));
export const erase = (slot) => run('readwrite', (s) => s.delete(slot));
// Navegação privada pode bloquear o banco: o jogo segue, só sem saves.
export async function list() { try { return await run('readonly', (s) => s.getAll()); } catch { return []; } }
export async function packPhotos(photos) { return Promise.all(photos.map(async (p) => { await p.ready; return { id: p.id, kind: p.kind, subjects: p.subjects, blob: await (await fetch(p.url)).blob() }; })); }
export const unpackPhotos = (list) => list.map(({ blob, ...p }) => ({ ...p, url: URL.createObjectURL(blob) }));
