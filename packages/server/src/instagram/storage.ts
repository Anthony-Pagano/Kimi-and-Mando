// Online storage for his videos. Instagram only takes a video from a public
// address, so each one waits here under a name nobody could guess. It's
// Cloudflare R2, which works like Amazon's S3: each request is signed with a
// secret key, and `aws4fetch` does the signing.

import { readFile } from "node:fs/promises";
import { AwsClient } from "aws4fetch";

export interface Storage {
  /** The public address of a stored video. */
  url(name: string): string;
  put(name: string, file: string): Promise<void>;
  /** Fine if it's already gone. */
  remove(name: string): Promise<void>;
}

export interface StorageOptions {
  /** Where videos are put, with the keys. */
  readonly bucketUrl: string;
  /** Where anyone can fetch them. */
  readonly publicUrl: string;
  readonly keyId: string;
  readonly secret: string;
  readonly longestCallMs: number;
}

const under = (folder: string, name: string): string => `${folder.replace(/\/$/, "")}/${name}`;

export function createStorage({ bucketUrl, publicUrl, keyId, secret, longestCallMs }: StorageOptions): Storage {
  const keys = new AwsClient({ accessKeyId: keyId, secretAccessKey: secret, service: "s3", region: "auto" });

  async function send(name: string, init: RequestInit): Promise<void> {
    let response: Response;
    let text: string;
    try {
      response = await fetch(await keys.sign(under(bucketUrl, name), init), { signal: AbortSignal.timeout(longestCallMs) });
      text = await response.text();
    } catch (error) {
      throw new Error(`No answer from the storage (${error instanceof Error ? error.message : String(error)})`);
    }
    // Only its word for the problem: the whole answer can quote the request's keys.
    if (!response.ok) throw new Error(`The storage said ${response.status} ${/<Code>(\w+)<\/Code>/.exec(text)?.[1] ?? ""}`.trimEnd());
  }

  return {
    url: (name) => under(publicUrl, name),
    put: async (name, file) => send(name, { method: "PUT", body: await readFile(file), headers: { "Content-Type": "video/mp4" } }),
    remove: (name) => send(name, { method: "DELETE" }),
  };
}
