import { download } from '@/lib/palais/unpack';

/** Unpacks the furniture aside: on the page's own thread, it would hold up the walk. */
self.onmessage = async ({ data: { url } }: MessageEvent<{ url: string }>) => {
  try {
    const pack = await download(url);
    const buffers = Object.values(pack.parts).flatMap((p) => Object.values(p).map((a) => a.buffer));
    (self as unknown as Worker).postMessage({ pack }, buffers);
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
