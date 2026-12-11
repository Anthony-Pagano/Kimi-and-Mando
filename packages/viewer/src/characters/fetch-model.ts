// Fetches a character's model file (a GLB) for the page, if it's there.

/**
 * The bytes of the GLB at `path`, or null if there's no such file (the
 * console says so). Gives up after `waitSeconds`, so the page is never left
 * blank waiting on a server that never answers (that throws, for the caller
 * to fall back on).
 */
export async function fetchModel(path: string, waitSeconds: number): Promise<ArrayBuffer | null> {
  const response = await fetch(path, { signal: AbortSignal.timeout(waitSeconds * 1000) });
  const bytes = response.ok ? await response.arrayBuffer() : null;
  // A GLB file starts with the letters "glTF". (A missing file can come
  // back as the page itself, so the status alone isn't enough.)
  if (!bytes || new TextDecoder().decode(bytes.slice(0, 4)) !== "glTF") {
    console.info(`No model at ${path}: using the placeholder`);
    return null;
  }
  return bytes;
}
