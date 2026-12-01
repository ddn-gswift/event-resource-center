// Uploaded files live in Supabase Storage (bucket "uploads"), named by the
// submission or image id. Who can open one is decided by the storage rules in
// supabase/schema.sql. Seeded sample files have no bytes, so they can't be opened.

import { BUCKET, supabase } from "./supabase";

const cache = new Map<string, Promise<Blob | null>>();

export async function putFile(id: string, file: Blob) {
  const { error } = await supabase.storage.from(BUCKET).upload(id, file, { contentType: file.type || undefined, upsert: false });
  if (error) console.error("Upload failed", error.message);
  cache.set(id, Promise.resolve(file));
}

export function getFile(id: string): Promise<Blob | null> {
  if (!cache.has(id)) {
    const p = supabase.storage
      .from(BUCKET)
      .download(id)
      .then(({ data }) => data ?? null)
      .catch(() => null)
      .then((b) => {
        // Don't remember a miss: the file may not be shared with us yet.
        if (!b) cache.delete(id);
        return b;
      });
    cache.set(id, p);
  }
  return cache.get(id)!;
}

export async function deleteFile(id: string) {
  cache.delete(id);
  await supabase.storage.from(BUCKET).remove([id]);
}
