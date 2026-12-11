# Agents package

Rules for this package. Read `docs/design/brain-loop.md` and `docs/design/memory.md` before changing anything here.

- **Privacy is the most important rule.** One agent's thoughts must never reach the other agent's prompt. Only speech and actions pass between them, through the world server. Keep a test that checks this, and run it after any change to perception or prompt building.
- Mando never sees luck, Kimi's points or the cost of her actions. Kimi never sees Mando's thoughts.
- Prompt text comes from `prompts/`, which only the author edits. Code fills in the changing parts.
- Every AI response is validated against the shared types before it reaches the world. Invalid or impossible actions are rejected, not fixed up silently.
- The AI provider and model are one setting.
