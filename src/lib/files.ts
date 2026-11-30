// Mock file storage: the actual bytes live in this browser's IndexedDB, keyed by
// submission id, so uploads can be opened and previewed. Stands in for Supabase
// Storage. Seeded sample files have no bytes, so they can't be opened.

const DB = "erc-files";
const STORE = "blobs";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putFile(id: string, file: Blob) {
  try {
    await run("readwrite", (s) => s.put(file, id));
  } catch {
    /* storage blocked or full: the upload still records, it just can't be previewed */
  }
}

export async function getFile(id: string): Promise<Blob | null> {
  try {
    return (await run<Blob | undefined>("readonly", (s) => s.get(id))) ?? null;
  } catch {
    return null;
  }
}

export async function deleteFile(id: string) {
  try {
    await run("readwrite", (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}

export async function clearFiles() {
  try {
    await run("readwrite", (s) => s.clear());
  } catch {
    /* ignore */
  }
}
