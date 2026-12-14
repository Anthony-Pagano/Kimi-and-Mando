// What the workshop needs from the environment: the item maker's address and
// key, and the password of the author's page. Without them the game goes on as
// before, and Mando is never offered to ask for anything.

export interface WorkshopKeys {
  /** Where items are made, and the key that lets us in. Null if it isn't set up. */
  readonly maker: { readonly url: string; readonly key: string } | null;
  /** Null: there's no author's page. */
  readonly password: string | null;
  /** What's set but can't be used, by name and never with its value. */
  readonly problems: readonly string[];
}

export function readWorkshopKeys(env: Readonly<Record<string, string | undefined>>, shortestPassword: number): WorkshopKeys {
  const get = (name: string): string => (env[name] ?? "").trim();
  const [url, key, password] = [get("ITEM_MAKER_URL"), get("ITEM_MAKER_KEY"), get("AUTHOR_PASSWORD")];
  const problems: string[] = [];
  if (url !== "" && !url.startsWith("https://")) problems.push("ITEM_MAKER_URL has to start with https://, so nobody on the way can read the key.");
  if ((url === "") !== (key === "")) problems.push("ITEM_MAKER_URL and ITEM_MAKER_KEY go together: set both or neither.");
  // Only plain characters without spaces: anything else is a slip while pasting, and can't be sent.
  else if (!/^[!-~]*$/.test(key)) problems.push("ITEM_MAKER_KEY has a space, a line end or an odd character in it.");
  const maker = url === "" || problems.length > 0 ? null : { url, key };
  // The page is open to the whole internet, so it can't be a word somebody might guess.
  const tooShort = password !== "" && password.length < shortestPassword;
  if (tooShort) problems.push(`AUTHOR_PASSWORD has to be at least ${shortestPassword} characters long. Until then there's no author's page.`);
  return { maker, password: password === "" || tooShort ? null : password, problems };
}
