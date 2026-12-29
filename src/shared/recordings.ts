/* RPGAtlas — src/shared/recordings.ts
   The recorded songs that come with the engine ("ost:…", listed in js/sound-songs.js):
   where to find one, and which ones a game plays, so an export carries only those.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface Recording { key: string; label: string; loop: number; file: string }

/** Every recorded song a project names, in map settings, events, scripts or plugins. */
export function recordingsUsedBy(project: any, all: readonly Recording[]): Recording[] {
  const named = new Set(JSON.stringify(project || {}).match(/ost:[a-z0-9-]+/g) || []);
  return all.filter((song) => named.has(song.key));
}

const urls = new Map<string, Promise<string | null>>();

/** A song's address: inside an exported game, or its file beside the page. The file is
 *  read whole, because the desktop app cannot jump around inside its own files. */
export function recordingUrl(song: Recording): Promise<string | null> {
  const packed = (window as any).RPGATLAS_ASSETS;
  const entry = Array.isArray(packed) && packed.find((e: any) => e && e.type === "audio" && e.name === song.key);
  if (entry) return Promise.resolve(entry.src);
  let url = urls.get(song.key);
  if (!url) {
    url = fetch(song.file)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => URL.createObjectURL(blob))
      .catch(() => { urls.delete(song.key); return null; }); // try again next time
    urls.set(song.key, url);
  }
  return url;
}

/** The songs a game uses, ready to be packed into its export. */
export async function packRecordings(project: any, all: readonly Recording[]): Promise<any[]> {
  return Promise.all(recordingsUsedBy(project, all).map(async (song) => {
    const answer = await fetch(song.file);
    if (!answer.ok) throw new Error("Could not load the song " + song.label + ".");
    const blob = await answer.blob();
    const src = await new Promise<string>((ok, no) => {
      const reader = new FileReader();
      reader.onload = () => ok(String(reader.result).replace(/^data:[^;,]*/, "data:audio/ogg"));
      reader.onerror = () => no(reader.error);
      reader.readAsDataURL(blob);
    });
    return { type: "audio", name: song.key, src, kind: "bgm" };
  }));
}
