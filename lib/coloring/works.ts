// "My art": the pictures colored on this device. They are kept in the browser's own storage (IndexedDB), not in an account:
// nothing is sent anywhere, and another device does not have them.

/**
 * The page of a craft that a work was made on. Its drawing is kept with the work: the picture still opens when the craft
 * is changed or taken away, or their plan has ended.
 */
export type Sheet = { name: string; slug: string; page: number; /** The craft has no other page to color. */ only: boolean; width: number; height: number; drawing: Blob };

export type Work = {
  id: string;
  /** The craft's page it was made on (see pictureIdOf in pictures.ts). */
  picture: string;
  sheet: Sheet;
  /** The color alone, to carry on with. */
  paint: Blob;
  /** How it looks, small. */
  preview: Blob;
  updatedAt: number;
  /** The colors used in it. Works from before these were kept have none. */
  colors?: string[];
};

/** As it lies in the storage. Safari's private windows keep bytes, but no blobs. */
type KeptBlob = Blob | { bytes: ArrayBuffer; type: string };
type Kept = Omit<Work, "paint" | "preview" | "sheet"> & { paint: KeptBlob; preview: KeptBlob; sheet: Omit<Sheet, "drawing"> & { drawing: KeptBlob } };
const toBytes = async (blob: Blob) => ({ bytes: await blob.arrayBuffer(), type: blob.type });
const toBlob = (kept: KeptBlob) => (kept instanceof Blob ? kept : new Blob([kept.bytes], { type: kept.type }));
const unpack = ({ sheet, ...kept }: Kept): Work => ({ ...kept, paint: toBlob(kept.paint), preview: toBlob(kept.preview), sheet: { ...sheet, drawing: toBlob(sheet.drawing) } });

const DATABASE = "lovely-coloring";
const STORE = "works";

let opening: Promise<IDBDatabase> | null = null;

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => {
      // Another tab may need to change the storage, or the browser may close it: it is opened again when next needed.
      request.result.onversionchange = () => { request.result.close(); opening = null; };
      request.result.onclose = () => { opening = null; };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => { opening = null; throw error; });
  return opening;
}

async function run<Result>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<Result>) {
  const database = await open();
  return new Promise<Result>((resolve, reject) => {
    const change = database.transaction(STORE, mode);
    const request = ask(change.objectStore(STORE));
    // Finished only when it is written, not when it is asked for.
    change.oncomplete = () => resolve(request.result);
    change.onerror = change.onabort = () => reject(change.error ?? request.error);
  });
}

/** Everything colored on this device, the latest first. */
export async function listWorks(): Promise<Work[]> {
  const works = await run("readonly", (store) => store.getAll() as IDBRequest<Kept[]>);
  // Those of the picture that was built in at first have no sheet: it is gone, so they can't be opened any more.
  return works.filter(({ sheet }) => sheet).map(unpack).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function readWork(id: string) {
  const kept = await run("readonly", (store) => store.get(id) as IDBRequest<Kept | undefined>);
  return kept?.sheet && unpack(kept);
}
export async function saveWork(work: Work) {
  const put = (kept: Kept) => run("readwrite", (store) => store.put(kept));
  await put(work).catch(async () => put({ ...work, paint: await toBytes(work.paint), preview: await toBytes(work.preview), sheet: { ...work.sheet, drawing: await toBytes(work.sheet.drawing) } }));
  changed();
}
export async function deleteWork(id: string) {
  await run("readwrite", (store) => store.delete(id));
  changed();
}

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
/** Tells when a work was saved or deleted, for a page that shows them. */
export const onWorksChange = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** A name for a new work. (crypto.randomUUID is missing on pages opened over plain http, like a phone on the dev server.) */
export const newWorkId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
