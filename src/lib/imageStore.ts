/**
 * Product photo cache.
 * Photos live in Supabase Storage (private bucket). Each device keeps a local copy in IndexedDB so
 * photos show instantly and also OFFLINE. The cache key is the storage path, which changes whenever
 * the photo is replaced, so the cache never shows a stale picture.
 */
import { kv } from './services';
import { supabase } from './supabase';
import { IMAGE_BUCKET } from './backend';
import { describeBlob, Descriptor } from './imageMatch';

const urlCache = new Map<string, string>();
const inflight = new Map<string, Promise<Blob | null>>();

export async function getImageBlob(path: string): Promise<Blob | null> {
  const local = await kv.get<Blob>(`img:${path}`);
  if (local) return local;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  let p = inflight.get(path);
  if (!p) {
    p = (async () => {
      try {
        const { data, error } = await supabase.storage.from(IMAGE_BUCKET).download(path);
        if (error || !data) return null;
        await kv.set(`img:${path}`, data);
        return data;
      } catch {
        return null;
      } finally {
        inflight.delete(path);
      }
    })();
    inflight.set(path, p);
  }
  return p;
}

export async function getImageUrl(path: string): Promise<string | null> {
  const cached = urlCache.get(path);
  if (cached) return cached;
  const blob = await getImageBlob(path);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(path, url);
  return url;
}

/** Visual descriptor of a stored product photo (computed once per photo, cached on the device). */
export async function getDescriptor(path: string): Promise<Descriptor | null> {
  const cached = await kv.get<Descriptor>(`desc:${path}`);
  if (cached) return cached;
  const blob = await getImageBlob(path);
  if (!blob) return null;
  try {
    const d = await describeBlob(blob);
    await kv.set(`desc:${path}`, d);
    return d;
  } catch {
    return null;
  }
}

/** Download missing product photos in the background so they are available offline. */
export async function prefetchImages(paths: string[]) {
  const missing: string[] = [];
  for (const p of paths) if (!(await kv.get(`img:${p}`))) missing.push(p);
  const queue = [...missing];
  const worker = async () => {
    while (queue.length) {
      const p = queue.shift()!;
      await getImageBlob(p);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}
