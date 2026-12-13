import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startFakeInstagram, type FakeInstagram } from "../test-helpers/fake-instagram";
import { createStorage } from "./storage";

let fake: FakeInstagram;
beforeEach(async () => void (fake = await startFakeInstagram()));
afterEach(() => fake.close());
const storage = (longestCallMs = 2000) => createStorage({ bucketUrl: `${fake.url}/bucket`, publicUrl: `${fake.url}/public/`, keyId: "KEY-ID", secret: "THE-SECRET", longestCallMs });

describe("the online storage", () => {
  it("puts a video where anyone with its address can fetch it, and takes it away again", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "kimi-mando-storage-")), "video.mp4");
    const video = Buffer.alloc(300_000, 7);
    writeFileSync(file, video);
    await storage().put("abc.mp4", file);
    expect(fake.files.get("abc.mp4")!.equals(video)).toBe(true);
    expect(fake.seen[0]!.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=KEY-ID\/\d{8}\/auto\/s3\/aws4_request/);
    expect(storage().url("abc.mp4")).toBe(`${fake.url}/public/abc.mp4`);
    await storage().remove("abc.mp4");
    expect(fake.files.size).toBe(0);
  });

  it("says what went wrong in a word, with no keys in it, and doesn't wait for ever", async () => {
    fake.wrong = () => ({ status: 403, body: "<Error><Code>SignatureDoesNotMatch</Code><AWSAccessKeyId>KEY-ID</AWSAccessKeyId></Error>" });
    await expect(storage().remove("abc.mp4")).rejects.toThrow(/^The storage said 403 SignatureDoesNotMatch$/);
    fake.wrong = () => "silent";
    await expect(storage(100).remove("abc.mp4")).rejects.toThrow(/storage/i);
  });
});
