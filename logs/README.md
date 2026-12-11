# Run logs

Every `npm run live` saves everything it prints here, as well as on screen.

**File names:** `YYYY-MM-DD-HHMMSS-<hours>h-seed<seed>.log`. The date and time are when the run started in real life, not game time.

**What each log holds:**

- **Header:** the model, the seed, a fingerprint of each prompt file, and the command to repeat the run.
- **Body:** every turn and every world event, in game time (Sydney). Any broken world rule shows up as a `!! RULE BROKEN:` line.
- **Summary:** money, followers, Kimi's points, shifts and videos, AI calls, rules broken, and how long the run took.

**The seed** fixes the world's dice: posting results, finding hidden things, when Kimi checks in, and each week's luck. The AI's replies still vary, so a repeated run won't match exactly.

**The prompt fingerprint** is the first 8 characters of the file's SHA-256 hash. If two logs show different fingerprints, the prompt changed between them.

Logs are kept in git, so earlier runs can be compared with later ones. Delete any you don't want to keep.
