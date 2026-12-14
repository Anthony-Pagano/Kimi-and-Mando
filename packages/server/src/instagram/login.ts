// The login for Instagram. Instagram's own lasts 60 days, so it's renewed every week and
// kept in a file only its owner can read (git-ignored, like the save). The
// author gives the first one, in the server's environment. Giving another one
// there, after Instagram has ended this login, replaces what's kept.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { writeWhole } from "../write-whole";

export interface Login {
  token(): string;
  /** Renews it if it's time to, with `renew` asking Instagram. Throws if that fails, and the old one stays. */
  renewIfDue(renew: () => Promise<string>): Promise<void>;
}

export interface LoginOptions {
  readonly path: string;
  readonly firstToken: string;
  readonly renewEveryMs: number;
  now(): number;
}

/** `first` is a fingerprint of the author's login that this one comes from. */
const keptSchema = z.object({ first: z.string(), token: z.string().min(1), renewedAt: z.number() });
type Kept = z.infer<typeof keptSchema>;

const OWNER_ONLY = 0o600;

export function openLogin({ path, firstToken, renewEveryMs, now }: LoginOptions): Login {
  const first = createHash("sha256").update(firstToken).digest("hex");
  const keep = (next: Kept): Kept => {
    writeWhole(path, JSON.stringify(next), { mode: OWNER_ONLY, sure: true });
    return next;
  };
  const read = (): Kept | null => {
    if (!existsSync(path)) return null;
    try {
      return keptSchema.parse(JSON.parse(readFileSync(path, "utf8")));
    } catch {
      return null; // damaged: the author's login may still work
    }
  };

  const found = read();
  // How old the author's login is isn't known, so its week starts now.
  let kept = found?.first === first ? found : keep({ first, token: firstToken, renewedAt: now() });
  return {
    token: () => kept.token,
    async renewIfDue(renew) {
      if (now() - kept.renewedAt < renewEveryMs) return;
      const token = await renew();
      kept = keep({ first, token, renewedAt: now() });
    },
  };
}
